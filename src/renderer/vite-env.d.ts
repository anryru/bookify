/// <reference types="vite/client" />

declare module '*.html?raw' {
  const content: string;
  export default content;
}

declare module '*.html?url' {
  const src: string;
  export default src;
}
