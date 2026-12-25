/** The page's own TiddlyWiki plugin, packed from its sources: one plugin tiddler, as preload fields. */
export function packPageWiki(): { readonly plugin: Readonly<Record<string, string>> & { readonly text: string } };
