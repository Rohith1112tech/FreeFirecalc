// Build script for Netlify and production deployment
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function contentHash8(contentOrBuf) {
  return crypto.createHash('sha256').update(contentOrBuf).digest('hex').slice(0, 8);
}

function fileHash8(filePath) {
  if (!fs.existsSync(filePath)) return '1';
  return contentHash8(fs.readFileSync(filePath));
}

const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const assetsDir = path.join(publicDir, 'assets');

console.log('⚡ Starting build for production deployment...');
console.log('Source root directory:', rootDir);
console.log('Target public directory:', publicDir);

// Ensure directories exist
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

// Files to copy to public root (HTML files are transformed and written below)
const rootFiles = ['admin.js', 'style.css', 'app.js', 'auth.js'];
rootFiles.forEach((file) => {
  const src = path.join(rootDir, file);
  const dest = path.join(publicDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`✓ Copied ${file} -> public/${file}`);
  } else {
    console.warn(`⚠️ File not found: ${src}`);
  }
});

// Copy assets
const srcAssets = path.join(rootDir, 'assets');
if (fs.existsSync(srcAssets)) {
  const files = fs.readdirSync(srcAssets);
  files.forEach((f) => {
    const src = path.join(srcAssets, f);
    const dest = path.join(assetsDir, f);
    fs.copyFileSync(src, dest);
    console.log(`✓ Copied asset assets/${f} -> public/assets/${f}`);
  });
}

// Copy modular styles/
const srcStyles = path.join(rootDir, 'styles');
const destStyles = path.join(publicDir, 'styles');
if (fs.existsSync(srcStyles)) {
  if (!fs.existsSync(destStyles)) {
    fs.mkdirSync(destStyles, { recursive: true });
  }
  const styleFiles = fs.readdirSync(srcStyles);
  styleFiles.forEach((f) => {
    const src = path.join(srcStyles, f);
    const dest = path.join(destStyles, f);
    fs.copyFileSync(src, dest);
    console.log(`✓ Copied style styles/${f} -> public/styles/${f}`);
  });
}

