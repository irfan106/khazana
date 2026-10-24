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
