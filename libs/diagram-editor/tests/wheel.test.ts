import { describe, expect, it } from "vitest";
import {
  pinchStep,
  wheelCommand,
  type WheelEnv,
  type WheelLike,
} from "../src/view/wheel.ts";

const CHROME: WheelEnv = {
  zoomWheel: true,
  mac: true,
  firefox: false,
  space: false,
};
const SAFARI: WheelEnv = { ...CHROME, zoomWheel: false };

const wheel = (more: Partial<WheelLike>): WheelLike => ({
  deltaX: 0,
  deltaY: 0,
  deltaMode: 0,
  wheelDeltaX: 0,
  wheelDeltaY: 0,
  timeStamp: 0,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...more,
});
const NOTCH = wheel({ deltaY: 100, wheelDeltaY: -120 });
const TRACKPAD = wheel({
  deltaX: 4,
  deltaY: 10,
  wheelDeltaX: -12,
  wheelDeltaY: -30,
});

describe("the wheel", () => {
  it.each<[string, WheelLike, WheelEnv, object]>([
    ["a mouse wheel zooms", NOTCH, CHROME, { type: "zoom", factor: 1 / 1.2 }],
    ["a trackpad pans", TRACKPAD, CHROME, { type: "pan", dx: -4, dy: -10 }],
    ["it scrolls in Safari", NOTCH, SAFARI, { type: "pan", dx: 0, dy: -100 }],
    [
      "Cmd zooms in Safari",
      { ...NOTCH, metaKey: true, deltaY: -100 },
      SAFARI,
      { type: "zoom", factor: 1.2 },
    ],
    [
      "a pinch zooms by its size",
      wheel({ ctrlKey: true, deltaY: -10 }),
      CHROME,
      { type: "zoom", factor: Math.exp(0.1) },
    ],
    [
      "Space zooms",
      TRACKPAD,
      { ...CHROME, space: true },
      { type: "zoom", factor: 1 / 1.2 },
    ],
    [
      "Alt scrolls",
      { ...NOTCH, altKey: true },
      CHROME,
      { type: "pan", dx: 0, dy: -100 },
    ],
    [
      "Shift scrolls sideways",
      { ...NOTCH, shiftKey: true },
      CHROME,
      { type: "pan", dx: -100, dy: 0 },
    ],
    [
      "Firefox reports a mouse in lines",
      wheel({ deltaY: 3, deltaMode: 1 }),
      { ...CHROME, firefox: true },
      { type: "zoom", factor: 1 / 1.2 },
    ],
  ])("%s", (_, event, env, command) => {
    expect(wheelCommand(event, env)).toEqual(command);
  });

  it("keeps the device of the first event until a pause", () => {
    const gesture = {};
    wheelCommand(TRACKPAD, CHROME, gesture);
    const next = (timeStamp: number) =>
      wheelCommand({ ...NOTCH, timeStamp }, CHROME, gesture).type;
    expect(next(200)).toBe("pan");
    expect(next(1000)).toBe("zoom");
  });

  it("zooms one step for each part of a Safari pinch", () => {
    expect(pinchStep(1, 1.1)).toBeUndefined();
    expect(pinchStep(1, 1.3)).toBeCloseTo(1.2);
    expect(pinchStep(1, 0.7)).toBeCloseTo(1 / 1.2);
  });
});
