import { storage } from 'wxt/utils/storage';

export const LIMITS = [300, 800, 1500, 3000] as const;
export const nodeLimit = storage.defineItem<number>('local:nodeLimit', { fallback: 800 });
export const layerGap = storage.defineItem<number>('local:layerGap', { fallback: 34 });
