/**
 * A voice note, playing (ADR 0054, ADR 0305): the bubble's round button that plays and pauses it,
 * over `expo-audio`'s player, saying how far it has got as it goes — every tenth of a second, so
 * the spectrum lights steadily rather than in half-second steps. It starts as soon as it has the
 * file, since a tap is what fetched it, and goes back to the start when it ends.
 *
 * In a file of its own, loaded only where `hasAudio()` says the native half is there.
 */

import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect } from "react";
import { VoiceDisc } from "./VoiceBits";

/** How often the player says where it is. */
const READ_MS = 100;

export function VoicePlayer({
  uri,
  label,
  ground,
  ink,
  onTime,
}: {
  readonly uri: string;
  /** What the note is called, for the button's name. */
  readonly label: string;
  /** The disc's colours, which are the bubble's. */
  readonly ground: string;
  readonly ink: string;
  /** Where it has got to, in milliseconds, while it plays. */
  readonly onTime: (ms: number) => void;
}) {
  const player = useAudioPlayer(uri, { updateInterval: READ_MS });
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    // Heard in silent mode too: a note somebody tapped is a note they want to hear.
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
      .catch(() => undefined)
      .then(() => player.play());
  }, [player]);

  useEffect(() => {
    if (!status.didJustFinish) return;
    player.pause();
    void player.seekTo(0);
  }, [status.didJustFinish, player]);

  useEffect(() => {
    onTime(status.didJustFinish ? 0 : Math.round(status.currentTime * 1000));
  }, [status.currentTime, status.didJustFinish, onTime]);

  return (
    <VoiceDisc
      playing={status.playing}
      label={label}
      ground={ground}
      ink={ink}
      onPress={() => (status.playing ? player.pause() : player.play())}
      testID="voice-player"
    />
  );
}
