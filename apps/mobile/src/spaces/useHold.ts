/**
 * The hold on the field that records a voice note (ADR 0304): a pan that waits `HOLD_MS` with the
 * finger still before it is anything, then follows the finger: let go on the pill and the note goes,
 * drag off it and let go there and it is thrown away. A hold the system takes from the finger (the
 * words taking the press, a call coming in) was never let go, and is thrown away too. A finger that
 * moves first (ten points, UIKit's own allowance for a long press) is not this, so a drag up out of
 * the field still raises the column of faces (`FaceColumn.tsx`), and a tap still puts the caret in:
 * the pan only ever starts after the field's own press has had its chance, and starting cancels it.
 *
 * Under Jest this file is mocked: what the field tells the pan is kept on `global.hold`, and a test
 * starts and ends a hold as the pan would.
 */

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { LayoutChangeEvent } from "react-native";
import { Gesture, type GestureType } from "react-native-gesture-handler";
import { type SharedValue, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { HOLD_MS, isOff } from "./hold";

export interface Hold {
  /** The pan, for the field's detector beside the drag up; absent where there is no hold. */
  readonly gesture: GestureType | undefined;
  /** Whether the finger is off the pill, so that letting go now throws the note away. */
  readonly off: SharedValue<boolean>;
  /** For the field the pan is on: its size, which says where off the pill begins. */
  readonly onLayout: (event: LayoutChangeEvent) => void;
  /**
   * How far the recording pill has spread over the + beside the field, from nought (the field's own
   * size) to one (over the +). The pill moves it, and the + steps aside by it.
   */
  readonly spread: SharedValue<number>;
}

export function useHold({
  enabled,
  reach,
  onDown,
  onStart,
  onOff,
  onEnd,
  onLeft,
}: {
  readonly enabled: boolean;
  /** How far the pill spreads left of the field, over the + beside it: on the pill too. */
  readonly reach: number;
  /** A finger landed where a hold may start: the recorder can get ready while it rests. */
  readonly onDown: () => void;
  /** The finger has been still long enough: recording starts. */
  readonly onStart: () => void;
  /** The finger went off the pill, or came back onto it. */
  readonly onOff: (off: boolean) => void;
  /**
   * The hold is over: `sends` when the finger let go on the pill; not when it let go off it, or
   * the system took it.
   */
  readonly onEnd: (sends: boolean) => void;
  /** The finger left, or moved, before it held long enough: nothing is recording. */
  readonly onLeft: () => void;
}): Hold {
  const off = useSharedValue(false);
  const size = useSharedValue({ width: 0, height: 0 });
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      size.value = { width, height };
    },
    [size],
  );
  const spread = useSharedValue(0);
  const active = useSharedValue(false);
  // A finger landed where a hold may start, and was told so.
  const landed = useSharedValue(false);
  // Whether a hold may start, read as a finger lands. Not the pan's own `enabled`: the field stops
  // being holdable the moment a hold starts, and a pan made afresh then would drop the finger.
  const allowed = useSharedValue(enabled);
  useEffect(() => {
    allowed.value = enabled;
  }, [allowed, enabled]);
  // The latest of what to tell, read when it is told: the pan is made once a field, so a new one
  // does not drop the finger under it.
  const told = useRef({ onDown, onStart, onOff, onEnd, onLeft });
  told.current = { onDown, onStart, onOff, onEnd, onLeft };
  const gesture = useMemo(() => {
    const started = () => told.current.onStart();
    const crossed = (now: boolean) => told.current.onOff(now);
    const ended = (sends: boolean) => told.current.onEnd(sends);
    const down = () => told.current.onDown();
    const left = () => told.current.onLeft();
    return Gesture.Pan()
      .activateAfterLongPress(HOLD_MS)
      .onTouchesDown((_event, manager) => {
        if (!allowed.value) {
          manager.fail();
          return;
        }
        landed.value = true;
        scheduleOnRN(down);
      })
      .onStart(() => {
        active.value = true;
        off.value = false;
        scheduleOnRN(started);
      })
      .onUpdate((event) => {
        const now = isOff(event.x, event.y, size.value, reach);
        if (now !== off.value) {
          off.value = now;
          scheduleOnRN(crossed, now);
        }
      })
      .onFinalize((_event, success) => {
        const told = landed.value;
        landed.value = false;
        if (!active.value) {
          if (told) scheduleOnRN(left);
          return;
        }
        active.value = false;
        scheduleOnRN(ended, success && !off.value);
      });
  }, [allowed, off, size, reach, active, landed]);
  return { gesture, off, onLayout, spread };
}
