/**
 * What a hold on the field looks like (ADR 0304, his A in
 * `chips-notes/mocks/hold-to-record/hold-to-record.html`): a pill over the field that records,
 * and the + beside it stepping aside for it.
 *
 * Starting, the field turns yellow at exactly its own size, then grows left over the + as the +
 * shrinks away under its edge; the dot, the time, the level bars and "Drag off to cancel" come in
 * one after another as it lands, and a soft ring goes out from it. Let go on it, and it draws back
 * in to the field's own size as the + comes back, turning the field's colour and holding the note,
 * until the note has gone into the room, when it lifts away. Drag off it and it turns red and says
 * "Let go to cancel" (Arjun, 11 December 2026: "drag out and release outside should actually cancel
 * the recording"); let go there, and the mic leaps into a bin where the dot was, which gulps, and
 * the red drains. A hold too short to be a note shakes and drains.
 *
 * It is drawn over the glass, not as glass: the + is glass, and it only ever scales under the pill,
 * because UIKit draws no glass under a view that fades (`UndoPill.tsx`). Every move is a curve that
 * settles, never a constant speed; with Reduce Motion on, nothing moves and the colours only fade.
 *
 * Under Jest this file is mocked to plain views that say which phase they show.
 */

import { formatDuration } from "@chipschat/core";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Icon } from "../ui/Icon";
import { usePalette, useScheme } from "../ui/theme";
import { SPACE, TEXT } from "../ui/tokens";
import { useReduceMotion } from "../ui/useReduceMotion";
import { FIELD } from "./fieldShape";
import { barShape, LEVEL_BARS, waveOf } from "./hold";
import type { Hold } from "./useHold";

/** Where a hold has got to, as the pill draws it. */
export type PillPhase =
  /** Recording, under the finger. */
  | "rec"
  /** Let go to send: back to the field, holding the note while it goes up. */
  | "send"
  /** The note is in the room: the pill lifts away. */
  | "sent"
  /** The note stays as a chip (it failed, or words were typed), or was taken back: it fades. */
  | "drop"
  /** Thrown away. */
  | "bin"
  /** Too short to be a note. */
  | "short";

/** The curve the pill grows and shrinks on: quick off the mark, a long soft landing. */
const GROW = Easing.bezier(0.32, 0.72, 0, 1);
/** What comes in settles; what leaves speeds up as it goes. */
const SETTLE = Easing.bezier(0.22, 1, 0.36, 1);
const LEAVE = Easing.bezier(0.4, 0, 1, 1);
const FADE = Easing.out(Easing.quad);
/** The recording's yellow: a deep one on light, the mark's gold on dark (the mock's `--rec`). */
const REC_LIGHT = "#e2a500";
/** The bars in a held note's wave. */
const WAVE_BARS = 22;
/** The dot's place in the strip, which the bin takes when the note is thrown away. */
const DOT_AT = 16;

/** How far the + steps aside: it shrinks to this, under the pill's edge. */
const PLUS_SMALL = 0.55;

