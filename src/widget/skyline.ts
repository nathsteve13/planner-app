import { FULL, type Percent } from '../core/percent';

// New York, drawn from simple shapes. The buildings are the background of the widget, and the wallpaper
// stays clear above the roofs. All drawings are our own.

const FRONT = '#0C1430';
const FAR = '#223269';
const TOWER = '#C8102E';
const TOWER_SIDE = '#970A21';
const WINDOW = '#5E0615';
const FRONT_WINDOW = '#2B3968';
const LIT = '#FFD873';
/** How much of the wallpaper the buildings hide. With less, white text is hard to read on a light wallpaper. */
const SOLID = 0.92;
const ROUND = 22;

export interface Skyline {
  readonly tall: boolean;
  /** Where the text starts, below the roofs. */
  readonly top: number;
  /** The space beside the tower, or below the text, that the text must leave free. */
  readonly right: number;
  readonly bottom: number;
}

export const HEADER = 26;
/** Three tasks fit in the smallest usual size. */
const THREE_TASKS = HEADER + 3 * 38 + 6;

export function skylineOf(width: number, height: number): Skyline {
  const tall = height > width;
  const bottom = tall ? 30 : 6;
  const sky = height - THREE_TASKS - bottom;
  const top = Math.round(Math.min(Math.max(sky, 24), tall ? height * 0.42 : 62));
  return { tall, top, right: tall ? 12 : towerWidth(width) + 12, bottom };
}

export const towerTop = (top: number) => Math.max(4, top - 44);
export const towerWidth = (width: number) => Math.round(Math.min(88, width * 0.25));

