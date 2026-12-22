const fs = require("node:fs");
const path = require("node:path");

const htmlPath = path.join(__dirname, "../dist/index.html");

if (!fs.existsSync(htmlPath)) {
  throw new Error("dist/index.html not found.");
}

let html = fs.readFileSync(htmlPath, "utf8");

const metadata = [
  ['rel="manifest"', '<link rel="manifest" href="/manifest.webmanifest" />'],
  [
    'rel="apple-touch-icon"',
    '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />',
  ],
  ['name="theme-color"', '<meta name="theme-color" content="#001B48" />'],
  [
    'name="apple-mobile-web-app-capable"',
    '<meta name="apple-mobile-web-app-capable" content="yes" />',
  ],
  [
    'name="apple-mobile-web-app-title"',
    '<meta name="apple-mobile-web-app-title" content="Plannerly" />',
  ],
  [
    'name="apple-mobile-web-app-status-bar-style"',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
  ],
  [
    'name="mobile-web-app-capable"',
    '<meta name="mobile-web-app-capable" content="yes" />',
  ],
];

if (!/<\/head>/i.test(html)) {
  throw new Error("HTML head closing tag not found.");
}

for (const [identifier, tag] of metadata) {
  if (!html.includes(identifier)) {
    html = html.replace(/<\/head>/i, `${tag}\n</head>`);
  }
}

fs.writeFileSync(htmlPath, html, "utf8");

console.log("Plannerly PWA metadata configured successfully.");