/** The + beside the field: it shrinks under the pill as the pill grows over it. */
export function PlusAside({
  spread,
  children,
}: {
  readonly spread: SharedValue<number>;
  readonly children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - PLUS_SMALL) * spread.value }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function HoldPill({
  phase,
  ms,
  level,
  hold,
  inset,
  onCancel,
  onGone,
}: {
  readonly phase: PillPhase;
  /** How long it has recorded, or how long the note runs. */
  readonly ms: number;
  /** How loud, from nought to one. */
  readonly level: number;
  readonly hold: Hold;
  /** How far the + reaches from the row's left edge: the pill's left at the field's own size. */
  readonly inset: number;
  /** Don't send the held note after all. */
  readonly onCancel: () => void;
  /** It has gone from sight, and can be let go. */
  readonly onGone: () => void;
}) {
  const palette = usePalette();
  const dark = useScheme() === "dark";
  const still = useReduceMotion();
  const rec = dark ? palette.gold : REC_LIGHT;
  const { spread, off } = hold;
  // Moves take no time under Reduce Motion; fades keep a little.
  const move = (duration: number) => (still ? 0 : duration);

  const fill = useSharedValue(0);
  const red = useSharedValue(0);
  // Off the pill: letting go throws the note away.
  const away = useSharedValue(0);
  const ring = useSharedValue(0);
  const strip = useSharedValue(0);
  const inDot = useSharedValue(0);
  const inTime = useSharedValue(0);
  const inBars = useSharedValue(0);
  const inLabel = useSharedValue(0);
  const blink = useSharedValue(1);
  const pulse = useSharedValue(0);
  const note = useSharedValue(0);
  const lift = useSharedValue(0);
  const base = useSharedValue(1);
  const shake = useSharedValue(0);
  const leapX = useSharedValue(0);
  const leapY = useSharedValue(0);
  const leap = useSharedValue(0);
  const lid = useSharedValue(0);
  const wobble = useSharedValue(0);

  const gone = useRef(onGone);
  gone.current = onGone;
  const leave = () => gone.current();

  // Red off the pill, and back.
  useAnimatedReaction(
    () => off.value,
    (now, before) => {
      if (now === before) return;
      away.value = withTiming(now ? 1 : 0, { duration: 160, easing: FADE });
    },
  );

  // The shared values are this pill's own and stable; only the phase moves it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    switch (phase) {
      case "rec": {
        // Yellow at the field's own size first; then it grows left over the +.
        fill.value = withTiming(1, { duration: 130, easing: FADE });
        ring.value = withTiming(1, { duration: 130, easing: FADE });
        spread.value = withSequence(
          withTiming(0, { duration: 0 }),
          withDelay(140, withTiming(1, { duration: move(380), easing: GROW })),
        );
        strip.value = withDelay(150, withTiming(1, { duration: 160, easing: FADE }));
        const part = (value: SharedValue<number>, delay: number) => {
          value.value = withDelay(delay, withTiming(1, { duration: move(420), easing: SETTLE }));
        };
        inDot.value = withDelay(170, withSpring(1, { stiffness: 420, damping: 15 }));
        part(inTime, 200);
        part(inBars, 240);
        part(inLabel, 270);
        blink.value = withDelay(
          720,
          withRepeat(
            withTiming(0.35, { duration: 700, easing: Easing.inOut(Easing.quad) }),
            -1,
            true,
          ),
        );
        if (!still) {
          pulse.value = withDelay(400, withTiming(1, { duration: 700, easing: SETTLE }));
        }
        return;
      }
      case "send": {
        // Back to the field's own size as the + comes back, the yellow giving way to the field's
        // colour, and the note in its place.
        cancelAnimation(blink);
        spread.value = withTiming(0, { duration: move(340), easing: GROW });
        strip.value = withTiming(0, { duration: 140, easing: LEAVE });
        ring.value = withTiming(0, { duration: 200, easing: FADE });
        fill.value = withDelay(70, withTiming(0, { duration: 240, easing: FADE }));
        note.value = withDelay(110, withTiming(1, { duration: 260, easing: SETTLE }));
        return;
      }
      case "sent": {
        // The note has gone into the room: it lifts away, and the field is the field again.
        lift.value = withTiming(1, { duration: move(260), easing: LEAVE });
        note.value = withTiming(0, { duration: 220, easing: LEAVE });
        base.value = withDelay(
          60,
          withTiming(0, { duration: 220, easing: FADE }, (done) => {
            if (done) scheduleOnRN(leave);
          }),
        );
        return;
      }
      case "drop": {
        spread.value = withTiming(0, { duration: move(300), easing: GROW });
        strip.value = withTiming(0, { duration: 140, easing: LEAVE });
        note.value = withTiming(0, { duration: 160, easing: LEAVE });
        fill.value = withTiming(0, { duration: 200, easing: FADE });
        red.value = withTiming(0, { duration: 200, easing: FADE });
        ring.value = withTiming(0, { duration: 200, easing: FADE });
        base.value = withDelay(
          80,
          withTiming(0, { duration: 200, easing: FADE }, (done) => {
            if (done) scheduleOnRN(leave);
          }),
        );
        return;
      }
      case "short": {
        // A shake that settles as it goes, and it drains.
        cancelAnimation(blink);
        strip.value = withTiming(0, { duration: 120, easing: LEAVE });
        if (!still) {
          shake.value = withSequence(
            ...[-8, 7, -5, 3, -1, 0].map((x) =>
              withTiming(x, { duration: 70, easing: Easing.inOut(Easing.quad) }),
            ),
          );
        }
        spread.value = withDelay(move(200), withTiming(0, { duration: move(320), easing: GROW }));
        fill.value = withDelay(200, withTiming(0, { duration: 260, easing: FADE }));
        ring.value = withDelay(200, withTiming(0, { duration: 260, easing: FADE }));
        base.value = withDelay(
          300,
          withTiming(0, { duration: 220, easing: FADE }, (done) => {
            if (done) scheduleOnRN(leave);
          }),
        );
        return;
      }
      case "bin": {
        // The mic leaps out of the strip and drops into the bin; the lid shuts behind it, the bin
        // gulps and wobbles, and the red drains as the pill goes back to the field.
        cancelAnimation(blink);
        strip.value = withTiming(0, { duration: 120, easing: LEAVE });
        const flight = move(640);
        const drain = flight + move(240);
        if (flight > 0) {
          leap.value = withSequence(
            withTiming(1, { duration: 0 }),
            withDelay(flight - 20, withTiming(0, { duration: 40 })),
          );
          leapX.value = withTiming(1, { duration: flight, easing: Easing.linear });
          leapY.value = withSequence(
            withTiming(1, { duration: flight * 0.45, easing: Easing.bezier(0.2, 0.65, 0.4, 1) }),
            withTiming(0, { duration: flight * 0.55, easing: Easing.bezier(0.55, 0, 0.85, 0.75) }),
          );
          lid.value = withSequence(
            withDelay(flight * 0.38, withTiming(1, { duration: 160, easing: SETTLE })),
            withDelay(flight * 0.4, withTiming(0, { duration: 140, easing: LEAVE })),
          );
          wobble.value = withDelay(
            flight,
            withSequence(
              ...[-12, 8, -3, 0].map((angle) =>
                withTiming(angle, { duration: 110, easing: Easing.inOut(Easing.quad) }),
              ),
            ),
          );
        }
        spread.value = withDelay(drain, withTiming(0, { duration: move(320), easing: GROW }));
        red.value = withSequence(
          withTiming(1, { duration: 0 }),
          withDelay(drain, withTiming(0, { duration: 280, easing: FADE })),
        );
        fill.value = withDelay(drain, withTiming(0, { duration: 280, easing: FADE }));
        ring.value = withDelay(drain, withTiming(0, { duration: 200, easing: FADE }));
        base.value = withDelay(
          drain + 120,
          withTiming(0, { duration: 220, easing: FADE }, (done) => {
            if (done) scheduleOnRN(leave);
          }),
        );
        return;
      }
    }
  }, [phase]);

  const place = useAnimatedStyle(() => ({
    left: inset * (1 - spread.value),
    transform: [{ translateX: shake.value }],
  }));
  const ground = useAnimatedStyle(() => ({ opacity: base.value }));
  const yellow = useAnimatedStyle(() => ({ opacity: fill.value * (1 - red.value) }));
  const reddish = useAnimatedStyle(() => ({
    opacity: Math.max(red.value * Math.max(fill.value, ring.value), fill.value * away.value),
  }));
  const rim = useAnimatedStyle(() => ({
    opacity: ring.value,
    borderColor: red.value > 0.5 || away.value > 0.5 ? palette.red : palette.gold,
  }));
  const wave = useAnimatedStyle(() => ({
    opacity: (1 - pulse.value) * 0.8 * (pulse.value > 0 ? 1 : 0),
    transform: [{ scaleX: 1 + pulse.value * 0.05 }, { scaleY: 1 + pulse.value * 0.55 }],
  }));
  const stripStyle = useAnimatedStyle(() => ({
    opacity: strip.value,
    transform: [{ translateY: (1 - strip.value) * 6 }],
  }));
  const dotStyle = useAnimatedStyle(() => ({
    opacity: blink.value * (1 - red.value),
    transform: [{ scale: inDot.value }],
  }));
  const binStyle = useAnimatedStyle(() => ({
    opacity: red.value,
    transform: [{ scale: 0.5 + 0.5 * red.value }, { rotate: `${wobble.value}deg` }],
  }));
  const lidStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 * lid.value }, { rotate: `${-30 * lid.value}deg` }],
  }));
  const timeStyle = useAnimatedStyle(() => ({
    opacity: inTime.value,
    transform: [{ translateX: (1 - inTime.value) * -12 + red.value * 6 }],
  }));
  const barsStyle = useAnimatedStyle(() => ({
    opacity: inBars.value,
    transform: [{ translateX: (1 - inBars.value) * -12 }],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: inLabel.value,
    transform: [{ translateX: (1 - inLabel.value) * 36 }],
  }));
  const onWords = useAnimatedStyle(() => ({ opacity: 1 - away.value }));
  const offWords = useAnimatedStyle(() => ({
    opacity: away.value,
    transform: [{ scale: 0.92 + 0.08 * away.value }],
  }));
  const leapStyle = useAnimatedStyle(() => ({
    opacity: leap.value,
    transform: [
      { translateX: (1 - leapX.value) * 44 },
      { translateY: -leapY.value * 70 },
      { scale: 1 - 0.25 * leapX.value },
    ],
  }));
  const noteStyle = useAnimatedStyle(() => ({
    opacity: note.value,
    transform: [{ translateX: (1 - note.value) * -8 }, { translateY: -lift.value * 22 }],
  }));

  const waveBars = useMemo(() => waveOf(ms, WAVE_BARS), [ms]);
  const time = formatDuration(ms);
  const held = phase === "send";
  return (
    <Animated.View
      pointerEvents={held ? "auto" : "none"}
      style={[styles.pill, place]}
      testID="hold-pill"
    >
      <Animated.View style={[styles.rounded, wave, styles.wave, { borderColor: palette.gold }]} />
      <View style={[styles.rounded, styles.clip]}>
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.surface }, ground]}
        />
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.goldSoft }, yellow]}
        />
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.redSoft }, reddish]}
        />
        <Animated.View
          accessible={phase === "rec"}
          accessibilityLabel={`Recording a voice note, ${time}. Let go to send it; drag off it and let go to throw it away.`}
          style={[styles.strip, stripStyle]}
        >
          <View style={styles.dotPlace}>
            <Animated.View style={[styles.dot, { backgroundColor: rec }, dotStyle]} />
          </View>
          <Animated.Text
            style={[styles.time, { color: palette.ink }, timeStyle]}
            testID="hold-time"
          >
            {time}
          </Animated.Text>
          <Animated.View style={[styles.bars, barsStyle]}>
            {Array.from({ length: LEVEL_BARS }, (_, index) => (
              <LevelBar
                // biome-ignore lint/suspicious/noArrayIndexKey: the bars are a fixed row
                key={index}
                index={index}
                level={level}
                color={rec}
                off={off}
                offColor={palette.red}
              />
            ))}
          </Animated.View>
          <Animated.View style={[styles.label, labelStyle]}>
            <Animated.View style={[styles.words, onWords]}>
              <Text numberOfLines={1} style={[styles.wordsText, { color: palette.ink3 }]}>
                Drag off to cancel
              </Text>
            </Animated.View>
            <Animated.View style={[styles.words, offWords]} testID="hold-let-go">
              <Text
                numberOfLines={1}
                style={[styles.wordsText, styles.letGo, { color: palette.red }]}
              >
                Let go to cancel
              </Text>
            </Animated.View>
          </Animated.View>
        </Animated.View>
        <Animated.View style={[styles.bin, binStyle]} pointerEvents="none">
          <Animated.View style={lidStyle}>
            <Icon name="trash" size={22} color={palette.red} weight={2} />
          </Animated.View>
        </Animated.View>
        <Animated.View
          accessible={held}
          accessibilityLabel={`Voice note, ${time}, sending`}
          style={[styles.note, noteStyle]}
        >
          <View style={[styles.play, { backgroundColor: palette.surface2 }]}>
            <Icon name="play" size={14} color={palette.ink2} weight={2} />
          </View>
          <View style={styles.wavePlace}>
            {waveBars.map((height, index) => (
              <View
                // biome-ignore lint/suspicious/noArrayIndexKey: the bars are a fixed row
                key={index}
                style={[styles.waveBar, { height: 22 * height, backgroundColor: palette.ink3 }]}
              />
            ))}
          </View>
          <Text style={[styles.noteTime, { color: palette.ink3 }]}>{time}</Text>
          <Text style={[styles.sending, { color: palette.ink3 }]}>Sending…</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Don't send"
            hitSlop={8}
            disabled={!held}
            onPress={onCancel}
            testID="hold-cancel"
            style={({ pressed }) => [
              styles.cancel,
              { backgroundColor: pressed ? palette.surface3 : palette.surface2 },
            ]}
          >
            <Icon name="x" size={14} color={palette.ink2} weight={2} />
          </Pressable>
        </Animated.View>
      </View>
      <Animated.View style={[styles.rounded, styles.rim, rim]} pointerEvents="none" />
      <Animated.View
        style={[styles.leap, { backgroundColor: palette.red }, leapStyle]}
        pointerEvents="none"
      >
        <Icon name="mic" size={17} color="#ffffff" weight={2} />
      </Animated.View>
    </Animated.View>
  );
}

