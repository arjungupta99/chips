/**
 * The part of a voice note's spectrum that moves (ADR 0305): a box as wide as what has played,
 * over the dim bars, holding the same bars bright. It eases on between the player's reads, a tenth
 * of a second apart, and goes back to the start at once.
 *
 * Under Jest this file is mocked to a plain box that says how far it reaches.
 */

import type { ReactNode } from "react";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export function PlayedReach({
  played,
  width,
  children,
}: {
  /** How much has played, from nought to one. */
  readonly played: number;
  /** The spectrum's width, which the box is a share of. */
  readonly width: number;
  readonly children: ReactNode;
}) {
  const shown = useSharedValue(played);
  useEffect(() => {
    shown.value =
      played < shown.value ? played : withTiming(played, { duration: 110, easing: Easing.linear });
  }, [played, shown]);
  const reach = useAnimatedStyle(() => ({ width: width * shown.value }));
  return <Animated.View style={[styles.reach, reach]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  reach: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    overflow: "hidden",
    justifyContent: "center",
  },
});
