/// <reference types="vite/client" />
const enabled = import.meta.env.DEV;

export function debug(...args: unknown[]): void {
  if (enabled) {
    console.log('[BookPlayer]', ...args);
  }
}
