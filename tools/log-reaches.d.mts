import type { ChildProcess } from "node:child_process";
/** True once the child's log carries `mark`; false once the child leaves without it. */
export function logReaches(child: ChildProcess, read: () => string, mark: string): Promise<boolean>;