/** Draws the skyline as SVG. [done] is the part of the lights that is on. */
export function drawSkyline(width: number, height: number, done: Percent): string {
  const line = skylineOf(width, height);
  const city = line.tall ? tallCity(width, height, line.top, done) : wideCity(width, height, line.top, done);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<defs><clipPath id="round"><rect y="-${ROUND}" width="${width}" height="${height + ROUND}" rx="${ROUND}"/></clipPath></defs>` +
    `<g clip-path="url(#round)">${city}</g></svg>`
  );
}

function wideCity(width: number, height: number, top: number, done: Percent) {
  const right = width - towerWidth(width);
  const k = (top + 4) / 126;
  return (
    farCity(top, [[right * 0.05 + 10, chrysler, k], [right * 0.38, empire, k], [right * 0.7, trade, k * 0.94]]) +
    `<g opacity="${SOLID}">` +
    roofs(height, top, [[0, right * 0.27, 0], [right * 0.27, right * 0.24, -9], [right * 0.51, right * 0.28, 2], [right * 0.79, right * 0.21, -5]]) +
    tank(right * 0.2, top, FRONT) +
    tank(right * 0.85, top - 5, FRONT) +
    tower(right, width - right, height, towerTop(top), done) +
    '</g>' +
    // In a low widget, they would cross the text.
    (top < 40
      ? ''
      : thread(right * 0.38, top - 126 * k + 26, right, towerTop(top) + 34) + web(right, towerTop(top) + 34, Math.min(30, top * 0.55)))
  );
}

function tallCity(width: number, height: number, top: number, done: Percent) {
  const k = Math.min(1.1, (top - 4) / 132);
  const count = 10;
  const step = (width - 28 + 5) / count;
  let lights = '';
  for (let i = 0; i < count; i++) lights += rect(14 + i * step, height - 23, step - 5, 12, isLit(i, count, done) ? LIT : FRONT_WINDOW, 1.5);
  return (
    farCity(top, [[width * 0.13, chrysler, k * 0.74], [width * 0.5, empire, k], [width * 0.86, trade, k * 0.85]]) +
    `<g opacity="${SOLID}">` +
    roofs(height, top, [[0, width * 0.32, 0], [width * 0.32, width * 0.28, -14], [width * 0.6, width * 0.4, 3]]) +
    tank(width * 0.2, top, FRONT) +
    tank(width * 0.8, top + 3, FRONT) +
    lights +
    '</g>' +
    thread(width * 0.2, top - 26, width * 0.86, top - 40)
  );
}

type Building = (x: number, k: number, y: number) => string;

const farCity = (ground: number, buildings: [number, Building, number][]) =>
  `<g opacity="${SOLID}">${buildings.map(([x, building, k]) => building(x, k, ground + 4)).join('')}</g>`;

/** Flat roofs. Each one is [left, width, how much lower than the others]. */
const roofs = (height: number, top: number, all: [number, number, number][]) =>
  all.map(([x, width, lower]) => rect(x, top + lower, width + 0.6, height, FRONT)).join('');

/** The red tower. Its windows light up from the ground. */
function tower(x: number, width: number, height: number, top: number, done: Percent) {
  const columns = 4;
  const wall = width - 8;
  const step = (wall - 12) / columns;
  const rows = Math.max(1, Math.min(6, Math.floor((height - top - 34 - 40) / 17)));
  let all =
    rect(x + width / 2 - 1.5, top - 24, 3, 34, TOWER) +
    rect(x + 10, top + 8, width - 20, 28, TOWER) +
    rect(x, top + 34, width, height, TOWER) +
    rect(x, top + 34, 8, height, TOWER_SIDE);
  for (let i = 0; i < columns * rows; i++) {
    const left = x + 8 + 8 + (i % columns) * step;
    const y = height - 22 - Math.floor(i / columns) * 17;
    all += rect(left, y, step - 5, 11, isLit(i, columns * rows, done) ? LIT : WINDOW, 1.5);
  }
  return all;
}

/** One finished task lights at least one window, and all windows are lit only when everything is done. */
function isLit(index: number, count: number, done: Percent) {
  const lit = done >= FULL ? count : Math.min(count - 1, Math.ceil((done / FULL) * count));
  return index < lit;
}

const at = (n: number) => +n.toFixed(1);

const rect = (x: number, y: number, width: number, height: number, fill: string, round = 0) =>
  `<rect x="${at(x)}" y="${at(y)}" width="${at(width)}" height="${at(height)}" fill="${fill}"${round ? ` rx="${round}"` : ''}/>`;

const shape = (x: number, y: number, k: number, fill: string, d: string) =>
  `<path transform="translate(${at(x)} ${at(y)}) scale(${k.toFixed(3)})" fill="${fill}" d="${d}"/>`;

const empire: Building = (x, k, y) =>
  shape(x, y, k, FAR, 'M-17 0V-62H-13V-84H-9V-96H-5V-104H-2L-1 -126H1L2 -104H5V-96H9V-84H13V-62H17V0Z');
const chrysler: Building = (x, k, y) =>
  shape(x, y, k, FAR, 'M-13 0V-70H-11V-80C-11 -92 -5 -96 -1 -118H1C5 -96 11 -92 11 -80V-70H13V0Z');
const trade: Building = (x, k, y) => shape(x, y, k, FAR, 'M-14 0L-9 -108H-1V-132H1V-108H9L14 0Z');
const tank = (x: number, y: number, fill: string) =>
  shape(x, y + 0.5, 1, fill, 'M-8 -9V-21L0 -28L8 -21V-9H6V0H4V-9H-4V0H-6V-9Z');

/** A thread between two buildings. */
const thread = (x1: number, y1: number, x2: number, y2: number) =>
  `<path d="M${at(x1)} ${at(y1)}Q${at((x1 + x2) / 2)} ${at(Math.max(y1, y2) + 16)} ${at(x2)} ${at(y2)}" fill="none" stroke="#FFFFFF" stroke-width="1.3"/>`;

/** A web in the corner between the tower and the roofs: spokes, and threads that hang between them. */
function web(x: number, y: number, size: number) {
  const [from, to, spokes, rings] = [Math.PI * 0.98, Math.PI * 1.42, 4, 3];
  const point = (i: number, far: number) => {
    const angle = from + ((to - from) * i) / spokes;
    return `${at(x + Math.cos(angle) * far)} ${at(y + Math.sin(angle) * far)}`;
  };
  let d = '';
  for (let i = 0; i <= spokes; i++) d += `M${at(x)} ${at(y)}L${point(i, i % 2 ? size : size * 1.12)}`;
  for (let ring = 1; ring <= rings; ring++) {
    const far = size * (ring / rings) ** 1.25;
    for (let i = 0; i < spokes; i++) d += `M${point(i, far)}Q${point(i + 0.5, far * 0.86)} ${point(i + 1, far)}`;
  }
  return `<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="1.1" stroke-linecap="round"/>`;
}
