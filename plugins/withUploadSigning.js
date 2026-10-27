// @ts-check
const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Signs release builds with the Play upload key (local builds, no EAS).
 *
 * The keystore path and passwords come from Gradle properties (~/.gradle/gradle.properties)
 * or environment variables, never from this repository:
 *   VAULTLET_UPLOAD_STORE_FILE, VAULTLET_UPLOAD_STORE_PASSWORD,
 *   VAULTLET_UPLOAD_KEY_ALIAS, VAULTLET_UPLOAD_KEY_PASSWORD
 *
 * Production always signs with it (the build fails without the key, so a debug-signed
 * bundle can't reach Play). Other variants use it when present, else the debug key.
 */
const MARKER = '// vaultlet-upload-signing';

const setting = (name) => `(findProperty('${name}') ?: System.getenv('${name}'))`;

const releaseSigningConfig = `        ${MARKER}
        release {
            def uploadStore = ${setting('VAULTLET_UPLOAD_STORE_FILE')}
            if (uploadStore) {
                storeFile file(uploadStore)
                storePassword ${setting('VAULTLET_UPLOAD_STORE_PASSWORD')}
                keyAlias ${setting('VAULTLET_UPLOAD_KEY_ALIAS')}
                keyPassword ${setting('VAULTLET_UPLOAD_KEY_PASSWORD')}
            }
        }
`;

function addUploadSigning(gradle, production) {
  if (gradle.includes(MARKER)) return gradle;

  const configs = gradle.indexOf('signingConfigs {');
  if (configs < 0)
    throw new Error('withUploadSigning: no signingConfigs block in app/build.gradle');
  const configsBody = configs + 'signingConfigs {'.length;
  let out = `${gradle.slice(0, configsBody)}\n${releaseSigningConfig}${gradle.slice(configsBody)}`;

  const buildTypes = out.indexOf('buildTypes {');
  const release = out.indexOf('release {', buildTypes);
  const debugSigning = 'signingConfig signingConfigs.debug';
  const line = out.indexOf(debugSigning, release);
  if (buildTypes < 0 || release < 0 || line < 0) {
    throw new Error('withUploadSigning: no release signingConfig in app/build.gradle');
  }
  const replacement = production
    ? 'signingConfig signingConfigs.release'
    : `signingConfig (${setting('VAULTLET_UPLOAD_STORE_FILE')} ? signingConfigs.release : signingConfigs.debug)`;
  out = out.slice(0, line) + replacement + out.slice(line + debugSigning.length);
  return out;
}

/** @type {import('expo/config-plugins').ConfigPlugin<{ production: boolean }>} */
const withUploadSigning = (config, { production }) =>
  withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error('withUploadSigning: expected a Groovy app/build.gradle');
    }
    mod.modResults.contents = addUploadSigning(mod.modResults.contents, production);
    return mod;
  });

module.exports = withUploadSigning;
module.exports.addUploadSigning = addUploadSigning;
