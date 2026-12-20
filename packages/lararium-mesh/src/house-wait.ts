/** A raising house waits on a caller's probe and wake. DAM: imports nothing; holds no shared state. */
export async function waitForHouse<T>(ports: {
  probe: () => Promise<{ ready: true; value: T } | { ready: false }>;
  rest: () => Promise<void>;
  signal?: AbortSignal;
  onWait?: () => void;
  met?: boolean;
}): Promise<T | undefined> {
  const step = async <V>(run: () => Promise<V>): Promise<{ stopped: true } | { stopped: false; value: V }> => {
    const signal = ports.signal;
    if (!signal) return { stopped: false, value: await run() };
    if (signal.aborted) return { stopped: true };
    return await new Promise((resolve, reject) => {
      const stop = () => { signal.removeEventListener("abort", stop); resolve({ stopped: true }); };
      signal.addEventListener("abort", stop, { once: true });
      if (signal.aborted) { stop(); return; }
      Promise.resolve().then(run).then(
        value => { signal.removeEventListener("abort", stop); resolve({ stopped: false, value }); },
        error => { signal.removeEventListener("abort", stop); reject(error); },
      );
    });
  };
  let waiting = false;
  for (;;) {
    if (ports.signal?.aborted) return undefined;
    if (!ports.met || waiting) {
      const answer = await step(ports.probe);
      if (answer.stopped) return undefined;
      if (answer.value.ready) return answer.value.value;
    }
    if (!waiting) { waiting = true; ports.onWait?.(); }
    if ((await step(ports.rest)).stopped) return undefined;
  }
}
