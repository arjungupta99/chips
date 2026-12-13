/**
 * The parts of a voice note's bubble (ADR 0305): the round button that plays it, and its spectrum,
 * lit as far as it has played (`VoiceMotion.tsx`). Apart from `Attachments.tsx` so that the player,
 * loaded only where the phone can play sound (`VoicePlayer.tsx`), draws the same button.
 *
 * The spectrum is the note's own loudness as the server measured it when it arrived, fitted to as
 * many bars as the bubble has room for (`barsOf`). A note from a server that did not measure has
 * none, and is drawn as a plain line: never a pattern made up to look like one.
 */

import { barsOf } from "@chipschat/core";
import { useState } from "react";
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "../ui/Icon";
import { PlayedReach } from "./VoiceMotion";

/** The disc's size, and the spectrum's height beside it. */
export const DISC = 34;
const TALL = 26;
const BAR = 3;
const GAP = 2;
/** The shortest a bar stands: a quiet moment still shows where it is. */
const FLOOR = 0.14;

/** The round button that plays a voice note and pauses it. */
export function VoiceDisc({
  playing,
  label,
  ground,
  ink,
  disabled,
  onPress,
  testID,
}: {
  readonly playing: boolean;
  /** What the note is called, for the button's name. */
  readonly label: string;
  readonly ground: string;
  readonly ink: string;
  readonly disabled?: boolean | undefined;
  readonly onPress: () => void;
  readonly testID?: string | undefined;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${playing ? "Pause" : "Play"} ${label}`}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.disc,
        { backgroundColor: ground, opacity: disabled ? 0.5 : 1 },
        pressed ? styles.pressed : null,
      ]}
    >
      <Icon name={playing ? "pause" : "play"} size={16} color={ink} weight={2.2} />
    </Pressable>
  );
}

/**
 * The note's loudness along its length, lit up to `played` (nought to one): the dim bars, and the
 * same bars bright in a box as wide as what has played.
 */
export function VoiceSpectrum({
  waveform,
  played,
  lit,
  dim,
  testID,
}: {
  readonly waveform: readonly number[] | undefined;
  readonly played: number;
  readonly lit: string;
  readonly dim: string;
  readonly testID?: string | undefined;
}) {
  const [width, setWidth] = useState(0);
  const count = Math.max(0, Math.floor((width + GAP) / (BAR + GAP)));
  const bars = waveform === undefined ? undefined : barsOf(waveform, count);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const row = (color: string) =>
    bars === undefined ? (
      <View style={[styles.line, { width, backgroundColor: color }]} testID="spectrum-line" />
    ) : (
      <View style={[styles.bars, { width }]} testID="spectrum-bars">
        {bars.map((level, index) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: a bar is its place in the note
            key={index}
            style={[
              styles.bar,
              { height: TALL * (FLOOR + (1 - FLOOR) * level), backgroundColor: color },
            ]}
          />
        ))}
      </View>
    );
  return (
    <View
      style={styles.spectrum}
      onLayout={onLayout}
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width === 0 ? null : (
        <>
          {row(dim)}
          <PlayedReach played={played} width={width}>
            {row(lit)}
          </PlayedReach>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { transform: [{ scale: 0.92 }] },
  spectrum: { flex: 1, height: TALL, justifyContent: "center" },
  bars: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: TALL,
  },
  bar: { width: BAR, borderRadius: BAR / 2 },
  line: { height: 2, borderRadius: 1 },
});
