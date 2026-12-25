import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DELIVERABLES = path.join(ROOT, 'entregables');
const ANDROID_DIR = path.join(DELIVERABLES, 'android');
const IOS_DIR = path.join(DELIVERABLES, 'ios');
const WEB_OFFLINE_DIR = path.join(DELIVERABLES, 'web-offline');
const MARKETING_DIR = path.join(DELIVERABLES, 'marketing');

const pkgPath = path.join(ROOT, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const version = pkg.version || '0.0.0';

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function removeByExt(dir, extensions) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const lower = entry.name.toLowerCase();
    if (extensions.some((ext) => lower.endsWith(ext))) {
      fs.unlinkSync(path.join(dir, entry.name));
    }
  }
}

function formatSizeMb(filePath) {
  const bytes = fs.statSync(filePath).size;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// 1. Crear estructura por categoría
[ANDROID_DIR, IOS_DIR, WEB_OFFLINE_DIR, MARKETING_DIR].forEach(ensureDir);

// 2. Android: eliminar versiones viejas y dejar solo el APK más reciente
removeByExt(ANDROID_DIR, ['.apk', '.aab']);

const debugOutputDir = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'debug');
if (fs.existsSync(debugOutputDir)) {
  for (const entry of fs.readdirSync(debugOutputDir, { withFileTypes: true })) {
    if (entry.isFile() && /^MercadoDeluxe-.*\.apk$/i.test(entry.name)) {
      fs.unlinkSync(path.join(debugOutputDir, entry.name));
    }
  }
}

const releaseApk = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const debugApk = path.join(debugOutputDir, 'app-debug.apk');
const sourceApk = fs.existsSync(releaseApk)
  ? releaseApk
  : fs.existsSync(debugApk)
    ? debugApk
    : null;

if (sourceApk) {
  const destApk = path.join(ANDROID_DIR, `MercadoDeluxe-v${version}.apk`);
  fs.copyFileSync(sourceApk, destApk);
  console.log(`[android] Copiado ${path.basename(destApk)} (${formatSizeMb(destApk)})`);
} else {
  console.log('[android] No se encontró APK compilado (ejecuta gradlew assembleDebug primero).');
}

const releaseAab = path.join(
  ROOT,
  'android',
  'app',
  'build',
  'outputs',
  'bundle',
  'release',
  'app-release.aab'
);
if (fs.existsSync(releaseAab)) {
  const destAab = path.join(ANDROID_DIR, `MercadoDeluxe-v${version}.aab`);
  fs.copyFileSync(releaseAab, destAab);
  console.log(`[android] Copiado ${path.basename(destAab)} (${formatSizeMb(destAab)})`);
}

// 3. Web Offline / PWA: eliminar zips viejos y empaquetar dist/
removeByExt(WEB_OFFLINE_DIR, ['.zip']);
const distDir = path.join(ROOT, 'dist');
if (fs.existsSync(distDir)) {
  const destZip = path.join(WEB_OFFLINE_DIR, `MercadoDeluxe-v${version}-pwa.zip`);
  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Compress-Archive -Path '${distDir.replace(/'/g, "''")}\\*' -DestinationPath '${destZip.replace(/'/g, "''")}' -Force`,
      ],
      { stdio: 'inherit' }
    );
  } else {
    execFileSync('zip', ['-r', destZip, '.'], { cwd: distDir, stdio: 'inherit' });
  }
  console.log(`[web-offline] Generado ${path.basename(destZip)} (${formatSizeMb(destZip)})`);
} else {
  console.log('[web-offline] No se encontró dist/ (ejecuta npm run build primero).');
}

// 4. iOS: guía breve en entregables/ios/
const iosReadme = path.join(IOS_DIR, 'README.txt');
fs.writeFileSync(
  iosReadme,
  [
    `MercadoDeluxe v${version} — Entregables iOS`,
    '==========================================',
    '',
    'Coloca aquí el archivo .ipa compilado desde macOS/Xcode o descargado desde',
    'el flujo de GitHub Actions (.github/workflows/ios-build.yml).',
    '',
    'Para probar hoy en iPhone sin compilar el .ipa, abre en Safari:',
    'https://jisvshndz12.github.io/Mercado-Deluxe-App/',
    'Luego toca: Compartir -> Añadir a pantalla de inicio.',
    '',
  ].join('\n'),
  'utf8'
);
console.log('[ios] Actualizado README.txt');

// 5. Marketing: migrar archivos desde marketing/ raíz sin borrar nada existente
const legacyMarketingDir = path.join(ROOT, 'marketing');
if (fs.existsSync(legacyMarketingDir)) {
  for (const entry of fs.readdirSync(legacyMarketingDir, { withFileTypes: true })) {
    const src = path.join(legacyMarketingDir, entry.name);
    const dest = path.join(MARKETING_DIR, entry.name);
    if (fs.existsSync(dest)) {
      console.log(`[marketing] Ya existe ${entry.name} en entregables/marketing/, omitido.`);
      continue;
    }
    fs.renameSync(src, dest);
    console.log(`[marketing] Movido ${entry.name} -> entregables/marketing/`);
  }
  if (fs.readdirSync(legacyMarketingDir).length === 0) {
    fs.rmdirSync(legacyMarketingDir);
    console.log('[marketing] Carpeta heredada marketing/ eliminada tras migración.');
  }
}

// 6. Resumen final de entregables
console.log('\n=== RESUMEN DE ENTREGABLES ===');
for (const [label, dir] of [
  ['android', ANDROID_DIR],
  ['ios', IOS_DIR],
  ['web-offline', WEB_OFFLINE_DIR],
  ['marketing', MARKETING_DIR],
]) {
  const files = fs.readdirSync(dir);
  console.log(`\n${label}/`);
  if (files.length === 0) {
    console.log('  (vacía)');
  } else {
    for (const f of files) {
      const full = path.join(dir, f);
      const stat = fs.statSync(full);
      if (stat.isFile()) {
        console.log(`  - ${f} (${formatSizeMb(full)})`);
      } else {
        console.log(`  - ${f}/`);
      }
    }
  }
}
