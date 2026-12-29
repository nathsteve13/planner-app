import type { ExpoConfig } from 'expo/config';
import type { Widget, WithAndroidWidgetsParams } from 'react-native-android-widget';
import { version } from './package.json';

// "Planner Test" installs beside the real app, so a test never touches the real data.
const isTest = process.env.PLANNER !== 'real';

const HOUR = 3_600_000;

/** [columns] and [rows] are places on the home screen. The user can change the size later. */
function widget(name: string, label: string, [columns, rows]: [number, number], previewImage: `./${string}`): Widget {
  return {
    name,
    label,
    description: "Today's tasks on the rooftops of New York",
    minWidth: `${columns * 70 - 30}dp`,
    minHeight: `${rows * 70 - 30}dp`,
    targetCellWidth: columns,
    targetCellHeight: rows,
    resizeMode: 'horizontal|vertical',
    previewImage,
    // The app updates it after every change. This is only for a new day when nobody opened the app.
    updatePeriodMillis: 2 * HOUR,
  };
}

const config: ExpoConfig = {
  name: isTest ? 'Planner Test' : 'Planner',
  slug: 'planner',
  scheme: 'planner',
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
    versionCode: 6,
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
    [
      'react-native-android-widget',
      {
        widgets: [
          widget('PlannerWide', 'Planner, wide', [4, 2], './assets/widget-wide.png'),
          widget('PlannerTall', 'Planner, tall', [2, 4], './assets/widget-tall.png'),
        ],
      } satisfies WithAndroidWidgetsParams,
    ],
    './plugins/small-android-app',

  ],
};

export default config;
