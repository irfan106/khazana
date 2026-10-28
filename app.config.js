// @ts-check
/**
 * Continuous Native Generation config.
 * `ios/` and `android/` are generated from this file via `npx expo prebuild` — never edit them by hand.
 *
 * Variants (set APP_VARIANT): development | preview | production.
 * Each variant gets its own bundle id + name so all three can be installed side by side.
 */

const APP_NAME = 'Vaultlet';
const BUNDLE_ID = 'com.vaultlet.pocketvault';
const SCHEME = 'vaultlet';

// Local CLI runs default to the dev variant; release binaries never get dev tooling
// regardless (see src/constants/config.ts IS_DEV_VARIANT).
const VARIANT = process.env.APP_VARIANT ?? 'development';
if (!['development', 'preview', 'production'].includes(VARIANT)) {
  throw new Error(
    'Unknown APP_VARIANT "' + VARIANT + '" (use development, preview or production).',
  );
}
const IS_DEV = VARIANT === 'development';
const IS_PREVIEW = VARIANT === 'preview';

const variantSuffix = IS_DEV ? '.dev' : IS_PREVIEW ? '.preview' : '';
const variantName = IS_DEV ? `${APP_NAME} Dev` : IS_PREVIEW ? `${APP_NAME} Preview` : APP_NAME;

const CANVAS_LIGHT = '#EEF2F7';
/** App icon tile; also the splash colour so the animated splash takes over seamlessly. */
const ICON_TILE = '#0C0B0E';