function minifyCss(css) {
  return String(css || "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

function bundleCss(files, basePrefix) {
  const parts = [];
  let rawBytes = 0;
  files.forEach((rel) => {
    const full = path.join(rootDir, rel);
    if (fs.existsSync(full)) {
      const content = fs.readFileSync(full, "utf8");
      rawBytes += Buffer.byteLength(content, "utf8");
      parts.push(minifyCss(content));
    }
  });
  const bundled = parts.join("\n");
  const hash = contentHash8(bundled);
  const outName = `${basePrefix}.${hash}.min.css`;
  // Remove stale hashed bundles for this prefix
  fs.readdirSync(publicDir).forEach((entry) => {
    if (entry.startsWith(`${basePrefix}.`) && entry.endsWith(".min.css") && entry !== outName) {
      try { fs.unlinkSync(path.join(publicDir, entry)); } catch (_) {}
    }
  });
  const outPath = path.join(publicDir, outName);
  fs.writeFileSync(outPath, bundled, "utf8");
  const minBytes = Buffer.byteLength(bundled, "utf8");
  console.log(`✓ Bundled & minified ${files.length} CSS files -> public/${outName} (${(rawBytes / 1024).toFixed(1)} KB -> ${(minBytes / 1024).toFixed(1)} KB)`);
  return outName;
}

const mainCssBundleName = bundleCss(
  [
    "style.css",
    "styles/tokens.css",
    "styles/base.css",
    "styles/components.css",
    "styles/utilities.css",
    "styles/auth.css",
    "styles/layout.css",
    "styles/setup.css",
    "styles/scoring.css",
    "styles/results.css",
    "styles/poster-studio.css"
  ],
  "styles.bundle"
);

const adminCssBundleName = bundleCss(
  [
    "styles/tokens.css",
    "styles/base.css",
    "styles/components.css",
    "styles/utilities.css",
    "styles/admin.css"
  ],
  "admin.bundle"
);

// Generate environment-specific runtime config (public/env.js) before hashing HTML references
const jseEnv = String(process.env.JSE_ENV || 'production').trim().toLowerCase();
const envSupabaseUrl = String(process.env.JSE_SUPABASE_URL || '').trim();
const envSupabaseKey = String(process.env.JSE_SUPABASE_PUBLISHABLE_KEY || '').trim();
const PROD_PROJECT_REF = 'ohbuayzqwlgnlwfbyejz';

if (jseEnv === 'staging' || jseEnv === 'test') {
  if (!envSupabaseUrl || !envSupabaseKey) {
    console.error(`FATAL: JSE_ENV=${jseEnv} requires JSE_SUPABASE_URL and JSE_SUPABASE_PUBLISHABLE_KEY.`);
    process.exit(1);
  }
  if (envSupabaseUrl.includes(PROD_PROJECT_REF)) {
    console.error(`FATAL: Refusing to build ${jseEnv} bundle pointing at production Supabase (${PROD_PROJECT_REF}).`);
    process.exit(1);
  }
}

const envPayload = {
  environment: jseEnv,
  ...(envSupabaseUrl ? { supabaseUrl: envSupabaseUrl } : {}),
  ...(envSupabaseKey ? { supabasePublishableKey: envSupabaseKey } : {})
};
const envBanner = `// Auto-generated by scripts/build.js for environment: ${jseEnv}\nwindow.__JSE_ENV__ = ${JSON.stringify(envPayload, null, 2)};\n`;
fs.writeFileSync(path.join(publicDir, 'env.js'), envBanner, 'utf8');
console.log(`✓ Generated public/env.js (environment=${jseEnv})`);

const assetHashes = {
  app: fileHash8(path.join(publicDir, 'app.js')),
  auth: fileHash8(path.join(publicDir, 'auth.js')),
  admin: fileHash8(path.join(publicDir, 'admin.js')),
  icons: fileHash8(path.join(assetsDir, 'icons.js')),
  luxuryPosters: fileHash8(path.join(assetsDir, 'luxury_posters.js')),
  env: fileHash8(path.join(publicDir, 'env.js'))
};

function applyJsHashes(html) {
  return html
    .replace(/(src=["'])assets\/icons\.js(?:\?v=[^"']*)?/g, `$1assets/icons.js?v=${assetHashes.icons}`)
    .replace(/(src=["'])assets\/luxury_posters\.js(?:\?v=[^"']*)?/g, `$1assets/luxury_posters.js?v=${assetHashes.luxuryPosters}`)
    .replace(/(src=["'])env\.js(?:\?v=[^"']*)?/g, `$1env.js?v=${assetHashes.env}`)
    .replace(/(src=["'])auth\.js(?:\?v=[^"']*)?/g, `$1auth.js?v=${assetHashes.auth}`)
    .replace(/(src=["'])app\.js(?:\?v=[^"']*)?/g, `$1app.js?v=${assetHashes.app}`)
    .replace(/(src=["'])admin\.js(?:\?v=[^"']*)?/g, `$1admin.js?v=${assetHashes.admin}`);
}

// Transform root index.html & admin.html directly into public/ with content-hashed CSS bundles & JS hashes
const srcIndexPath = path.join(rootDir, "index.html");
const publicIndexPath = path.join(publicDir, "index.html");
if (fs.existsSync(srcIndexPath)) {
  let idxHtml = fs.readFileSync(srcIndexPath, "utf8");
  idxHtml = idxHtml.replace(
    /\s*<link rel="stylesheet" href="style\.css\?v=\d+">[\s\S]*?<link rel="stylesheet" href="styles\/poster-studio\.css\?v=\d+">/,
    `\n  <link rel="stylesheet" href="${mainCssBundleName}">`
  );
  idxHtml = applyJsHashes(idxHtml);
  fs.writeFileSync(publicIndexPath, idxHtml, "utf8");
  console.log(`✓ Built index.html -> public/index.html (${mainCssBundleName})`);
}

const srcAdminPath = path.join(rootDir, "admin.html");
const publicAdminPath = path.join(publicDir, "admin.html");
if (fs.existsSync(srcAdminPath)) {
  let admHtml = fs.readFileSync(srcAdminPath, "utf8");
  admHtml = admHtml.replace(
    /\s*<link rel="stylesheet" href="styles\/tokens\.css\?v=\d+">[\s\S]*?<link rel="stylesheet" href="styles\/admin\.css\?v=\d+">/,
    `\n  <link rel="stylesheet" href="${adminCssBundleName}">`
  );
  admHtml = applyJsHashes(admHtml);
  fs.writeFileSync(publicAdminPath, admHtml, "utf8");
  console.log(`✓ Built admin.html -> public/admin.html (${adminCssBundleName})`);
}

console.log('\n🎉 Build successful! Production bundle ready in /public folder.');
