/**
 * Hold the field to record a voice note (ADR 0304): the numbers and the plain decisions, kept apart
 * from the gesture and the motion so they can be tested under Node.
 *
 * A finger held still on an empty field for `HOLD_MS` starts a recording. Let go on the pill, and
 * the note goes to whoever the field is aimed at, once its upload is in; drag off the pill, past
 * `OFF_AT`, and letting go there throws it away (Arjun, 11 December 2026: "drag out and release
 * outside should actually cancel the recording. release inside should send the message"). A
 * recording shorter than `SHORTEST_MS` is taken for a held tap, and nothing goes.
 */

/**
 * How long a finger rests on the field before it is recording rather than tapping: 0.3 s. It
 * first was 0.3 s, then half as long again (Arjun, 11 December 2026), then 0.405 s, 0.375 s and
 * 0.35 s the next morning, and back to 0.3 s, on his word each time; well clear of the half second
 * after which iOS gives the words a press of their own.
 */
export const HOLD_MS = 300;
/** Shorter than this, and it was a held tap: nothing goes, and nothing is said. */
export const SHORTEST_MS = 500;
/** How far past the field's edges, any way, the finger goes before it is off the pill. */
export const OFF_AT = 36;
/** How many bars stand for the voice while it records. */
export const LEVEL_BARS = 14;

export type HoldEnd = "send" | "short" | "bin";

/** What letting go does, from how long it recorded and whether the finger let go on the pill. */
export function endOf(ms: number, sends: boolean): HoldEnd {
  if (ms < SHORTEST_MS) return "short";
  return sends ? "send" : "bin";
}

/**
 * Whether a finger at (`x`, `y`) in the field is off the pill over it, so that letting go throws
 * the note away: more than `OFF_AT` past the field's edges, or past the + on its left, which the
 * pill spreads over by `reach`. Before the field has been measured, nowhere is off it.
 */
export function isOff(
  x: number,
  y: number,
  size: { readonly width: number; readonly height: number },
  reach: number,
): boolean {
  "worklet";
  if (size.width <= 0) return false;
  return x < -reach - OFF_AT || x > size.width + OFF_AT || y < -OFF_AT || y > size.height + OFF_AT;
}

/**
 * How loud, from nought to one, from the recorder's meter in decibels below full scale. A room's
 * quiet sits near -50 and a voice close to the phone near -10.
 */
export function levelOf(decibels: number | undefined): number {
  if (decibels === undefined || !Number.isFinite(decibels)) return 0;
  return Math.min(1, Math.max(0, (decibels + 50) / 40));
}

/**
 * How tall each level bar stands at rest and at full voice: taller in the middle, so the row reads
 * as one voice and not a row of meters.
 */
export function barShape(index: number, count = LEVEL_BARS): number {
  const middle = (count - 1) / 2;
  return 0.55 + 0.45 * Math.cos(((index - middle) / count) * Math.PI);
}

/** A held note's wave, drawn the same for the same length: bars between a quarter and full height. */
export function waveOf(ms: number, count: number): readonly number[] {
  let seed = Math.floor(ms / 100) * 9301 + 49_297;
  return Array.from({ length: count }, () => {
    seed = (seed * 9301 + 49_297) % 233_280;
    return 0.25 + 0.75 * (seed / 233_280);
  });
}

/** Whether a hold may start: an empty field, nothing staged, and a way to keep a file. */
export function canHold({
  text,
  staged,
  files,
  audio,
  disabled,
  typing,
  busy,
}: {
  readonly text: string;
  readonly staged: number;
  readonly files: boolean;
  readonly audio: boolean;
  readonly disabled: boolean;
  /**
   * The field has the keys: a press on it then is the words' own, for the caret or a selection,
   * and a recording under the keys would have no finger the field knows of to end it.
   */
  readonly typing: boolean;
  /** A hold or a held note is already under way. */
  readonly busy: boolean;
}): boolean {
  return text === "" && staged === 0 && files && audio && !disabled && !typing && !busy;
}