/** @type {import('expo/config').ExpoConfig} */
const config = {
  name: variantName,
  slug: 'vaultlet',
  scheme: IS_DEV ? `${SCHEME}-dev` : IS_PREVIEW ? `${SCHEME}-preview` : SCHEME,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: CANVAS_LIGHT,

  ios: {
    bundleIdentifier: `${BUNDLE_ID}${variantSuffix}`,
    supportsTablet: false,
    infoPlist: {
      NSFaceIDUsageDescription: 'Use Face ID to unlock Vaultlet.',
      NSCameraUsageDescription: 'Scan cards and documents with the camera.',
      NSPhotoLibraryUsageDescription: 'Attach document photos from your library.',
      ITSAppUsesNonExemptEncryption: false,
    },
    entitlements: {
      // Files are unreadable while the device is locked.
      'com.apple.developer.default-data-protection': 'NSFileProtectionComplete',
    },
  },

  android: {
    package: `${BUNDLE_ID}${variantSuffix}`,
    // Play needs a higher number for every upload: bump it with each release.
    versionCode: 1,
    allowBackup: false,
    adaptiveIcon: {
      backgroundColor: ICON_TILE,
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    permissions: [
      'android.permission.USE_BIOMETRIC',
      'android.permission.CAMERA',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.SCHEDULE_EXACT_ALARM',
    ],
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      // Pulled in by libraries for features Vaultlet doesn't use.
      'android.permission.ACTIVITY_RECOGNITION', // expo-sensors pedometer
      'android.permission.DOWNLOAD_WITHOUT_NOTIFICATION', // react-native-blob-util
      'com.google.android.c2dm.permission.RECEIVE', // push (reminders are local)
      'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE', // expo-application
      // expo-screen-capture's screenshot listener (Android 13); we only block capture.
      // The image picker uses the system photo picker, which needs no permission.
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_APP_BADGE',
      'com.anddoes.launcher.permission.UPDATE_COUNT',
      'com.android.launcher.permission.INSTALL_SHORTCUT',
      'com.android.launcher.permission.READ_SETTINGS',
      'com.android.launcher.permission.UNINSTALL_SHORTCUT',
      'com.android.launcher.permission.WRITE_SETTINGS',
      'com.htc.launcher.permission.READ_SETTINGS',
      'com.htc.launcher.permission.UPDATE_SHORTCUT',
      'com.huawei.android.launcher.permission.CHANGE_BADGE',
      'com.huawei.android.launcher.permission.READ_SETTINGS',
      'com.huawei.android.launcher.permission.WRITE_SETTINGS',
      'com.majeur.launcher.permission.UPDATE_BADGE',
      'com.oppo.launcher.permission.READ_SETTINGS',
      'com.oppo.launcher.permission.WRITE_SETTINGS',
      'com.sec.android.provider.badge.permission.READ',
      'com.sec.android.provider.badge.permission.WRITE',
      'com.sonyericsson.home.permission.BROADCAST_BADGE',
      'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
      'me.everything.badger.permission.BADGE_COUNT_READ',
      'me.everything.badger.permission.BADGE_COUNT_WRITE',
      // Release builds are fully offline (links open in the browser); dev needs Metro.
      ...(IS_DEV
        ? []
        : [
            'android.permission.INTERNET',
            'android.permission.ACCESS_NETWORK_STATE',
            'android.permission.ACCESS_WIFI_STATE',
          ]),
    ],
    predictiveBackGestureEnabled: false,
  },

  plugins: [
    'expo-router',
    'expo-dev-client',
    [
      'expo-splash-screen',
      {
        // Blank: the animated splash (assets/splash.json) draws the logo on this colour.
        image: './assets/splash-blank.png',
        imageWidth: 64,
        resizeMode: 'contain',
        backgroundColor: ICON_TILE,
        dark: { image: './assets/splash-blank.png', backgroundColor: ICON_TILE },
      },
    ],
    'expo-font',
    'expo-localization',
    'expo-image',
    ['expo-sqlite', { useSQLCipher: true, enableFTS: true }],
    ['expo-secure-store', { faceIDPermission: 'Use Face ID to unlock Vaultlet.' }],
    ['expo-local-authentication', { faceIDPermission: 'Use Face ID to unlock Vaultlet.' }],
    ['expo-notifications', { color: '#2F4A7A' }],
    'expo-status-bar',
    'react-native-quick-crypto',
    [
      'expo-image-picker',
      {
        photosPermission: 'Attach document photos from your library.',
        cameraPermission: 'Scan cards and documents with the camera.',
        microphonePermission: false,
      },
    ],
    'expo-sharing',
    [
      'expo-camera',
      {
        cameraPermission: 'Scan cards and documents with the camera.',
        recordAudioAndroid: false,
      },
    ],
    [
      'react-native-document-scanner-plugin',
      { cameraPermission: 'Scan cards and documents with the camera.' },
    ],
    'react-native-blob-util',
    '@config-plugins/react-native-pdf',
    // Play upload key for local release builds (see the plugin for where secrets come from).
    ['./plugins/withUploadSigning', { production: !IS_DEV && !IS_PREVIEW }],
    // SDK defaults for min SDK / deployment target; override here only if a library needs it.
    [
      'expo-build-properties',
      {
        android: {
          // Every phone from the last ~7 years; drops 32-bit ARM and the emulator ABIs.
          buildArchs: ['arm64-v8a'],
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // Libraries reached from native code (JNI / reflection) that ship no keep rules.
          extraProguardRules: [
            '-keep class expo.modules.cardocr.** { *; }',
            '-keep class expo.modules.hardwarekey.** { *; }',
            '-keep class expo.modules.monotonicclock.** { *; }',
            '-keep class expo.modules.secureclipboard.** { *; }',
            '-keep class com.margelo.nitro.** { *; }',
            '-keep class com.shopify.reactnative.skia.** { *; }',
            '-keep class org.wonday.pdf.** { *; }',
            '-keep class io.legere.pdfiumandroid.** { *; }',
            '-keep class com.github.barteksc.pdfviewer.** { *; }',
            '-keep class com.ReactNativeBlobUtil.** { *; }',
            '-keep class com.documentscanner.** { *; }',
          ].join('\n'),
        },
      },
    ],
  ],

  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },

  extra: {
    variant: VARIANT,
  },
};

module.exports = config;
