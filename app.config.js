// @ts-check
/**
 * Continuous Native Generation config.
 * `ios/` and `android/` are generated from this file via `npx expo prebuild` — never edit them by hand.
 *
 * Variants (set APP_VARIANT): development | preview | production.
 * Each variant gets its own bundle id + name so all three can be installed side by side.
 */

const APP_NAME = 'Vaultlet';
const BUNDLE_ID = 'com.vaultlet.app';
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
  version: '0.1.0',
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
    // SDK defaults for min SDK / deployment target; override here only if a library needs it.
    'expo-build-properties',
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
