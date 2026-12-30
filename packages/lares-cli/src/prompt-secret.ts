// @heleuma:exempt — thin TTY input helper beneath the anchored command grammar. Owns no semantic
// boundary; it only reads a secret from the operator without echoing it.

/**
 * prompt-secret — read a passphrase from a TTY WITHOUT echoing it (the no-echo companion to render.ts).
 *
 * The vault gestures (seal/rotate/export) need a passphrase, and a passphrase MUST NOT land in the shell
 * history, the process argv, or the terminal scrollback. So the interactive path reads it here with the
 * TTY in raw, echo-off mode; the non-interactive path (agents, CI) carries it via an environment variable
 * instead (never a flag). The bytes live only for the call that consumes them — this returns a string the
 * caller passes straight to the daemon verb (or the direct core op) and then drops.
 *
 * A double-entry confirm guards a NEW passphrase (a typo would seal the archive under a passphrase the
 * operator can never reproduce — a self-inflicted lockout).
 */

import { stdin, stdout } from "node:process";
import { ATTEMPT_BUDGET } from "@lararium/mesh/attempt-budget";
import { faceWho } from "@lararium/mesh/face-who";

/** What a shell reads after Ctrl-C (128 + SIGINT). */
export const PROMPT_STOPPED_EXIT = 130;

/** A person pressed Ctrl-C at a prompt: a choice, never a fault, so nobody prints a trace over it. */
export class PromptStopped extends Error {
  override readonly name = "PromptStopped";
  constructor() { super("aborted"); }
}

/** True when we can run an interactive no-echo prompt (a real TTY on both ends). */
export function canPromptSecret(): boolean {
  return Boolean(stdin.isTTY && stdout.isTTY);
}

/** Read one line from the TTY with echo suppressed. Rejects when stdin is not a TTY. */
export function promptSecret(label: string, stream: TtyStream = stdin): Promise<string> {
  return readTty(label, false, stream);
}

/** Read one VISIBLE line from the TTY (a choice, never a secret). Rejects when stdin is not a TTY. */
export function promptLine(label: string, stream: TtyStream = stdin): Promise<string> {
  return readTty(label, true, stream);
}

/** The slice of a TTY stream a prompt drives; defaults to the process's stdin. */
export type TtyStream = Pick<
  NodeJS.ReadStream,
  "isTTY" | "isRaw" | "setRawMode" | "resume" | "pause" | "setEncoding" | "on" | "removeListener" | "unshift"
>;

