import { describe, expect, it } from "vitest";
import { barShape, canHold, endOf, isOff, levelOf, OFF_AT, SHORTEST_MS, waveOf } from "./hold";

describe("holding the field to record", () => {
  it("sends what was let go on the pill and held long enough", () => {
    expect(endOf(SHORTEST_MS, true)).toBe("send");
    expect(endOf(4000, true)).toBe("send");
  });

  it("throws the note away when let go off the pill, however long it ran", () => {
    expect(endOf(4000, false)).toBe("bin");
    expect(endOf(SHORTEST_MS, false)).toBe("bin");
  });

  it("takes a short hold for a tap, wherever the finger went", () => {
    expect(endOf(SHORTEST_MS - 1, true)).toBe("short");
    expect(endOf(0, false)).toBe("short");
  });

  it("is off the pill only past its edges by the allowance, any way", () => {
    const field = { width: 280, height: 44 };
    const reach = 52;
    // Where the finger rests, and a little drift about it, is on the pill.
    expect(isOff(140, 22, field, reach)).toBe(false);
    expect(isOff(140, -OFF_AT, field, reach)).toBe(false);
    expect(isOff(280 + OFF_AT, 22, field, reach)).toBe(false);
    // So is the + on its left, which the pill spreads over.
    expect(isOff(-reach, 22, field, reach)).toBe(false);
    // Up, down, right or left past the allowance is off it.
    expect(isOff(140, -OFF_AT - 1, field, reach)).toBe(true);
    expect(isOff(140, 44 + OFF_AT + 1, field, reach)).toBe(true);
    expect(isOff(280 + OFF_AT + 1, 22, field, reach)).toBe(true);
    expect(isOff(-reach - OFF_AT - 1, 22, field, reach)).toBe(true);
  });

  it("takes nowhere for off the pill before the field is measured", () => {
    expect(isOff(-500, -500, { width: 0, height: 0 }, 52)).toBe(false);
  });

  it("reads the meter as a level from nought to one", () => {
    expect(levelOf(undefined)).toBe(0);
    expect(levelOf(-160)).toBe(0);
    expect(levelOf(-30)).toBeCloseTo(0.5);
    expect(levelOf(0)).toBe(1);
    expect(levelOf(Number.NEGATIVE_INFINITY)).toBe(0);
  });

  it("stands the middle bars tallest", () => {
    const bars = Array.from({ length: 14 }, (_, index) => barShape(index));
    expect(bars[6]).toBeGreaterThan(bars[0] ?? 1);
    expect(bars[7]).toBeCloseTo(bars[6] ?? 0);
    for (const bar of bars) {
      expect(bar).toBeGreaterThan(0.5);
      expect(bar).toBeLessThanOrEqual(1);
    }
  });

  it("draws the same wave for the same length", () => {
    expect(waveOf(4200, 22)).toEqual(waveOf(4250, 22));
    expect(waveOf(4200, 22)).toHaveLength(22);
    for (const bar of waveOf(9000, 30)) {
      expect(bar).toBeGreaterThanOrEqual(0.25);
      expect(bar).toBeLessThanOrEqual(1);
    }
  });

  it("starts only on an empty field with nothing staged and a way to keep the file", () => {
    const empty = {
      text: "",
      staged: 0,
      files: true,
      audio: true,
      disabled: false,
      typing: false,
      busy: false,
    };
    expect(canHold(empty)).toBe(true);
    expect(canHold({ ...empty, text: "hi" })).toBe(false);
    expect(canHold({ ...empty, text: " " })).toBe(false);
    expect(canHold({ ...empty, staged: 1 })).toBe(false);
    expect(canHold({ ...empty, files: false })).toBe(false);
    expect(canHold({ ...empty, audio: false })).toBe(false);
    expect(canHold({ ...empty, disabled: true })).toBe(false);
    expect(canHold({ ...empty, typing: true })).toBe(false);
    expect(canHold({ ...empty, busy: true })).toBe(false);
  });
});
