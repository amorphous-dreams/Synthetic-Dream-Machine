/**
 * safe-boot — TIDDLYWIKI'S SAFE MODE, WITH THE HOUSE'S OWN PLUGINS LEFT ON.
 *
 * `#:safe` boots TiddlyWiki with the core alone and moves each tiddler that covers a shipped one to `SAFE: <title>`, with a page that
 * lists them. The house's plugins carry the road to the documents, so a tab without them opens no wiki: under safe mode the boot set
 * stands beside the core, and everything the wiki itself holds (its covering pages, its own plugins) steps aside as TiddlyWiki has it.
 * The seat: the `th-boot-tiddlers-loaded` hook, after every tiddler joined the store and before TiddlyWiki registers plugins.
 *
 * The move happens in this tab's store alone. The shore stands its books from the store as it finds it, so no document hears of it.
 */
interface SafeWiki {
  getTiddler(title: string): unknown;
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
  registerPluginTiddlers(type: string, titles?: readonly string[]): string[];
}
export interface SafeInstance {
  readonly safeMode?: boolean;
  readonly wiki: SafeWiki;
  readonly Tiddler: new (...fields: unknown[]) => unknown;
  readonly hooks: { addHook(name: string, run: () => void): void };
}

export function leaveHousePluginsOn(tw: SafeInstance, bootSet: ReadonlyArray<Readonly<Record<string, unknown>>>): void {
  tw.hooks.addHook("th-boot-tiddlers-loaded", () => {
    if (!tw.safeMode) return;
    const { wiki } = tw, house = bootSet.filter((held) => held["plugin-type"] === "plugin");
    const aside = (title: string): void => { const held = wiki.getTiddler(title); if (held) { wiki.addTiddler(new tw.Tiddler(held, { title: `SAFE: ${title}` })); wiki.deleteTiddler(title); } };
    for (const plugin of house) {
      const title = String(plugin["title"]), stands = (wiki.getTiddler(title) as { fields?: Record<string, unknown> } | undefined)?.fields?.["text"];
      aside(`$:/config/Plugins/Disabled/${title}`);
      if (stands !== plugin["text"]) { aside(title); wiki.addTiddler(new tw.Tiddler(plugin)); }
    }
    const register = wiki.registerPluginTiddlers.bind(wiki);
    wiki.registerPluginTiddlers = (type, titles) => register(type, titles === undefined ? undefined : [...titles, ...house.map((plugin) => String(plugin["title"]))]);
  });
}
