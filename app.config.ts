import type { ExpoConfig } from 'expo/config';
import { version } from './package.json';

// "Planner Test" installs beside the real app, so a test never touches the real data.
const isTest = process.env.PLANNER !== 'real';

const config: ExpoConfig = {
  name: isTest ? 'Planner Test' : 'Planner',
  slug: 'planner',
  version,
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  platforms: ['android', 'ios'],
  ios: {
    bundleIdentifier: isTest ? 'app.planner.trial' : 'app.planner',
    supportsTablet: false,
  },
  android: {
    package: isTest ? 'app.planner.trial' : 'app.planner',
    versionCode: 3,
    adaptiveIcon: {
      foregroundImage: './assets/icon-front.png',
      monochromeImage: './assets/icon-one-colour.png',
      backgroundColor: '#2546CF',
    },
    allowBackup: false,
    // The app stays offline. Every library permission goes too, because the app needs none.
    blockedPermissions: [
      'android.permission.INTERNET',
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
    ],
  },
  plugins: [
    [
      'expo-font',
      {
        fonts: ['Figtree-Regular', 'Figtree-SemiBold', 'Figtree-Bold', 'Unbounded-SemiBold'].map((it) => `./assets/fonts/${it}.ttf`),
      },
    ],
    [
      'expo-splash-screen',
      { image: './assets/icon-front.png', imageWidth: 200, backgroundColor: '#2546CF', dark: { image: './assets/icon-front.png', backgroundColor: '#0D1535' } },
    ],
    'expo-sqlite',
    './plugins/small-android-app',

  ],
};

export default config;
