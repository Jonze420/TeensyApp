const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const versionFile = path.join(projectRoot, 'platforms', 'build-version.json');
const buildsRoot = path.resolve(
  projectRoot,
  '../../builds/stompflow-synth',
);
const targets = [
  { platform: 'ios', directory: 'ios' },
  { platform: 'android', directory: 'android' },
  { platform: 'web', directory: 'pwa' },
];
const buildVersion = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
const appConfig = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'),
).expo;
const expectedLabel = `${buildVersion.version}(rev${buildVersion.revision})`;
const storeManagedBuildNumbers = buildVersion.nativeBuildNumbersManagedBy === 'expo-launch';
const buildNumbersAreValid = storeManagedBuildNumbers
  ? Number.isSafeInteger(Number(appConfig.ios?.buildNumber)) &&
    Number(appConfig.ios.buildNumber) > 0 &&
    Number.isSafeInteger(appConfig.android?.versionCode) &&
    appConfig.android.versionCode > 0
  : appConfig.ios?.buildNumber === String(buildVersion.revision) &&
    appConfig.android?.versionCode === buildVersion.revision;

if (
  appConfig.version !== buildVersion.version ||
  !buildNumbersAreValid ||
  appConfig.extra?.buildVersionLabel !== expectedLabel
) {
  throw new Error(
    'Platform version metadata is out of sync. Run version:next for coordinated builds or version:store for Expo Launch.',
  );
}

function getDirectorySize(directory) {
  if (!fs.existsSync(directory)) return 0;

  return fs.readdirSync(directory, { withFileTypes: true }).reduce((total, entry) => {
    const entryPath = path.join(directory, entry.name);
    return total + (entry.isDirectory()
      ? getDirectorySize(entryPath)
      : fs.statSync(entryPath).size);
  }, 0);
}

fs.mkdirSync(buildsRoot, { recursive: true });

for (const target of targets) {
  const outputDirectory = path.join(buildsRoot, target.directory);
  const relativeOutputDirectory = path.relative(projectRoot, outputDirectory);

  fs.rmSync(outputDirectory, { recursive: true, force: true });

  console.log(
    `Exporting ${target.platform} bundle to ${relativeOutputDirectory}`,
  );

  const result = spawnSync(
    'pnpm',
    [
      'exec',
      'expo',
      'export',
      '--platform',
      target.platform,
      '--output-dir',
      relativeOutputDirectory,
    ],
    {
      cwd: projectRoot,
      env: process.env,
      stdio: 'inherit',
    },
  );

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    process.exit(result.status || 1);
  }

  if (target.directory === 'pwa') {
    fs.writeFileSync(
      path.join(outputDirectory, 'build-info.json'),
      `${JSON.stringify(
        {
          version: buildVersion.version,
          revision: buildVersion.revision,
          label: expectedLabel,
        },
        null,
        2,
      )}\n`,
    );
  }
  const sizeMb = (getDirectorySize(outputDirectory) / (1024 * 1024)).toFixed(2);
  console.log(
    `${target.platform} export complete (${expectedLabel}): ${sizeMb} MB`,
  );
}
