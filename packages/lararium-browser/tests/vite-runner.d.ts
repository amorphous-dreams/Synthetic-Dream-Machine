// The two reads the test runner (vite) adds to a module: a source file as text, and a glob of them.
declare module "*?raw" {
  const source: string;
  export default source;
}

interface ImportMeta {
  glob<Module = unknown>(pattern: string | readonly string[], options?: { query?: string; import?: string; eager?: boolean }): Record<string, Module>;
}
