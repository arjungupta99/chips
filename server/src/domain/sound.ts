/**
 * What the server makes of a voice note (ADR 0054): whether anyone spoke in it, what is kept of
 * what whisper wrote, and how long the tools may take. Pure: the adapter runs the tools, this
 * decides, and the tests need no binary.
 */

import {
  LONGEST_VOICE_NOTE_MS,
  MAX_TRANSCRIPT_LENGTH,
  WAVEFORM_BARS,
  WAVEFORM_TOP,
} from "@chipschat/protocol";

/** The rate whisper hears at: mono, sixteen kilohertz, sixteen bits. */
export const SPEECH_SAMPLE_RATE = 16_000;

/** Sound longer than this is kept with its length and no transcript: it is not a voice note. */
export const LONGEST_TRANSCRIPT_MS = LONGEST_VOICE_NOTE_MS;

/** How long ffprobe may take to measure sound, and ffmpeg to turn it into what whisper reads. */
export const HEAR_TIMEOUT_MS = 20_000;

/** Half the note's length, at least half a minute and at most two and a half. */
export function transcribeTimeoutMs(durationMs: number): number {
  return Math.min(Math.max(durationMs / 2, 30_000), 150_000);
}

/** A twentieth of a second, at the speech rate. */
const WINDOW = SPEECH_SAMPLE_RATE / 50;

/**
 * 40 dB below full scale: quieter than anyone talking into a phone, whose quarter second sits at
 * 25 dB below or louder, and louder than a room heard from the pocket. It was 45 until a still
 * room's four seconds cleared it by one window, and whisper wrote a count to ten for them
 * (Arjun's phone, 12 December 2026).
 */
const SPEAKING = 32_768 * 10 ** (-40 / 20);

/** A quarter of a second of it, in windows: less is a cough, a tap, a pocket. */
const ENOUGH_WINDOWS = 13;

/**
 * Whether anyone could have spoken: a quarter of a second, all told, loud enough to be a voice.
 * Whisper given silence writes words anyway — "Thank you." — and a harness would read them as the
 * person's, so silence is never handed to it.
 */
export function hasVoice(samples: Int16Array): boolean {
  let loud = 0;
  for (let start = 0; start + WINDOW <= samples.length; start += WINDOW) {
    let sum = 0;
    for (let index = start; index < start + WINDOW; index += 1) {
      const sample = samples[index] ?? 0;
      sum += sample * sample;
    }
    if (Math.sqrt(sum / WINDOW) >= SPEAKING) loud += 1;
    if (loud >= ENOUGH_WINDOWS) return true;
  }
  return false;
}

/** The fewest samples a bar of a waveform is measured over: a millisecond, at the speech rate. */
const FEWEST_PER_BAR = SPEECH_SAMPLE_RATE / 1000;

/** How far under the note's loudest moment a bar still shows: quieter than this is the floor. */
const WAVEFORM_RANGE_DB = 40;

/**
 * How loud a voice note is along its length, for the spectrum its bubble draws (ADR 0305): its
 * samples cut into `bars` runs, each run's loudness in decibels under the loudest run's, over the
 * forty a voice moves through, as 0 to 100. Fewer bars for a note too short to fill them; nothing
 * for one with almost no samples. Silence throughout is every bar at 0, which is what it is.
 */
export function waveformOf(samples: Int16Array, bars = WAVEFORM_BARS): number[] | undefined {
  const count = Math.min(bars, Math.floor(samples.length / FEWEST_PER_BAR));
  if (count < 1) return undefined;
  const loudness: number[] = [];
  for (let bar = 0; bar < count; bar += 1) {
    const start = Math.floor((bar * samples.length) / count);
    const end = Math.floor(((bar + 1) * samples.length) / count);
    let sum = 0;
    for (let index = start; index < end; index += 1) {
      const sample = samples[index] ?? 0;
      sum += sample * sample;
    }
    loudness.push(Math.sqrt(sum / Math.max(1, end - start)));
  }
  const loudest = Math.max(...loudness);
  if (loudest === 0) return loudness.map(() => 0);
  return loudness.map((each) => {
    if (each === 0) return 0;
    const under = 20 * Math.log10(each / loudest);
    const level = (WAVEFORM_RANGE_DB + under) / WAVEFORM_RANGE_DB;
    return Math.round(Math.min(1, Math.max(0, level)) * WAVEFORM_TOP);
  });
}

/** A segment that is only whisper naming a sound: `[BLANK_AUDIO]`, `(music)`, `*laughs*`. */
const NOT_SPEECH = /^\s*(\[[^\]]*\]|\([^)]*\)|\*[^*]*\*)\s*$/;

/**
 * What was said, from whisper's segments: the ones that name a sound dropped, the rest joined on
 * single spaces. Nothing when no letter or digit is left.
 */
export function transcriptOf(segments: readonly string[]): string | undefined {
  const text = segments
    .filter((segment) => !NOT_SPEECH.test(segment))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!/[\p{L}\p{N}]/u.test(text)) return undefined;
  return text.slice(0, MAX_TRANSCRIPT_LENGTH);
}
