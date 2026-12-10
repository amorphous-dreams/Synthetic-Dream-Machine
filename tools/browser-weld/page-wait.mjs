/**
 * page-wait — the browser weld's waits on a page, each ending on the page's own event and on nothing else.
 *
 * A page that paints its arrival or a terminal signal (a refusing phase, an err/warn status, a ceremony refusal, a
 * refused mirror), raises a page error, crashes or closes ends a wait at once. A page that stands alive and paints none
 * of these says nothing yet: the wait stays pending, and the harness owner's cancellation (the runner's own signal, a
 * closed page) ends it. No clock turns silence into a verdict, so a slow boot never reads as a refusal.
 */

/** The page's own terminal events, as one promise and its cleanup: a page error, a crash, a close. */
function pageEnds(page) {
  let onError, onCrash, onClose;
  const ended = new Promise((resolve) => {
    onError = (error) => resolve({ refused: `pageerror: ${error?.message ?? String(error)}` });
    onCrash = () => resolve({ refused: "page crashed" });
    onClose = () => resolve({ refused: "page closed" });
    page.on("pageerror", onError);
    page.on("crash", onCrash);
    page.on("close", onClose);
  });
  return { ended, off: () => { page.off("pageerror", onError); page.off("crash", onCrash); page.off("close", onClose); } };
}

/**
 * Wait on a page function until it answers `{ done }` (the page's verdict) or the page errors, crashes or closes.
 * The page function receives `{ arg }` and returns `{ done: value }` or a falsy value (the page has not said yet).
 * Answers `{ value }` or `{ refused }`, the refusal named. `what` names the wait for the refusal's reader.
 */
export async function awaitPage(page, pageFn, arg, { what }) {
  const ends = pageEnds(page);
  try {
    const step = await Promise.race([
      ends.ended,
      // The product's own wait: Playwright re-reads the page as it paints, and no bound cuts it.
      page.waitForFunction(pageFn, { arg }, { timeout: 0 }).then((h) => h.jsonValue()).then(
        (answer) => ({ answer }),
        (e) => ({ refused: `page closed: ${String(e).slice(0, 90)}` })),
    ]);
    if ("refused" in step) return { refused: `${what} — ${step.refused}` };
    return { value: step.answer?.done };
  } finally {
    ends.off();
  }
}

/**
 * Wait for a product witness or terminal failure. An unknown render id ends on its correlated `lar:control-result`
 * alone: every refusal on the return leg reaches the page as a result carrying its reason, so a console line stands as
 * testimony beside it (the weld's console capture keeps it), never as the verdict. `stale-target` answers the probe; an
 * `applied` or a refusal by another reason (a misrouted probe) reads false.
 * Register this wait before dispatching the unknown probe so an answer that lands before evaluate returns cannot escape it.
 * A page that paints neither its witness nor a refusal leaves the wait pending; a page error, a named fault line, a crash or
 * a close answers false.
 */
export async function waitForWitness(page, kind, mark, renderId, value) {
  let onError, onConsole, onGone;
  const terminal = new Promise((resolve) => {
    onError = () => resolve(false);
    onGone = () => resolve(false);
    onConsole = (message) => {
      if (/\[daemon-island:fault\]|\[mirror\] stand refused:/.test(message.text())) resolve(false);
    };
    page.on("pageerror", onError);
    page.on("console", onConsole);
    page.on("crash", onGone);
    page.on("close", onGone);
  });
  try {
    const outcome = await Promise.race([
      terminal,
      page.waitForFunction(({ kind, mark, renderId, value }) => {
        const events = window.__weldWorkerTrace?.events.slice(mark) ?? [];
        const phase = [...document.querySelectorAll("#phases .phase")].find((p) => /refus|fault/i.test(p.textContent ?? ""));
        const status = document.querySelector("#status");
        const mirror = document.querySelector("#mirror")?.getAttribute("data-lar-mirror");
        if (events.some((e) => e.direction === "worker-error") || phase || status?.classList.contains("err") ||
            status?.classList.contains("warn") || document.querySelector(".ceremony-ask[data-refusal]") ||
            (mirror?.startsWith("none:") && mirror !== "none:mirror-inputs-absent")) return { arrived: false };
        const dispatch = events.find((e) => e.direction === "to-worker" && e.type === "lar:control-event" &&
          (renderId ? e.renderId === renderId : e.action === "lar:sense"));
        const answered = dispatch && events.find((e) => e.direction === "from-worker" && e.workerId === dispatch.workerId &&
          e.surface === dispatch.surface && e.type === "lar:control-result" && e.eventId === dispatch.eventId && e.renderId === renderId);
        if (kind === "unknown") return answered ? { arrived: answered.status === "stale-target" } : false;
        const pane = document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection");
        const tab = (title) => pane?.querySelector(`button[data-lar-rid][data-tab-title="${title}"]`);
        const reveal = pane?.querySelector(".tc-sidebar-header > .tc-reveal");
        const arrived = kind === "recent" ? tab("$:/core/ui/SideBar/Open")?.getAttribute("aria-selected") === "false" &&
            tab("$:/core/ui/SideBar/Recent")?.getAttribute("aria-selected") === "true" :
          kind === "hidden" ? reveal?.hidden === true && !!pane?.querySelector(".tc-show-sidebar-btn[data-lar-rid]") :
          kind === "shown" ? reveal?.hidden === false && !!pane?.querySelector(".tc-hide-sidebar-btn[data-lar-rid]") :
          (pane?.innerHTML ?? "").includes(value);
        const frame = dispatch && events.some((e) => e.direction === "from-worker" && e.workerId === dispatch.workerId &&
          e.surface === dispatch.surface && e.type === "lar:frame");
        return arrived && frame ? { arrived: true } : false;
        // The page re-reads its own DOM as it paints; the race's terminal arm ends the wait where the page ends.
      }, { kind, mark, renderId, value }, { timeout: 0 }).then((h) => h.jsonValue()).then((r) => r.arrived),
    ]);
    return outcome;
  } catch {
    return false; // page closed
  } finally {
    page.off("pageerror", onError);
    page.off("console", onConsole);
    page.off("crash", onGone);
    page.off("close", onGone);
  }
}
