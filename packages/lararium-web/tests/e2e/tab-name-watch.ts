/**
 * e2e/tab-name-watch — one tab's name, read from outside the page's code, for the walks that press it.
 */
import type { Page } from "playwright";

const WAIT = Number(process.env["LAR_PAGE_WAIT"] ?? 240_000);

/**
 * Watch one tab's name from outside the page's code: every hello the page posts, every name its tab store takes, and each
 * answer the lock manager gives a document that asks to hold a stored name. The two logs ride the tab's own session store,
 * so they outlast each reload.
 */
export const watchName = (): void => {
  const hellos: string[] = [];
  (window as unknown as { __larHellos: string[] }).__larHellos = hellos;
  for (const proto of [Worker.prototype, MessagePort.prototype] as unknown as { postMessage: (...args: unknown[]) => void }[]) {
    const post = proto.postMessage;
    proto.postMessage = function (this: unknown, ...args: unknown[]) {
      const msg = args[0] as { t?: string; tabSession?: string } | null;
      if (msg?.t === "hello" && typeof msg.tabSession === "string") hellos.push(msg.tabSession);
      return post.apply(this, args);
    };
  }
  const set = Storage.prototype.setItem;
  const log = (key: string, value: string): void => set.call(sessionStorage, key, JSON.stringify([...JSON.parse(sessionStorage.getItem(key) ?? "[]") as string[], value]));
  Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
    if (this === sessionStorage && key === "lares:unsent-tab") log("walk:minted", value);
    set.call(this, key, value);
  };
  const request = LockManager.prototype.request as unknown as (...args: unknown[]) => Promise<unknown>;
  (LockManager.prototype as unknown as { request: unknown }).request = function (this: LockManager, name: string, ...rest: unknown[]) {
    const [options, callback] = rest as [{ ifAvailable?: boolean }, ((lock: unknown) => unknown) | undefined];
    if (!name.startsWith("lares:unsent-tab:") || typeof callback !== "function" || !options.ifAvailable) return request.call(this, name, ...rest);
    return request.call(this, name, options, (lock: unknown) => { log("walk:claims", lock ? "free" : "held"); return callback(lock); });
  };
};

/** The name this document's hello sent: the walk waits for the hello itself. */
export const helloName = async (page: Page): Promise<string> => {
  await page.waitForFunction(() => ((window as unknown as { __larHellos?: string[] }).__larHellos?.length ?? 0) > 0, undefined, { timeout: WAIT });
  return page.evaluate(() => (window as unknown as { __larHellos: string[] }).__larHellos[0]!);
};
export const storedName = (page: Page): Promise<string | null> => page.evaluate(() => sessionStorage.getItem("lares:unsent-tab"));
export const logged = (page: Page, key: "walk:minted" | "walk:claims"): Promise<string[]> => page.evaluate((k) => JSON.parse(sessionStorage.getItem(k) ?? "[]") as string[], key);
