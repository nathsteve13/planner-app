import { type GL } from './program';

export type Colour = readonly number[];
export type Point = readonly [x: number, y: number, z: number];

/** What a side of a box shows. A number from 0 to 1 is a window whose light goes on at that time. */
export const PLAIN = -1;
export const DARK_WINDOW = 2;
const DASH = -2;
const SLOT = -3;

interface Moves {
  /** When the building starts to grow, from 0 to 1. */
  readonly turn?: number;
  /** The height of the whole building. It is needed to let it grow. */
  readonly top?: number;
  /** When a new block starts to fall, from 0 to 1. */
  readonly drop?: number;
  readonly light?: number;
}

/** Name and count of the numbers for each corner. */
const PARTS = [['place', 3], ['normal', 3], ['face', 4], ['colour', 3], ['motion', 4]] as const;
type Name = (typeof PARTS)[number][0];

/** The sides of a box: which way they look, and their corners. */
const SIDES: readonly [Point, readonly Point[]][] = [
  [[1, 0, 0], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]]],
  [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]],
];

/** Collects boxes and other flat shapes for the graphics chip. */
export class Mesh {
  private readonly numbers: Record<Name, number[]> = { place: [], normal: [], face: [], colour: [], motion: [] };
  private readonly corners: number[] = [];
  private count = 0;
  private buffers?: Record<Name | 'corners', WebGLBuffer>;

  clear() {
    for (const [name] of PARTS) this.numbers[name].length = 0;
    this.corners.length = 0;
    this.count = 0;
  }

  /** Any flat shape with four corners. [across] and [up] are its size, for its edges. */
  quad(points: readonly Point[], normal: Point, colour: Colour, across: number, up: number, { turn = 0, top = 0, drop = -1, light = PLAIN }: Moves = {}) {
    // The graphics chip counts corners up to 65,535. Only a city of more than 100 full buildings gets there.
    if (this.count > 65_000) return;
    const { place, normal: normals, face, colour: colours, motion } = this.numbers;
    for (let i = 0; i < 4; i++) {
      place.push(...points[i]);
      normals.push(...normal);
      face.push(i === 1 || i === 2 ? across : 0, i > 1 ? up : 0, across, up);
      colours.push(...colour);
      motion.push(turn, top, drop, light);
    }
    this.corners.push(this.count, this.count + 1, this.count + 2, this.count, this.count + 2, this.count + 3);
    this.count += 4;
  }

  /** A box without a bottom, because nobody sees it. [hides] says which sides another box covers. */
  box([x, y, z]: Point, [w, h, d]: Point, colour: Colour, moves?: Moves, hides?: (side: Point) => boolean) {
    for (const [normal, points] of SIDES) {
      if (hides?.(normal)) continue;
      const across = normal[0] === 0 ? w : d;
      const isTop = normal[1] === 1;
      this.quad(points.map(([px, py, pz]): Point => [x + px * w, y + py * h, z + pz * d]), normal, colour, across, isTop ? d : h, isTop && moves ? { ...moves, light: PLAIN } : moves);
    }
  }

  /** A box from one point to another, such as a part of a crane. */
  beam(from: Point, to: Point, thick: number, colour: Colour) {
    const way = to.map((it, i) => it - from[i]);
    const length = Math.hypot(...way) || 1;
    const [a, b, c] = way.map((it) => it / length);
    // Two directions across the beam.
    const flat = Math.hypot(a, c);
    const side: Point = flat < 0.01 ? [1, 0, 0] : [-c / flat, 0, a / flat];
    const other: Point = [b * side[2] - c * side[1], c * side[0] - a * side[2], a * side[1] - b * side[0]];
    const at = (point: Point, s: number, o: number) => point.map((it, i) => it + ((side[i] * s + other[i] * o) * thick) / 2) as unknown as Point;
    for (const [s, o, s2, o2, normal] of [[1, -1, 1, 1, side], [-1, -1, -1, 1, side.map((it) => -it)], [-1, 1, 1, 1, other], [-1, -1, 1, -1, other.map((it) => -it)]] as const) {
      this.quad([at(from, s, o), at(to, s, o), at(to, s2, o2), at(from, s2, o2)], normal as Point, colour, length, thick);
    }
  }

  /** A thin line of dashes. The drawing makes it equally thin at every zoom. */
  dashes(from: Point, to: Point, colour: Colour) {
    const way = to.map((it, i) => it - from[i]);
    const length = Math.hypot(...way);
    this.quad([from, to, to, from], way.map((it) => it / length) as unknown as Point, colour, length, 1, { light: DASH });
  }

  /** The flat place of a building. It opens from its middle. */
  slot(x: number, z: number, w: number, d: number, colour: Colour) {
    const points: Point[] = [[x, 0, z], [x + w, 0, z], [x + w, 0, z + d], [x, 0, z + d]];
    this.quad(points, [0, 1, 0], colour, x + w / 2, z + d / 2, { light: SLOT });
  }

  /** Gives everything to the graphics chip. */
  send(gl: GL) {
    this.buffers ??= Object.fromEntries([...PARTS.map(([name]) => name), 'corners'].map((name) => [name, gl.createBuffer()])) as Record<Name | 'corners', WebGLBuffer>;
    for (const [name] of PARTS) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[name]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.numbers[name]), gl.STATIC_DRAW);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.corners);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.corners), gl.STATIC_DRAW);
  }

  /** A new drawing area has none of the old buffers. */
  forget() {
    this.buffers = undefined;
  }

  draw(gl: GL, program: WebGLProgram) {
    if (!this.buffers || this.corners.length === 0) return;
    for (const [name, size] of PARTS) {
      const place = gl.getAttribLocation(program, name);
      if (place < 0) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[name]);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.corners);
    gl.drawElements(gl.TRIANGLES, this.corners.length, gl.UNSIGNED_SHORT, 0);
  }
}