/** A bracketed paste's start and end markers (ESC [200~ and ESC [201~). */
const PASTE_MARKERS = /\u001b\[20[01]~/g;

/** Streams whose last read ended on a bare carriage return, so a line feed leading the next chunk is that CRLF's second byte. */
const crEnded = new WeakSet<object>();

function readTty(label: string, echo: boolean, stdin: TtyStream): Promise<string> {
  if (!stdin.isTTY) return Promise.reject(new Error("promptSecret: stdin is not a TTY"));
  return new Promise<string>((resolve, reject) => {
    stdout.write(label);
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let buf = "";
    const done = (rest: string, fn: () => void) => {
      stdin.setRawMode(wasRaw);
      stdin.removeListener("data", onData);
      // what followed the line end belongs to the next read: it goes back to the stream, not to the floor.
      if (rest.length > 0) stdin.unshift(rest);
      stdin.pause();
      stdout.write("\n");
      fn();
    };
    const onData = (chunk: string) => {
      // the line feed of a CRLF whose carriage return ended the previous read is the same line end.
      // a bracketed paste wraps its text in the terminal's paste markers; they carry no character of the line.
      let text = chunk.replace(PASTE_MARKERS, "");
      if (crEnded.delete(stdin) && text.startsWith("\n")) text = text.slice(1);
      for (let i = 0; i < text.length; i++) {
        const c = text[i]!;
        if (c === "\r" || c === "\n") {
          let rest = text.slice(i + 1);
          if (c === "\r") {
            if (rest.startsWith("\n")) rest = rest.slice(1);
            else if (rest.length === 0) crEnded.add(stdin);
          }
          done(rest, () => resolve(buf));
          return;
        }
        if (c === "\u0003") { done("", () => reject(new PromptStopped())); return; }   // Ctrl-C
        if (c === "\u007f" || c === "\b") {                                            // backspace
          // A visible prompt erases the character it echoed: back one column, blank it, back again. A hidden one echoed nothing.
          const chars = [...buf];
          if (chars.length === 0) continue;
          buf = chars.slice(0, -1).join("");
          if (echo) stdout.write("\b \b");
          continue;
        }
        buf += c;
        if (echo) stdout.write(c);
      }
    };
    stdin.on("data", onData);
  });
}

// ── the ward door ─────────────────────────────────────────────────────────────────────────────────────────────────

/** A ward act's route came from somewhere a script reaches: an environment variable or a piped stdin. Nothing was read. */
export class WardNeedsTty extends Error {
  override readonly name = "WardNeedsTty";
  readonly reading = "ward-needs-tty";
  constructor(verb: string, why: string) {
    super(`ward-needs-tty: ${verb} is a ward act; its route comes from a person at a terminal, typed for this act alone, and ${why}. Run it in an interactive terminal.`);
  }
}

/**
 * An environment name that reads as a ward route's carrier: a house name (`LAR_`, `LARES_`) naming a pass or a ward, or any
 * `PASSPHRASE`. The ward refuses to run while one stands, so nobody mistakes it for a route. A tool's own helper variables
 * (`GIT_ASKPASS`, `SSH_ASKPASS`) name a program, not a route, and stay out.
 */
const ROUTE_IN_ENV = /^LAR(?:ES)?_\w*(?:PASS|WARD)|PASSPHRASE/i;

/**
 * THE WARD DOOR (seat-harness#/the-ward): read one ward act's passphrase from a TTY, never echoed. It refuses `ward-needs-tty` while a
 * passphrase-shaped environment variable stands (it reads none) and when stdin is not a TTY (a pipe, a file, a script). The route
 * lives for the act that asked and nothing keeps it.
 */
export function readWardPassphrase(verb: string, opts: { readonly stream?: TtyStream; readonly env?: NodeJS.ProcessEnv; /** The face whose ward opens; absent, the worn face. */ readonly face?: number } = {}): Promise<string> {
  const env = opts.env ?? process.env;
  const carrier = Object.keys(env).find((k) => ROUTE_IN_ENV.test(k) && typeof env[k] === "string" && env[k]!.length > 0);
  if (carrier !== undefined) return Promise.reject(new WardNeedsTty(verb, `the environment carries \`${carrier}\`, which this door never reads`));
  const stream = opts.stream ?? stdin;
  if (!stream.isTTY) return Promise.reject(new WardNeedsTty(verb, "stdin is not a terminal (a pipe or a file carries nothing a ward reads)"));
  // THE PROMPT NAMES WHOSE ROUTE IT ASKS: the face by its pet name, or the worn face where the act names none.
  return promptSecret(`${verb}: ${opts.face !== undefined ? `${faceWho(opts.face)}'s` : "the worn face's"} passphrase for this one act: `, stream);
}

/**
 * Read a NEW passphrase twice and confirm the two match — the anti-lockout guard. Re-prompts on a
 * mismatch (up to `tries`), then rejects. Empty is refused (the core would refuse anyway; catch it here
 * with a friendly message).
 */
export async function promptSecretConfirmed(label: string, tries = ATTEMPT_BUDGET): Promise<string> {
  for (let i = 0; i < tries; i++) {
    const a = await promptSecret(`${label}: `);
    if (a.length === 0) { stdout.write("  (empty — try again)\n"); continue; }
    const b = await promptSecret(`${label} (confirm): `);
    if (a === b) return a;
    stdout.write("  (entries did not match — try again)\n");
  }
  throw new Error(`passphrase confirmation failed after ${tries} tries; nothing was bound`);
}
