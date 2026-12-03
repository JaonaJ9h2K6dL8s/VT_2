// Async DB adapter with dual backend:
//  - Cloudflare Workers : D1 binding (env.DB)
//  - Local (next dev / next start) : better-sqlite3 file DB
//
// The adapter keeps the better-sqlite3 API *shape* (prepare().get/all/run, exec,
// pragma, transaction) but every call is async so the same route code runs on
// both backends.

import bcrypt from 'bcryptjs';

type SqlValue = string | number | bigint | null | Uint8Array;

export interface DbStatement {
  get(...params: any[]): Promise<any>;
  all(...params: any[]): Promise<any[]>;
  run(...params: any[]): Promise<{ changes: number; lastInsertRowid: number | bigint }>;
}

export interface DbAdapter {
  prepare(sql: string): DbStatement;
  exec(sql: string): Promise<unknown>;
  pragma(source: string): Promise<any[]>;
  transaction<T extends (...args: any[]) => any>(fn: T): (...args: Parameters<T>) => Promise<ReturnType<T>>;
}

// ---------------------------------------------------------------------------
// D1 backend (Cloudflare Workers)
// ---------------------------------------------------------------------------

interface D1Like {
  prepare(sql: string): {
    bind(...values: SqlValue[]): {
      first(): Promise<any>;
      all(): Promise<{ results: any[] }>;
      run(): Promise<{ meta: { changes: number; last_row_id: number | bigint } }>;
    };
  };
  exec(sql: string): Promise<unknown>;
}

function createD1Adapter(d1: D1Like): DbAdapter {
  const pragmaTableInfo = (source: string): string | null => {
    const m = source.match(/^table_info\((\w+)\)$/);
    return m ? `SELECT cid, name, type, "notnull" AS notnull, dflt_value, pk FROM pragma_table_info('${m[1]}')` : null;
  };

  return {
    prepare(sql: string): DbStatement {
      return {
        async get(...params: SqlValue[]) {
          const row = await d1.prepare(sql).bind(...(params as any[])).first();
          return row ?? undefined;
        },
        async all(...params: SqlValue[]) {
          const res = await d1.prepare(sql).bind(...(params as any[])).all();
          return res.results;
        },
        async run(...params: SqlValue[]) {
          const res = await d1.prepare(sql).bind(...(params as any[])).run();
          return { changes: res.meta.changes, lastInsertRowid: res.meta.last_row_id };
        },
      };
    },
    exec(sql: string) {
      return d1.exec(sql);
    },
    async pragma(source: string) {
      const translated = pragmaTableInfo(source);
      if (translated) {
        const res = await d1.prepare(translated).bind().all();
        return res.results;
      }
      return [];
    },
    transaction(fn: any) {
      return async (...args: any[]) => fn(...args);
    },
  };
}

// ---------------------------------------------------------------------------
// Local backend (better-sqlite3, loaded lazily so it is never bundled for the Worker)
// ---------------------------------------------------------------------------

