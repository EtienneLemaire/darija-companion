// Run the Android Gradle wrapper (gradlew.bat on Windows) with the given tasks.
// Usage: node scripts/gradle.mjs assembleRelease
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const androidDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'android');
const isWin = process.platform === 'win32';
const tasks = process.argv.slice(2);

if (tasks.some((t) => t.toLowerCase().includes('release')) && !existsSync(join(androidDir, 'keystore.properties'))) {
  console.error(
    '\nNo android/keystore.properties: the release APK would be unsigned and could not be installed.\n' +
      'Create the release key once with:  npm run keystore\n',
  );
  process.exit(1);
}

const r = spawnSync(join(androidDir, isWin ? 'gradlew.bat' : 'gradlew'), tasks, { cwd: androidDir, stdio: 'inherit', shell: isWin });
if (r.status === 0 && tasks.includes('assembleRelease')) {
  console.log('\nAPK: android/app/build/outputs/apk/release/app-release.apk');
  console.log('Install on the phone (keeps data):  npm run install:phone');
}
process.exit(r.status ?? 1);