/** One bar of the level: it eases toward each new loudness, taller in the middle of the row. */
function LevelBar({
  index,
  level,
  color,
  offColor,
  off,
}: {
  readonly index: number;
  readonly level: number;
  readonly color: string;
  /** Its colour off the pill, where letting go throws the note away. */
  readonly offColor: string;
  readonly off: SharedValue<boolean>;
}) {
  const height = useSharedValue(0.17);
  useEffect(() => {
    const jitter = 0.6 + 0.4 * Math.random();
    height.value = withTiming(0.17 + 0.83 * level * barShape(index) * jitter, {
      duration: 90,
      easing: Easing.out(Easing.quad),
    });
  }, [height, index, level]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: height.value }],
    backgroundColor: off.value ? offColor : color,
  }));
  return <Animated.View style={[styles.bar, style]} />;
}

/** Over the whole of the pill. */
const FILL = { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 } as const;

const styles = StyleSheet.create({
  pill: { position: "absolute", right: 0, bottom: 0, height: FIELD },
  rounded: { ...FILL, borderRadius: FIELD / 2 },
  clip: { overflow: "hidden" },
  rim: { borderWidth: 1.5 },
  wave: { borderWidth: 2 },
  strip: {
    ...FILL,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: SPACE.md,
    paddingRight: SPACE.lg,
    gap: 10,
  },
  dotPlace: { width: 14, alignItems: "center" },
  dot: { width: 11, height: 11, borderRadius: 5.5 },
  time: { fontSize: TEXT.body, fontWeight: "600", fontVariant: ["tabular-nums"], width: 44 },
  bars: { flexDirection: "row", alignItems: "center", gap: 2.5, height: 26 },
  bar: { width: 3, height: 24, borderRadius: 1.5 },
  label: { flex: 1, height: 20, justifyContent: "center" },
  // The two sets of words stand in one place, and trade over the line.
  words: {
    position: "absolute",
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  wordsText: { fontSize: TEXT.sm },
  letGo: { fontWeight: "600" },
  bin: { position: "absolute", left: DOT_AT - 4, top: (FIELD - 22) / 2 },
  leap: {
    position: "absolute",
    left: DOT_AT - 8,
    top: (FIELD - 30) / 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  note: {
    ...FILL,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: (FIELD - 32) / 2,
    paddingRight: (FIELD - 28) / 2,
    gap: 10,
  },
  play: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  wavePlace: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 1,
    overflow: "hidden",
  },
  waveBar: { width: 2.5, borderRadius: 1.25 },
  noteTime: { fontSize: TEXT.sm, fontVariant: ["tabular-nums"] },
  sending: { flex: 1, textAlign: "right", fontSize: TEXT.sm },
  cancel: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
