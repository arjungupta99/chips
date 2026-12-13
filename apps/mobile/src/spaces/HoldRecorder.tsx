/**
 * The recording a hold on the field makes (ADR 0304): mounted as the hold starts, recording at
 * once, and let go of once its pill has gone. The same note as the attach sheet's (ADR 0054,
 * `VoiceRecorder.tsx`): one channel of AAC in an M4A at 96 kb/s, five minutes at most, and the
 * server writes down what was said before its upload answers.
 *
 * Let go, and where the finger was and what it recorded decide (`endOf`): on the pill and long
 * enough, and the note is handed to the composer to stage and send; dragged off the pill, it is
 * thrown away; too short, and it is dropped. The first hold on a
 * phone that has not been asked for the microphone asks, and records nothing: the system's question
 * takes the finger away, so the field says to hold again.
 *
 * In a file of its own, loaded only where `hasAudio()` says the native half is there.
 */

import { LONGEST_VOICE_NOTE_MS } from "@chipschat/protocol";
import {
  getRecordingPermissionsAsync,
  type RecordingOptions,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import * as feel from "../ui/haptics";
import { HoldPill, type PillPhase } from "./HoldMotion";
import { endOf, type HoldEnd, levelOf } from "./hold";
import { type Picked, voiceNote } from "./picked";
import type { Hold } from "./useHold";

const VOICE: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 96_000,
  isMeteringEnabled: true,
};

/** How often the time and the level are read while it records. */
const READ_MS = 100;

/** What the composer has made of a note handed to it. */
export type HeldOutcome = "waiting" | "sent" | "drop";

const NO_MIC = "Chips may not use the microphone. Allow it in Settings.";

/** What a stopped recording comes to: how the pill goes, what the field says, and what is sent. */
interface Landing {
  readonly phase: PillPhase;
  readonly said?: string;
  readonly uri?: string;
}

function landingOf(end: HoldEnd, uri: string | null): Landing {
  if (end === "bin") return { phase: "bin" };
  // A held tap says nothing: it said how to record until Arjun asked for it gone (12 December 2026).
  if (end === "short") return { phase: "short" };
  if (uri === null) return { phase: "drop", said: "Could not keep the recording." };
  return { phase: "send", uri };
}

/**
 * What the field says when there is no recording to be had. Asking for the microphone takes the
 * finger, so nothing is recorded the time it is asked.
 */
async function refusal(now: Readiness & { readonly ready: false }): Promise<string> {
  if (!now.ask) return now.said ?? NO_MIC;
  const asked = await requestRecordingPermissionsAsync().catch(() => ({ granted: false }));
  return asked.granted ? "Hold the field again to record." : NO_MIC;
}

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** How far a recorder got before the hold began: ready, or why not. */
type Readiness =
  | { readonly ready: true }
  | { readonly ready: false; readonly ask: boolean; readonly said?: string };

