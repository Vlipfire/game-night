import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const gradleCmd = isWin ? 'gradlew.bat' : './gradlew';

const defaultSdk = isWin
  ? path.join(process.env.USERPROFILE || 'C:\\Users\\dj', 'Android', 'Sdk')
  : path.join(process.env.HOME || '', 'Android', 'Sdk');
const defaultJava = isWin ? 'C:\\Program Files\\Microsoft\\jdk-21.0.13.103-hotspot' : undefined;

const env = {
  ...process.env,
  ANDROID_HOME: process.env.ANDROID_HOME || defaultSdk,
  ANDROID_SDK_ROOT: process.env.ANDROID_SDK_ROOT || defaultSdk,
  ...(defaultJava && fs.existsSync(defaultJava) ? { JAVA_HOME: process.env.JAVA_HOME || defaultJava } : {}),
};

function run(cmd, args, cwd = process.cwd()) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, { stdio: 'inherit', cwd, env, shell: isWin });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

run(npmCmd, ['run', 'build:client']);
run(npxCmd, ['cap', 'sync', 'android']);
run(gradleCmd, ['assembleDebug', '--no-daemon'], path.resolve('android'));

const builtApk = path.resolve('android/app/build/outputs/apk/debug/app-debug.apk');
const outDir = path.resolve('dist-android');
const destApk = path.join(outDir, 'GameNight-HD-Tablet.apk');

if (!fs.existsSync(builtApk)) {
  console.error('APK output not found at', builtApk);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(builtApk, destApk);
const sizeMb = (fs.statSync(destApk).size / (1024 * 1024)).toFixed(2);
console.log(`\nAndroid Tablet APK ready: ${destApk} (${sizeMb} MB)`);
