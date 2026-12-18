export function parseStoredJson<T>(text: string): T {
  return JSON.parse(text.replace(/^\uFEFF/, '')) as T;
}
