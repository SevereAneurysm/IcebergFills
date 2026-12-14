// Colours and shapes for drawing the iceberg, layer by layer.
// Layer 0 is above the waterline (sky + the tip); every other layer is
// underwater and gets darker with depth.

const SKY_TOP = '#3a8ad3';
const SKY_WATERLINE = '#a4d6f3';

/** Water colour from the surface (0) to the abyss (1). */
const WATER_STOPS = ['#1f72b8', '#13508f', '#0b3567', '#061e3e', '#020a17'];

/** Iceberg width (% of the band) from the waterline (0) to its base (1). */
const WIDTH_STOPS: Array<[number, number]> = [
  [0, 58],
  [0.25, 82],
  [0.5, 88],
  [0.75, 76],
  [1, 56],
];

const hexToRgb = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const mixHex = (a: string, b: string, t: number): string => {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const channel = (x: number, y: number) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(ar, br)}${channel(ag, bg)}${channel(ab, bb)}`;
};

const waterAt = (t: number): string => {
  const clamped = Math.min(1, Math.max(0, t));
  const scaled = clamped * (WATER_STOPS.length - 1);
  const index = Math.min(Math.floor(scaled), WATER_STOPS.length - 2);
  const from = WATER_STOPS[index] ?? '#1f72b8';
  const to = WATER_STOPS[index + 1] ?? '#020a17';
  return mixHex(from, to, scaled - index);
};

/** How far down the water a band's top and bottom edges sit (0..1). */
const depthRange = (index: number, count: number): [number, number] => {
  const underwater = Math.max(1, count - 1);
  return [(index - 1) / underwater, index / underwater];
};

export const isAboveWater = (index: number) => index === 0;

export const bandBackground = (index: number, count: number): string => {
  if (isAboveWater(index)) {
    return `linear-gradient(to bottom, ${SKY_TOP}, ${SKY_WATERLINE})`;
  }
  const [top, bottom] = depthRange(index, count);
  return `linear-gradient(to bottom, ${waterAt(top)}, ${waterAt(bottom)})`;
};

/** Solid colour for a band, e.g. for the top of the header above the chart. */
export const SKY_HEADER = '#2f7cc6';

export const widthAt = (u: number): number => {
  for (let i = 0; i < WIDTH_STOPS.length - 1; i++) {
    const current = WIDTH_STOPS[i];
    const next = WIDTH_STOPS[i + 1];
    if (!current || !next) continue;
    const [u0, w0] = current;
    const [u1, w1] = next;
    if (u <= u1) return w0 + ((w1 - w0) * (u - u0)) / (u1 - u0);
  }
  return WIDTH_STOPS[WIDTH_STOPS.length - 1]?.[1] ?? 56;
};

/** Small, repeatable wobble so the ice edges aren't ruler-straight. */
export const wobble = (index: number, salt: number): number =>
  (((index * 37 + salt * 17) % 9) - 4) * 0.7;

export const iceWidths = (index: number, count: number) => {
  const [top, bottom] = depthRange(index, count);
  return { top: widthAt(top), bottom: widthAt(bottom), depth: top };
};

/** Ice gets fainter the deeper it goes. */
export const iceOpacity = (depth: number): number => 0.5 - depth * 0.34;
