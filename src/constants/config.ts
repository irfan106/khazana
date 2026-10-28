import Constants from 'expo-constants';

export type AppVariant = 'development' | 'preview' | 'production';

const extra = (Constants.expoConfig?.extra ?? {}) as { variant?: string };

/** Anything other than a known non-production variant counts as production. */
export const APP_VARIANT: AppVariant =
  extra.variant === 'development' || extra.variant === 'preview' ? extra.variant : 'production';

/**
 * Dev tooling (diagnostics, test data, screenshots allowed by default). Needs the dev
 * variant *and* a debug JS bundle, so a release binary never has it — even one built
 * without APP_VARIANT set.
 */
export const IS_DEV_VARIANT = APP_VARIANT === 'development' && __DEV__;

/** Hosted copy of docs/privacy-policy.html (public repo irfan106/vaultlet-privacy). */
export const PRIVACY_POLICY_URL = 'https://irfan106.github.io/vaultlet-privacy/privacy-policy.html';
