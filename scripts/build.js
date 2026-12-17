// Build script for Netlify and production deployment
const fs = require('fs');
const path = require('path');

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

// Files to copy to public root
const rootFiles = ['index.html', 'admin.html', 'admin.js', 'style.css', 'app.js', 'auth.js'];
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

function bundleCss(files, outName) {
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
  const outPath = path.join(publicDir, outName);
  fs.writeFileSync(outPath, bundled, "utf8");
  const minBytes = Buffer.byteLength(bundled, "utf8");
  console.log(`✓ Bundled & minified ${files.length} CSS files -> public/${outName} (${(rawBytes / 1024).toFixed(1)} KB -> ${(minBytes / 1024).toFixed(1)} KB)`);
}

bundleCss(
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
  "styles.bundle.min.css"
);

bundleCss(
  [
    "styles/tokens.css",
    "styles/base.css",
    "styles/components.css",
    "styles/utilities.css",
    "styles/admin.css"
  ],
  "admin.bundle.min.css"
);

// Rewrite public/index.html & public/admin.html to use single bundled CSS request
const publicIndexPath = path.join(publicDir, "index.html");
if (fs.existsSync(publicIndexPath)) {
  let idxHtml = fs.readFileSync(publicIndexPath, "utf8");
  idxHtml = idxHtml.replace(
    /\s*<link rel="stylesheet" href="style\.css\?v=\d+">[\s\S]*?<link rel="stylesheet" href="styles\/poster-studio\.css\?v=\d+">/,
    '\n  <link rel="stylesheet" href="styles.bundle.min.css?v=1">'
  );
  fs.writeFileSync(publicIndexPath, idxHtml, "utf8");
}

const publicAdminPath = path.join(publicDir, "admin.html");
if (fs.existsSync(publicAdminPath)) {
  let admHtml = fs.readFileSync(publicAdminPath, "utf8");
  admHtml = admHtml.replace(
    /\s*<link rel="stylesheet" href="styles\/tokens\.css\?v=\d+">[\s\S]*?<link rel="stylesheet" href="styles\/admin\.css\?v=\d+">/,
    '\n  <link rel="stylesheet" href="admin.bundle.min.css?v=1">'
  );
  fs.writeFileSync(publicAdminPath, admHtml, "utf8");
}

// Generate environment-specific runtime config (public/env.js)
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

console.log('\n🎉 Build successful! Production bundle ready in /public folder.');
