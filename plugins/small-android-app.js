const { appendFileSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { withAppBuildGradle, withDangerousMod, withGradleProperties } = require('expo/config-plugins');

/** Every phone since about 2012 has one of these two kinds of processor. */
const PHONES = 'armeabi-v7a,arm64-v8a';

const SETTINGS = {
  'android.minSdkVersion': '29',
  reactNativeArchitectures: PHONES,
  // R8 leaves out the code and pictures that the app never uses.
  'android.enableMinifyInReleaseBuilds': 'true',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
  // The app shows no photos, so it needs no code for these kinds of pictures.
  'expo.gif.enabled': 'false',
  'expo.webp.enabled': 'false',
  // These parts are only for photos and for downloads.
  'android.packagingOptions.excludes': '**/libnative-imagetranscoder.so,**/libnative-filters.so,**/libzstd-kmp.so',
  'android.enableBundleCompression': 'true',
  'org.gradle.jvmargs': '-Xmx3g -XX:MaxMetaspaceSize=1g',
  EX_DEV_CLIENT_NETWORK_INSPECTOR: 'false',
};

/** expo-gl finds this code only by its name while the app runs, so R8 can't see that it is used. Without this, 3D closes the app. */
const KEEP = '\n-keep class expo.modules.gl.** { *; }\n';

/** Makes one file for each kind of processor. A file for both would be twice as big. */
const ONE_FILE_EACH = `android {
    splits {
        abi {
            enable true
            reset()
            include(*findProperty('reactNativeArchitectures').split(','))
            universalApk false
        }
    }
`;

/** Signs the test app with the public test key, so a new test app installs over the old one. */
const TEST_KEY = `debug {
            storeFile file('../../plugins/test-key.jks')
            storePassword 'android'
            keyAlias 'test'
            keyPassword 'android'
        }`;

module.exports = (config) => {
  config = withGradleProperties(config, (it) => {
    it.modResults = it.modResults.filter(({ type, key }) => type !== 'property' || !(key in SETTINGS));
    for (const [key, value] of Object.entries(SETTINGS)) it.modResults.push({ type: 'property', key, value });
    return it;
  });
  config = withDangerousMod(config, [
    'android',
    (it) => {
      const rules = join(it.modRequest.platformProjectRoot, 'app/proguard-rules.pro');
      if (!readFileSync(rules, 'utf8').includes(KEEP)) appendFileSync(rules, KEEP);
      return it;
    },
  ]);
  return withAppBuildGradle(config, (it) => {
    const isTest = it.android.package.endsWith('.trial');
    const release = /(release \{[^}]*?)signingConfig signingConfigs\.debug/;
    const debug = /debug \{\s*storeFile file\('debug\.keystore'\)[^}]*\}/;
    if (!debug.test(it.modResults.contents) || !release.test(it.modResults.contents)) {
      throw new Error('Expo changed its build.gradle. Look again at how plugins/small-android-app.js signs the app.');
    }
    it.modResults.contents = it.modResults.contents.replace(debug, TEST_KEY).replace(/^android \{\n/m, ONE_FILE_EACH);
    // Everyone has the test key, so the real app is never signed with it.
    if (!isTest) it.modResults.contents = it.modResults.contents.replace(release, '$1');
    return it;
  });
};
