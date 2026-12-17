// What the wheel and a pinch do, in the manner of draw.io: a mouse wheel zooms and a trackpad pans, where the
// browser lets us tell them apart; elsewhere (Safari, Linux) a plain wheel scrolls. Ctrl (which a pinch sends in
// Chromium), Cmd and Space zoom everywhere; Alt and Shift scroll.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/wheel.ts at 9c1f0ad (Apache 2.0).

export const ZOOM_FACTOR = 1.2;
const PINCH_SPEED = 0.01;
/** Ctrl with a smaller step is a pinch, which zooms by its size. */
const PINCH_MAX_DELTA = 50;
const LINE_HEIGHT = 16;
const SAFARI_PINCH_STEP = 0.2;
/** A longer pause in ms starts a new gesture. */
const GESTURE_PAUSE = 250;

export type WheelLike = Pick<
  WheelEvent,
  | "deltaX"
  | "deltaY"
  | "deltaMode"
  | "timeStamp"
  | "ctrlKey"
  | "metaKey"
  | "altKey"
  | "shiftKey"
> & {
  /** Sent by Chromium only. */
  wheelDeltaX?: number;
  wheelDeltaY?: number;
};

export interface WheelEnv {
  /** The browser lets us tell a mouse from a trackpad. */
  zoomWheel: boolean;
  mac: boolean;
  firefox: boolean;
  /** The space bar is held. */
  space: boolean;
}

/** The device found at the start of a run of wheel events; `wheelCommand` updates it. */
export interface WheelGesture {
  last?: { time: number; trackpad: boolean };
}

export type WheelCommand =
  { type: "pan"; dx: number; dy: number } | { type: "zoom"; factor: number };

export function wheelEnv(userAgent: string, space: boolean): WheelEnv {
  const mac = userAgent.includes("Mac OS X");
  const firefox = userAgent.includes("Firefox/");
  const known = firefox || userAgent.includes("Chrome/");
  const zoomWheel = known && (mac || userAgent.includes("Windows"));
  return { zoomWheel, mac, firefox, space };
}

/** Chromium: a trackpad's old delta is 3 times (on a Mac) or once its pixels; a mouse sends 120 per notch. */
function isTrackpad(event: WheelLike, env: WheelEnv): boolean {
  if (event.deltaMode !== 0) return false;
  if (env.firefox) return true;
  const ratio = env.mac ? 3 : 1;
  const matches = (old: number | undefined, delta: number) =>
    Math.abs((old ?? 0) + ratio * delta) <= 1;
  return (
    matches(event.wheelDeltaX, event.deltaX) &&
    matches(event.wheelDeltaY, event.deltaY)
  );
}

function isTrackpadGesture(
  event: WheelLike,
  env: WheelEnv,
  gesture: WheelGesture,
): boolean {
  const { last } = gesture;
  const goesOn = last && event.timeStamp - last.time <= GESTURE_PAUSE;
  const trackpad = goesOn ? last.trackpad : isTrackpad(event, env);
  gesture.last = { time: event.timeStamp, trackpad };
  return trackpad;
}

const zoomStep = ({ deltaX, deltaY }: WheelLike): WheelCommand => ({
  type: "zoom",
  factor: (deltaY || deltaX) < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR,
});

/** The distance the content moves for a delta; never -0. */
const distance = ({ deltaMode }: WheelLike, delta: number) =>
  0 - delta * (deltaMode === 1 ? LINE_HEIGHT : 1);

function scroll(event: WheelLike, sideways: boolean): WheelCommand {
  const by = distance(event, event.deltaY || event.deltaX);
  return { type: "pan", dx: sideways ? by : 0, dy: sideways ? 0 : by };
}

function zoomWithCtrl(event: WheelLike): WheelCommand {
  if (Math.abs(event.deltaY) >= PINCH_MAX_DELTA) return zoomStep(event);
  return { type: "zoom", factor: Math.exp(-event.deltaY * PINCH_SPEED) };
}

export function wheelCommand(
  event: WheelLike,
  env: WheelEnv,
  gesture: WheelGesture = {},
): WheelCommand {
  if (event.ctrlKey) return zoomWithCtrl(event);
  if (event.metaKey || env.space) return zoomStep(event);
  if (event.altKey) return scroll(event, event.shiftKey);
  if (!env.zoomWheel || isTrackpadGesture(event, env, gesture)) {
    const dx = distance(event, event.deltaX);
    return { type: "pan", dx, dy: distance(event, event.deltaY) };
  }
  return event.shiftKey ? scroll(event, true) : zoomStep(event);
}

/** Safari's pinch: one step each time its scale has moved far enough from the last step. */
export function pinchStep(last: number, now: number): number | undefined {
  if (Math.abs(now - last) <= SAFARI_PINCH_STEP) return undefined;
  return now > last ? ZOOM_FACTOR : 1 / ZOOM_FACTOR;
}