export function HoldRecorder({
  started: holding,
  ended,
  outcome,
  hold,
  inset,
  onRecorded,
  onSaid,
  onCancel,
  onGone,
}: {
  /**
   * Whether the hold has begun. Mounted a beat before it, as a finger rests on the field, the
   * recorder gets ready meanwhile, so the recording starts the moment the hold does and the first
   * word is kept; nothing is drawn, and nothing is recorded, until it has.
   */
  readonly started: boolean;
  /** Undefined while the finger is down; let go, whether it was on the pill, to send. */
  readonly ended: boolean | undefined;
  /** What became of the note handed over: still going up, in the room, or dropped. */
  readonly outcome: HeldOutcome;
  readonly hold: Hold;
  /** How far the + reaches from the row's left edge. */
  readonly inset: number;
  /** A note to stage and send. */
  readonly onRecorded: (picked: Picked) => void;
  /** A sentence for over the field: a recording not kept, or a microphone not to be had. */
  readonly onSaid: (sentence: string) => void;
  /** The held note is not to go after all. */
  readonly onCancel: () => void;
  /** It has gone from sight. */
  readonly onGone: () => void;
}) {
  const recorder = useAudioRecorder(VOICE);
  const [phase, setPhase] = useState<PillPhase>("rec");
  const [recording, setRecording] = useState(false);
  const state = useAudioRecorderState(recorder, READ_MS);
  // How long the note runs, once it has stopped; while it records, the recorder's own count.
  const [kept, setKept] = useState<number | undefined>(undefined);
  // Getting ready is a few awaits, begun as the finger lands.
  const readying = useRef<Promise<Readiness> | undefined>(undefined);
  // Starting waits for them; a finger let go before it is done waits for starting.
  const started = useRef<Promise<boolean> | undefined>(undefined);
  const stopped = useRef(false);
  const told = useRef({ onRecorded, onSaid });
  told.current = { onRecorded, onSaid };

  // The microphone allowed, the phone set to record, the file ready: all but the recording itself.
  // Nobody is asked here, since this finger may yet turn out to be a tap.
  const ready = useCallback(async (): Promise<Readiness> => {
    try {
      const allowed = await getRecordingPermissionsAsync();
      if (!allowed.granted) return { ready: false, ask: allowed.canAskAgain };
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      return { ready: true };
    } catch (error) {
      return { ready: false, ask: false, said: `Could not start recording: ${reason(error)}` };
    }
  }, [recorder]);

  const start = useCallback(async (): Promise<boolean> => {
    const now = await (readying.current ?? ready());
    if (!now.ready) {
      told.current.onSaid(await refusal(now));
      return false;
    }
    if (stopped.current) return false;
    try {
      recorder.record();
    } catch (error) {
      told.current.onSaid(`Could not start recording: ${reason(error)}`);
      return false;
    }
    setRecording(true);
    return true;
  }, [recorder, ready]);

  useEffect(() => {
    readying.current = ready();
  }, [ready]);

  useEffect(() => {
    if (holding && started.current === undefined) started.current = start();
  }, [holding, start]);

  // What a stopped recording comes to, carried out.
  const land = useCallback((landed: Landing) => {
    if (landed.phase === "bin") feel.warning();
    if (landed.said !== undefined) told.current.onSaid(landed.said);
    setPhase(landed.phase);
    if (landed.uri !== undefined) told.current.onRecorded(voiceNote(landed.uri, new Date(), false));
  }, []);

  const finish = useCallback(
    async (sends: boolean, ms: number) => {
      if (stopped.current) return;
      stopped.current = true;
      const going = (await (started.current ?? Promise.resolve(false))) === true;
      if (!going) {
        setPhase("drop");
        return;
      }
      // A recorder that will not stop has nothing worth keeping.
      const kept = await recorder.stop().then(
        () => recorder.uri,
        () => null,
      );
      setRecording(false);
      setKept(ms);
      land(landingOf(endOf(ms, sends), kept));
    },
    [recorder, land],
  );

  // Let go. The time is read once, as the finger leaves: the count goes on a little after.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    if (ended !== undefined) void finish(ended, state.durationMillis);
  }, [ended, finish]);

  // Five minutes, and the note goes as it is, though the finger is still down: a person who held on
  // that long meant it to.
  useEffect(() => {
    if (recording && state.durationMillis >= LONGEST_VOICE_NOTE_MS) {
      void finish(true, state.durationMillis);
    }
  }, [recording, state.durationMillis, finish]);

  // What the composer made of the note.
  useEffect(() => {
    if (outcome === "sent") setPhase("sent");
    else if (outcome === "drop") setPhase((now) => (now === "send" ? "drop" : now));
  }, [outcome]);

  // Let go of mid-recording (the room closed): the recording stops, and the phone goes back to
  // playing through its speaker.
  useEffect(
    () => () => {
      if (!stopped.current) {
        stopped.current = true;
        void Promise.resolve(started.current).then((going) =>
          going === true ? recorder.stop().catch(() => undefined) : undefined,
        );
      }
      void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    },
    [recorder],
  );

  const ms = kept ?? (recording ? state.durationMillis : 0);
  if (!holding) return null;
  return (
    <HoldPill
      phase={phase}
      ms={ms}
      level={recording ? levelOf(state.metering) : 0}
      hold={hold}
      inset={inset}
      onCancel={onCancel}
      onGone={onGone}
    />
  );
}
