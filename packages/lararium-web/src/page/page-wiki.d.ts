/** A pass-through preload (`vite.config.ts`): the house plugin carries the surface's modules and panes. */
declare module "virtual:lares-page-wiki" {
  const packed: { readonly plugin: Record<string, string> };
  export default packed;
}
