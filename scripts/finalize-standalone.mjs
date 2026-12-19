import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist-standalone');
const src = path.join(distDir, 'index.html');
const dest = path.join(distDir, 'GameNight-Standalone.html');

if (!fs.existsSync(src)) {
  console.error('Standalone build output not found at', src);
  process.exit(1);
}

fs.copyFileSync(src, dest);
const sizeKb = (fs.statSync(dest).size / 1024).toFixed(1);
console.log(`Standalone HTML ready: ${dest} (${sizeKb} KB)`);
