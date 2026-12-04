import { Capacitor, registerPlugin } from '@capacitor/core';

export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const isAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const androidFiles = registerPlugin<{
  stageChunk(options: { cacheName: string; data: string; append: boolean }): Promise<void>;
  removeStagedFile(options: { cacheName: string }): Promise<void>;
  saveFile(options: { cacheName: string; name: string; type: string }): Promise<{ saved: boolean }>;
  printAlbum(options: { cacheName: string; name: string }): Promise<void>;
  openExternal(options: { url: string }): Promise<void>;
}>('LuminaFiles');
