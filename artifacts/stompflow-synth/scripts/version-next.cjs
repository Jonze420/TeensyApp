const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const versionFile = path.join(projectRoot, 'platforms', 'build-version.json');
const appConfigFile = path.join(projectRoot, 'app.json');
const args = process.argv.slice(2);
const storeManagedBuildNumbers = args.includes('--store-managed-build-numbers');
const requestedVersion = args.find((arg) => !arg.startsWith('--'));
const semverPattern = /^\d+\.\d+\.\d+$/;

const versionState = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
const appConfig = JSON.parse(fs.readFileSync(appConfigFile, 'utf8'));
const nextVersion = requestedVersion || versionState.version;
const nextRevision = Number(versionState.revision) + 1;

if (!semverPattern.test(nextVersion)) {
  throw new Error('Version must use the x.y.z format, for example 1.0.1.');
}

if (!Number.isSafeInteger(nextRevision) || nextRevision < 1) {
  throw new Error('The shared build revision must be a positive safe integer.');
}

const label = `${nextVersion}(rev${nextRevision})`;
appConfig.expo.version = nextVersion;
if (!storeManagedBuildNumbers) {
  appConfig.expo.ios.buildNumber = String(nextRevision);
  appConfig.expo.android.versionCode = nextRevision;
}
appConfig.expo.extra = {
  ...appConfig.expo.extra,
  buildRevision: nextRevision,
  buildVersionLabel: label,
};
const nextVersionState = { version: nextVersion, revision: nextRevision };
if (storeManagedBuildNumbers) {
  nextVersionState.nativeBuildNumbersManagedBy = 'expo-launch';
}

fs.writeFileSync(
  versionFile,
  `${JSON.stringify(nextVersionState, null, 2)}\n`,
);
fs.writeFileSync(appConfigFile, `${JSON.stringify(appConfig, null, 2)}\n`);

console.log(`Shared build version is now ${label}.`);
if (storeManagedBuildNumbers) {
  console.log('Expo Launch will assign the native store build numbers.');
} else {
  console.log('Use this source revision for the iOS, Android, and PWA builds.');
}
