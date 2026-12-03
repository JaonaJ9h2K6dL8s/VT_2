const fs = require('fs');
const path = require('path');

console.log('Préparation du build Electron (SECURITER COMPTE)...');

const rootDir = path.join(__dirname, '..');
const standalonePath = path.join(rootDir, '.next', 'standalone');
const nextRootPath = path.join(rootDir, '.next');
const staticSrc = path.join(nextRootPath, 'static');
const staticDest = path.join(standalonePath, '.next', 'static');
const publicSrc = path.join(rootDir, 'public');
const publicDest = path.join(standalonePath, 'public');
const dataSrc = path.join(rootDir, 'data');
const dataDest = path.join(standalonePath, 'data');
const buildStandalonePath = path.join(rootDir, 'build', 'standalone');
const rootNodeModulesPath = path.join(rootDir, 'node_modules');
const standaloneNodeModulesPath = path.join(standalonePath, 'node_modules');
const nativeModulePath = path.join(rootDir, 'native', 'better-sqlite3-electron');

function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) { console.warn(`Source n'existe pas: ${src}`); return; }
  if (typeof fs.cpSync === 'function') { fs.cpSync(src, dest, { recursive: true, force: true, dereference: true }); return; }
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirSync(srcPath, destPath);
    else fs.copyFileSync(srcPath, destPath);
  }
}

function removeDirSync(targetPath) {
  if (!fs.existsSync(targetPath)) return;
  fs.rmSync(targetPath, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
  if (fs.existsSync(targetPath)) throw new Error(`Suppression impossible: ${targetPath}`);
}

function replaceModuleSync(rootModulesPath, targetModulesPath, mod) {
  const src = path.join(rootModulesPath, mod);
  const dest = path.join(targetModulesPath, mod);
  if (!fs.existsSync(src)) { console.warn(`Module introuvable: ${mod}`); return; }
  if (fs.existsSync(dest)) removeDirSync(dest);
  console.log(`   - ${mod}`);
  copyDirSync(src, dest);
}

if (!fs.existsSync(standalonePath)) {
  console.log("Le dossier .next/standalone n'existe pas. Lancez 'next build' d'abord.");
  process.exit(1);
}

console.log('Copie des fichiers statiques...');
copyDirSync(staticSrc, staticDest);

console.log('Copie des fichiers publics...');
copyDirSync(publicSrc, publicDest);

console.log('Copie de la base de données...');
copyDirSync(dataSrc, dataDest);

if (!fs.existsSync(standaloneNodeModulesPath)) fs.mkdirSync(standaloneNodeModulesPath, { recursive: true });

const dependenciesToCopy = ['bcryptjs', 'uuid', 'next'];
console.log('Copie des dépendances critiques vers node_modules...');
for (const mod of dependenciesToCopy) replaceModuleSync(rootNodeModulesPath, standaloneNodeModulesPath, mod);

// Remplace better-sqlite3 par la version native Electron (ABI 130)
console.log('Remplacement de better-sqlite3 par la version native Electron...');
const standaloneSqlite = path.join(standaloneNodeModulesPath, 'better-sqlite3');
if (fs.existsSync(standaloneSqlite)) removeDirSync(standaloneSqlite);
copyDirSync(nativeModulePath, standaloneSqlite);

if (fs.existsSync(buildStandalonePath)) removeDirSync(buildStandalonePath);
fs.mkdirSync(buildStandalonePath, { recursive: true });

console.log('Préparation du dossier standalone pour Electron...');
copyDirSync(standalonePath, buildStandalonePath);

// Nettoyage poids mort
for (const junkDir of ['next_build', 'logs', 'packages']) {
  const junkPath = path.join(buildStandalonePath, junkDir);
  if (fs.existsSync(junkPath)) { removeDirSync(junkPath); console.log(`Supprimé du package: ${junkDir}`); }
}

const buildStandaloneNodeModulesPath = path.join(buildStandalonePath, 'node_modules');
if (!fs.existsSync(buildStandaloneNodeModulesPath)) fs.mkdirSync(buildStandaloneNodeModulesPath, { recursive: true });

console.log('Synchronisation finale des dépendances critiques dans build/standalone...');
for (const mod of dependenciesToCopy) replaceModuleSync(rootNodeModulesPath, buildStandaloneNodeModulesPath, mod);

// better-sqlite3 natif Electron dans build/standalone
const buildSqlite = path.join(buildStandaloneNodeModulesPath, 'better-sqlite3');
if (fs.existsSync(buildSqlite)) removeDirSync(buildSqlite);
copyDirSync(nativeModulePath, buildSqlite);
console.log('Module SQLite Electron copié dans le bundle standalone.');

const nextManifestFiles = [
  'BUILD_ID', 'app-build-manifest.json', 'app-path-routes-manifest.json',
  'build-manifest.json', 'prerender-manifest.json', 'react-loadable-manifest.json',
  'required-server-files.json', 'routes-manifest.json',
];
const buildNextPath = path.join(buildStandalonePath, 'next_build');
for (const manifestFile of nextManifestFiles) {
  const srcManifest = path.join(nextRootPath, manifestFile);
  const destManifest = path.join(buildStandalonePath, manifestFile);
  if (fs.existsSync(srcManifest) && !fs.existsSync(destManifest)) fs.copyFileSync(srcManifest, destManifest);
}

const standaloneServerPath = path.join(buildStandalonePath, 'server.js');
if (!fs.existsSync(standaloneServerPath)) {
  console.log("Génération d'un server.js fallback...");
  const fallbackServerContent = `const http = require('http');
const next = require('next');
const port = parseInt(process.env.PORT || '3110', 10);
const hostname = process.env.HOSTNAME || '127.0.0.1';
const app = next({ dev: false, dir: __dirname, hostname, port });
const handle = app.getRequestHandler();
app.prepare().then(() => {
  http.createServer((req, res) => handle(req, res)).listen(port, hostname, () => {
    console.log(\`> Ready on http://\${hostname}:\${port}\`);
  });
}).catch((err) => { console.error('Failed to start Next.js fallback server:', err); process.exit(1); });
`;
  fs.writeFileSync(standaloneServerPath, fallbackServerContent, 'utf8');
}

console.log('Préparation terminée avec succès!');