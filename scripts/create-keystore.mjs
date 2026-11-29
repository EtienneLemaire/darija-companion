// Create the release signing key ONCE, and android/keystore.properties pointing at it.
//
// THE KEYSTORE IS YOUR DATA'S LIFELINE: every future update must be signed with this exact key.
// Lose it and the next build cannot be installed over the app; uninstalling erases all data.
// Back up keystore/darija-release.jks AND android/keystore.properties (password) outside this PC.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const keystoreDir = join(root, 'keystore');
const keystore = join(keystoreDir, 'darija-release.jks');
const propsFile = join(root, 'android', 'keystore.properties');

if (existsSync(keystore) || existsSync(propsFile)) {
  console.error(`A release key already exists (${keystore} / ${propsFile}). Refusing to overwrite it.`);
  process.exit(1);
}

const keytool = process.env.JAVA_HOME
  ? join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool')
  : 'keytool';
const password = randomBytes(18).toString('base64url');
const alias = 'darija';

mkdirSync(keystoreDir, { recursive: true });
const r = spawnSync(
  keytool,
  [
    '-genkeypair',
    '-v',
    '-keystore', keystore,
    '-alias', alias,
    '-keyalg', 'RSA',
    '-keysize', '4096',
    '-validity', '36500',
    '-storepass', password,
    '-keypass', password,
    '-dname', 'CN=Darija Companion, O=Personal, C=FR',
  ],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
if (r.status !== 0) {
  console.error('keytool failed. Is a JDK installed and JAVA_HOME set?');
  process.exit(r.status ?? 1);
}

writeFileSync(
  propsFile,
  [
    '# Release signing — DO NOT COMMIT. Back up this file and the .jks outside the PC.',
    `storeFile=${keystore.replace(/\\/g, '/')}`,
    `storePassword=${password}`,
    `keyAlias=${alias}`,
    `keyPassword=${password}`,
    '',
  ].join('\n'),
);

console.log(`\nRelease key created:\n  ${keystore}\n  ${propsFile} (contains the password)\n`);
console.log('NOW back up both files outside this PC (password manager + cloud).');
