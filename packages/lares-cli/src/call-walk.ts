/** Where the live seat walk of a record call starts: this process's directory, or the vessel's working directory where the
 *  host call rides the vessel's socket (`house-door.ts`), so the walk reads as the vessel's own CLI read it. */
export const callWalk = { from: (): string => process.cwd() };
