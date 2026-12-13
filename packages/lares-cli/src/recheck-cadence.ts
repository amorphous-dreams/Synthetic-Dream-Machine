/**
 * recheck-cadence — the one place a wait spaces its re-reads of state that raises no event.
 *
 * Some waits read a thing no event announces (a process table, a probe of another process's port, a vessel's own breath
 * record). Their loop reads, then lets one span pass, then reads again. The span SPACES the reads and decides nothing: the
 * reading ends the wait, never the span, and no loop compares the span against a deadline. Every wait that rides an event
 * (a socket's close, a child's exit, a file-watch event) uses that event instead, and never this.
 */
// clockless: T — the span spaces re-reads of state no event announces; the reading ends the wait.
export const recheckAfter = (ms: number): Promise<void> => new Promise<void>((resolve) => { setTimeout(resolve, ms); });
