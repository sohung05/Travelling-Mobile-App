import { defaultConfig } from '@tamagui/config/v5';
import { createTamagui } from 'tamagui';

/**
 * Cấu hình Tamagui UI Kit cho Travelling App
 * Hỗ trợ đầy đủ Light/Dark theme, tokens, responsive media queries (sm/md/lg)
 */
export const tamaguiConfig = createTamagui(defaultConfig);

export type AppTamaguiConfig = typeof tamaguiConfig;

declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppTamaguiConfig {}
}

export default tamaguiConfig;
