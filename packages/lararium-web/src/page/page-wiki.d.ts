/** The page's own TiddlyWiki plugin, packed by the build (`scripts/pack-page-wiki.mjs`). */
declare module "virtual:lares-page-wiki" {
  const packed: { readonly plugin: Record<string, string> };
  export default packed;
}