interface BetterSqlite3Db {
  prepare(sql: string): {
    get(...params: any[]): any;
    all(...params: any[]): any[];
    run(...params: any[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  };
  exec(sql: string): unknown;
  pragma(source: string, options?: any): any[];
}

async function loadBetterSqlite3(): Promise<any> {
  try {
    const req = eval('require') as NodeRequire;
    return req('better-sqlite3');
  } catch {
    const mod: any = await import(/* webpackIgnore: true */ 'better-sqlite3');
    return mod.default ?? mod;
  }
}

async function createLocalAdapter(): Promise<DbAdapter> {
  const Database = await loadBetterSqlite3();

  const fs = await import('fs');
  const path = await import('path');
  const os = await import('os');

  let dbDir = process.env.APP_DATA_DIR
    ? path.resolve(process.env.APP_DATA_DIR)
    : path.join(process.cwd(), 'data');
  let dbPath = path.join(dbDir, 'securiter-compte.db');

  if (!fs.existsSync(dbDir)) {
    try {
      fs.mkdirSync(dbDir, { recursive: true });
    } catch (error: unknown) {
      console.error('Failed to create DB directory:', error);
      if (!process.env.APP_DATA_DIR) {
        dbDir = path.join(os.tmpdir(), 'securiter-compte-data');
        if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
        dbPath = path.join(dbDir, 'securiter-compte.db');
      }
    }
  }

  let raw: BetterSqlite3Db;
  try {
    raw = new Database(dbPath);
  } catch (e: unknown) {
    console.error('Failed to open database:', e);
    const fallbackPath = path.join(process.cwd(), 'securiter-compte.db');
    raw = new Database(fallbackPath);
  }

  try {
    raw.pragma('journal_mode = WAL');
    raw.pragma('synchronous = NORMAL');
    raw.pragma('foreign_keys = ON');
    raw.pragma('temp_store = MEMORY');
    raw.pragma('cache_size = -32768');
    raw.pragma('busy_timeout = 5000');
  } catch {}

  return {
    prepare(sql: string): DbStatement {
      return {
        async get(...params: SqlValue[]) {
          return raw.prepare(sql).get(...params);
        },
        async all(...params: SqlValue[]) {
          return raw.prepare(sql).all(...params);
        },
        async run(...params: SqlValue[]) {
          const res = raw.prepare(sql).run(...params);
          return { changes: Number(res.changes), lastInsertRowid: res.lastInsertRowid };
        },
      };
    },
    async exec(sql: string) {
      raw.exec(sql);
    },
    async pragma(source: string) {
      return raw.pragma(source) ?? [];
    },
    transaction(fn: any) {
      return async (...args: any[]) => fn(...args);
    },
  };
}

// ---------------------------------------------------------------------------
// Schema + migrations (identical for both backends, idempotent)
// ---------------------------------------------------------------------------

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    email TEXT DEFAULT '',
    isActive INTEGER NOT NULL DEFAULT 1,
    mustChangePassword INTEGER NOT NULL DEFAULT 0,
    lastLoginAt TEXT,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS security_events (
    id TEXT PRIMARY KEY,
    userId TEXT DEFAULT '',
    username TEXT DEFAULT 'system',
    type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info',
    message TEXT NOT NULL DEFAULT '',
    ipAddress TEXT DEFAULT '',
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS account_lockouts (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    failedAttempts INTEGER NOT NULL DEFAULT 0,
    lockedUntil TEXT,
    updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS report_imports (
    id TEXT PRIMARY KEY,
    filename TEXT DEFAULT '',
    companyName TEXT DEFAULT '',
    periodFrom TEXT DEFAULT '',
    periodTo TEXT DEFAULT '',
    deliveryPerson TEXT DEFAULT '',
    orderCount INTEGER NOT NULL DEFAULT 0,
    totalAmount REAL NOT NULL DEFAULT 0,
    totalItems INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL DEFAULT '{}',
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS cash_reports (
    id TEXT PRIMARY KEY,
    importId TEXT DEFAULT '',
    deliveryPerson TEXT NOT NULL DEFAULT '',
    expectedCash REAL NOT NULL DEFAULT 0,
    declaredCash REAL NOT NULL DEFAULT 0,
    difference REAL NOT NULL DEFAULT 0,
    explanation TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'balanced',
    adjustments TEXT DEFAULT '[]',
    companyName TEXT DEFAULT '',
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS cash_validations (
    id TEXT PRIMARY KEY,
    importId TEXT DEFAULT '',
    deliveryPerson TEXT DEFAULT '',
    orderNumber TEXT NOT NULL,
    clientName TEXT DEFAULT '',
    amount REAL NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );
`;

const INDEXES_SQL = `
  CREATE INDEX IF NOT EXISTS idx_events_created ON security_events(createdAt);
  CREATE INDEX IF NOT EXISTS idx_events_user ON security_events(userId);
  CREATE INDEX IF NOT EXISTS idx_events_severity ON security_events(severity);
  CREATE INDEX IF NOT EXISTS idx_lockouts_username ON account_lockouts(username);
  CREATE INDEX IF NOT EXISTS idx_imports_created ON report_imports(createdAt);
  CREATE INDEX IF NOT EXISTS idx_cash_created ON cash_reports(createdAt);
  CREATE INDEX IF NOT EXISTS idx_cash_import ON cash_reports(importId);
  CREATE INDEX IF NOT EXISTS idx_cashval_import ON cash_validations(importId);
`;

async function runSqlScript(db: DbAdapter, sql: string) {
  let current = '';
  let inQuote = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inQuote && sql[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      inQuote = !inQuote;
    }
    if (ch === ';' && !inQuote) {
      const stmt = current.trim();
      if (stmt) await db.prepare(stmt).run();
      current = '';
      continue;
    }
    current += ch;
  }
  const rest = current.trim();
  if (rest) await db.prepare(rest).run();
}

async function initializeAndMigrate(db: DbAdapter) {
  await runSqlScript(db, SCHEMA_SQL);
  await runSqlScript(db, INDEXES_SQL);

  // Migration: ajoute la colonne adjustments (JSON) aux comptes à rendre existants
  try {
    await db.prepare('ALTER TABLE cash_reports ADD COLUMN adjustments TEXT DEFAULT \'[]\'').run();
  } catch { /* colonne déjà présente */ }
  // Migration: ajoute la colonne companyName aux comptes à rendre existants
  try {
    await db.prepare('ALTER TABLE cash_reports ADD COLUMN companyName TEXT DEFAULT \'\'').run();
  } catch { /* colonne déjà présente */ }

  // Seed default admin account if none exists
  const userCount = (await db.prepare('SELECT COUNT(*) as count FROM users').get()) as { count: number };
  if (userCount.count === 0) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    await db.prepare(
      'INSERT INTO users (id, username, password, role, email, isActive, mustChangePassword) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('usr_admin', 'admin', hashedPassword, 'admin', 'admin@securiter.local', 1, 1);
    await db.prepare(
      'INSERT INTO security_events (id, userId, username, type, severity, message, ipAddress) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('evt_seed', 'usr_admin', 'admin', 'system_init', 'info', 'Compte administrateur par défaut créé', '127.0.0.1');
  }
}

// ---------------------------------------------------------------------------
// Singleton access
// ---------------------------------------------------------------------------

let cachedDb: Promise<DbAdapter> | null = null;

async function resolveD1(): Promise<D1Like | null> {
  try {
    const ctx = (globalThis as any)[Symbol.for('__cloudflare-context__')];
    const env = ctx?.env ?? ctx?.data?.env;
    return env?.DB ?? null;
  } catch {
    return null;
  }
}

async function createDb(): Promise<DbAdapter> {
  const d1 = await resolveD1();
  const adapter = d1 ? createD1Adapter(d1) : await createLocalAdapter();
  await initializeAndMigrate(adapter);
  return adapter;
}

export default function getDb(): Promise<DbAdapter> {
  if (!cachedDb) {
    cachedDb = createDb().catch((e) => {
      cachedDb = null;
      throw e;
    });
  }
  return cachedDb;
}

export function closeDb() {
  // Kept for compatibility; both backends manage their own lifecycle.
}