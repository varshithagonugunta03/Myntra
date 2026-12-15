export interface CleanupOptions {
  phase: 'pre-test' | 'post-test';
  preferUiCartRemoval?: boolean;
  clearStorage?: boolean;
  clearCookies?: boolean;
  closeExtraTabs?: boolean;
}

export interface CleanupReport {
  phase: 'pre-test' | 'post-test';
  cartItemsBefore: number;
  cartItemsAfter: number;
  removedViaUi: boolean;
  localStorageKeysCleared: number;
  sessionStorageKeysCleared: number;
  cookiesCleared: number;
  extraTabsClosed: number;
  timestamp: string;
}
