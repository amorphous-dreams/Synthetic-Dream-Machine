/** The runner rewrites every dynamic import to `__vitest_browser_runner__.wrapDynamicImport`, and seats that helper only in the
 *  worker entries it recognises; this module seats it for the two-faces workers, first in their import order. */
const scope = globalThis as { __vitest_browser_runner__?: { wrapDynamicImport(load: (specifier?: string) => Promise<unknown>, specifier?: string): Promise<unknown> } };
scope.__vitest_browser_runner__ ??= { wrapDynamicImport: (load, specifier) => load(specifier) };
export {};
