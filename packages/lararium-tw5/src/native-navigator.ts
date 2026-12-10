/** Sketch: lar:///ha.ka.ba/lares/docs/pono/wiki-surface-scout · awaits carrier-act */
/** Stand TW5's own navigator headlessly; writes go to the wiki the engine holds. */
export interface NativeNavigator {
  dispatchEvent(event: Record<string, unknown>): unknown;
  invokeActionString(actions: string, triggeringWidget?: unknown, event?: unknown, variables?: Record<string, string>): unknown;
}

/** Carry a door's message into TW5's event shape without restricting the message or its parameters. */
export function sendNativeMessage(
  navigator: NativeNavigator, message: string, param?: string, paramObject?: Record<string, unknown>,
): unknown {
  return navigator.dispatchEvent({
    type: message,
    ...(param === undefined ? {} : { param, ...(message === "tm-navigate" ? { navigateTo: param } : {}) }),
    ...(paramObject === undefined ? {} : { paramObject }),
  });
}

interface Widget extends NativeNavigator {
  render(parent: unknown, next: null): void;
  children?: Widget[];
  handleEditTiddlerEvent?: unknown;
}

/** The navigator stays under the real root, so TW5's other native message handlers remain reachable. */
export function standNativeNavigator(engine: unknown): NativeNavigator {
  const tw = engine as {
    wiki: { parseText(type: string, text: string): unknown; makeWidget(parser: unknown, options: unknown): Widget };
    fakeDocument: { createElement(tag: string): unknown };
    rootWidget: unknown;
  };
  const parser = tw.wiki.parseText("text/vnd.tiddlywiki", '<$navigator story="$:/StoryList" history="$:/HistoryList"/>');
  const root = tw.wiki.makeWidget(parser, { document: tw.fakeDocument, parentWidget: tw.rootWidget });
  root.render(tw.fakeDocument.createElement("div"), null);
  const find = (widget: Widget): Widget | undefined => {
    if (typeof widget.handleEditTiddlerEvent === "function") return widget;
    for (const child of widget.children ?? []) { const found = find(child); if (found) return found; }
    return undefined;
  };
  const navigator = find(root);
  if (!navigator) throw new Error("native navigator did not stand");
  return navigator;
}
