import Constants from 'expo-constants';

export type AppVariant = 'development' | 'preview' | 'production';

const extra = (Constants.expoConfig?.extra ?? {}) as { variant?: AppVariant };

export const APP_VARIANT: AppVariant = extra.variant ?? 'development';
export const IS_DEV_VARIANT = APP_VARIANT === 'development';
