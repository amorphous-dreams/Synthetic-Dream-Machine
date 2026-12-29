/**
 * recorded-surface — one tiddler rendered into a recording document over a real booted wiki, clicked the way the record port
 * clicks a label: `fireRecorded` on the painted node, through TW5's own listeners.
 */
import { mountCamera } from "../src/tw5-camera.js";
import { RecordingDocument, RecordingNode, cameraContainer, cameraDocument, fireRecorded } from "../src/recording-document.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki } from "./test-wiki.js";

export interface LooseWiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  addEventListener(type: string, hear: (event: Record<string, unknown>) => void): void;
}
export interface RecordedSurface {
  readonly wiki: LooseWiki;
  readonly engine: TW5Engine;
  /** Every `tm-verse-event` the wiki dispatched, in order. */
  readonly events: Array<Record<string, unknown>>;
  html(): string;
  /** Click the first painted node whose tag carries `mark` (a class or an attribute); answers whether a listener took it. */
  click(mark: string): boolean;
  /** Let TW5's change beat settle. */
  flush(): Promise<void>;
  stop(): void;
}

const ROOT = "$:/temp/recorded-surface/root";

export async function recordSurface(root: string, tiddlers: Array<Record<string, string | string[]>> = []): Promise<RecordedSurface> {
  const engine = await bootTestWiki({ tiddlers });
  engine.setTiddler({ title: ROOT, type: "text/vnd.tiddlywiki", text: root });
  const wiki = (engine.$tw as unknown as { wiki: LooseWiki }).wiki, events: Array<Record<string, unknown>> = [];
  wiki.addEventListener("tm-verse-event", (event) => events.push(event));
  const document = new RecordingDocument(), container = document.createElement("div");
  const unmount = mountCamera(engine, { rootTiddler: ROOT, document: cameraDocument(document), container: cameraContainer(container) });
  const nodes = (node: RecordingNode): RecordingNode[] => [node, ...node.childNodes.flatMap(nodes)];
  const flush = async (): Promise<void> => { for (let i = 0; i < 3; i++) await new Promise<void>((resolve) => setImmediate(resolve)); };
  await flush();
  return {
    wiki, engine, events, flush, html: () => container.innerHTML,
    click: (mark) => {
      const node = nodes(container).find((n) => n.nodeType === 1 && (n.className.split(/\s+/).includes(mark) || n.hasAttribute(mark)));
      if (!node) throw new Error(`no painted node carries ${mark}`);
      return fireRecorded(node, "click");
    },
    stop: () => { unmount(); engine.dispose(); },
  };
}
