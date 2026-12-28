const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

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
  EX_DEV_CLIENT_NETWORK_INSPECTOR: 'false',
};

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
  return withAppBuildGradle(config, (it) => {
    const isTest = it.android.package.endsWith('.trial');
    const release = /(release \{[^}]*?)signingConfig signingConfigs\.debug/;
    const debug = /debug \{\s*storeFile file\('debug\.keystore'\)[^}]*\}/;
    if (!debug.test(it.modResults.contents) || !release.test(it.modResults.contents)) {
      throw new Error('Expo changed its build.gradle. Look again at how plugins/small-android-app.js signs the app.');
    }
    it.modResults.contents = it.modResults.contents.replace(debug, TEST_KEY);
    // Everyone has the test key, so the real app is never signed with it.
    if (!isTest) it.modResults.contents = it.modResults.contents.replace(release, '$1');
    return it;
  });
};
