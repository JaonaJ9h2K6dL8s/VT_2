import getDb from '@/lib/db';
import { clientIp, logEvent } from '@/lib/security';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();
    const ip = clientIp(request);
    const db = await getDb();

    if (!username || !password) {
      return NextResponse.json({ error: 'Tous les champs sont requis' }, { status: 400 });
    }

    // Check lockout
    const lock = await db.prepare('SELECT * FROM account_lockouts WHERE username = ?').get(username) as
      | { failedAttempts: number; lockedUntil: string | null }
      | undefined;

    if (lock?.lockedUntil && new Date(lock.lockedUntil).getTime() > Date.now()) {
      await logEvent({ username, type: 'login_blocked', severity: 'warning', message: 'Tentative de connexion sur compte verrouillé', ipAddress: ip });
      return NextResponse.json({ error: 'Compte temporairement verrouillé. Réessayez plus tard.' }, { status: 423 });
    }

    const user = await db.prepare('SELECT * FROM users WHERE username = ?').get(username) as
      | { id: string; username: string; password: string; role: string; email: string; isActive: number; mustChangePassword: number; createdAt: string }
      | undefined;

    const failAttempt = async (message: string) => {
      const attempts = (lock?.failedAttempts ?? 0) + 1;
      let lockedUntil: string | null = null;
      if (attempts >= MAX_ATTEMPTS) {
        lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60000).toISOString();
      }
      await db.prepare(
        `INSERT INTO account_lockouts (id, username, failedAttempts, lockedUntil, updatedAt)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(username) DO UPDATE SET failedAttempts = ?, lockedUntil = ?, updatedAt = datetime('now')`
      ).run(uuidv4(), username, attempts, lockedUntil, attempts, lockedUntil);
      await logEvent({ userId: user?.id, username, type: 'login_failed', severity: 'critical', message, ipAddress: ip });
      return NextResponse.json({ error: 'Identifiants invalides' }, { status: 401 });
    };

    if (!user) {
      return failAttempt('Échec de connexion (utilisateur inconnu)');
    }

    if (!user.isActive) {
      await logEvent({ userId: user.id, username, type: 'login_blocked', severity: 'warning', message: 'Compte désactivé', ipAddress: ip });
      return NextResponse.json({ error: 'Ce compte est désactivé' }, { status: 403 });
    }

    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) {
      return failAttempt('Échec de connexion (mot de passe incorrect)');
    }

    // Success: reset lockout
    await db.prepare('DELETE FROM account_lockouts WHERE username = ?').run(username);
    await db.prepare('UPDATE users SET lastLoginAt = datetime(\'now\') WHERE id = ?').run(user.id);
    await logEvent({ userId: user.id, username, type: 'login_success', severity: 'success', message: 'Connexion réussie', ipAddress: ip });

    return NextResponse.json({
      user: {
        id: user.id, username: user.username, role: user.role, email: user.email,
        mustChangePassword: Boolean(user.mustChangePassword), createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Auth error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId, currentPassword, newPassword } = await request.json();
    const ip = clientIp(request);
    const db = await getDb();

    if (!userId || !currentPassword || !newPassword) {
      return NextResponse.json({ error: 'Tous les champs sont requis' }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json({ error: 'Le mot de passe doit contenir au moins 6 caractères' }, { status: 400 });
    }

    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
      | { id: string; username: string; password: string }
      | undefined;
    if (!user) return NextResponse.json({ error: 'Utilisateur non trouvé' }, { status: 404 });

    if (!bcrypt.compareSync(currentPassword, user.password)) {
      return NextResponse.json({ error: 'Mot de passe actuel incorrect' }, { status: 401 });
    }

    await db.prepare('UPDATE users SET password = ?, mustChangePassword = 0, updatedAt = datetime(\'now\') WHERE id = ?')
      .run(bcrypt.hashSync(newPassword, 10), userId);
    await logEvent({ userId: user.id, username: user.username, type: 'password_changed', severity: 'info', message: 'Mot de passe modifié', ipAddress: ip });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}