import type { Building, Plot } from '../../core/city';
import { projectColour } from '../theme';
import { type Colour, DARK_WINDOW, Mesh, type Point } from './mesh';
import { clear, type GL, makeProgram, mix, type Model3D, rgb, soft, type View3D } from './program';

/** The city looks a little down. */
const PITCH = 0.52;
const SIN = Math.sin(PITCH);
const COS = Math.cos(PITCH);

const WHITE = rgb('#FFFFFF');
const NAVY = rgb('#0C1540');
const GOLD = rgb('#FFD24A');
const FLAG = rgb('#FF5A3C');
const WOOD = rgb('#7A5A45');

export interface Look {
  readonly dark: boolean;
  /** The mood, which changes the grass and the trees. */
  readonly mood: number;
}

/** Where the city is in its picture, in points of the screen. */
export interface Frame {
  readonly height: number;
  readonly top: number;
  readonly bottom: number;
}

/** What moves, each from 0 to 1. At 1 everything has its final state. */
export interface Times {
  /** All buildings grow. */
  grow: number;
  /** The new blocks fall. */
  drop: number;
  /** The lights go on, and then the flag goes up. */
  lights: number;
  /** A crane brings the first stone. */
  born: number;
}

const VERTEX = `
attribute vec3 place, normal, colour;
attribute vec4 face, motion;
uniform vec2 turn, middle, zoom, shift;
uniform vec4 times;
uniform float dash;
varying vec3 paint;
varying vec4 side;
varying float light;
vec2 turned(vec2 it) { return vec2(it.x * turn.x - it.y * turn.y, it.x * turn.y + it.y * turn.x); }
vec2 flat_place(vec3 it) { vec2 ground = turned(it.xz); return vec2(ground.x, it.y * ${COS} - ground.y * ${SIN}); }
void main() {
  vec3 it = place;
  light = motion.w;
  side = face;
  float gone = 0.0;
  if (motion.y > 0.0) {
    float left = 1.0 - clamp((times.x - motion.x * 0.45) / 0.55, 0.0, 1.0);
    it.y = min(it.y, motion.y * (1.0 - left * left * left));
  }
  if (motion.z >= 0.0) {
    float t = clamp((times.y - motion.z) / 0.5, 0.0, 1.0);
    float bounce = t < 0.55 ? 1.0 - (t / 0.55) * (t / 0.55) : t < 0.8 ? 0.09 * (1.0 - pow(abs((t - 0.675) / 0.125), 2.0)) : 0.0;
    it.y += bounce * 7.0;
    if (t <= 0.0) gone = 1.0;
  }
  bool is_dash = light < -1.5 && light > -2.5;
  if (is_dash) it.y *= times.w;
  if (light < -2.5) it.xz = mix(face.zw, it.xz, times.z);
  it.xz -= middle;
  vec2 at = flat_place(it);
  if (is_dash) {
    vec2 way = flat_place(normal);
    float size = length(way);
    if (size > 0.001) at += vec2(-way.y, way.x) / size * (face.y - 0.5) * dash * 0.36;
  }
  float x = normal.x * turn.x - normal.z * turn.y;
  paint = normal.y > 0.5 ? mix(colour, vec3(1.0), 0.24)
    : x < 0.0 ? mix(colour, vec3(1.0), 0.05 - 0.02 * x)
    : mix(colour, vec3(${NAVY.join()}), 0.12 + 0.2 * x);
  if (light < -1.5) paint = colour;
  gl_Position = vec4(at * zoom + shift, -(turned(it.xz).y * ${COS} + it.y * ${SIN}) / 200.0 + gone * 9.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec3 paint;
varying vec4 side;
varying float light;
uniform float pixel, dash, lights, night;
void main() {
  if (light < -2.5) { gl_FragColor = vec4(paint, 1.0); return; }
  if (light < -1.5) {
    if (fract(side.x / dash / 2.0) > 0.5) discard;
    float strength = night > 0.5 ? 0.5 : 0.42;
    gl_FragColor = vec4(paint * strength, strength);
    return;
  }
  vec2 near = min(side.xy, side.zw - side.xy);
  float line = 1.0 - smoothstep(0.018, 0.018 + pixel, min(near.x, near.y));
  vec3 it = mix(paint, vec3(${NAVY.join()}), line * 0.16);
  if (light >= 0.0 && side.w > 0.6) {
    vec2 at = side.xy / side.zw;
    vec2 inside = smoothstep(vec2(0.28, 0.25) - pixel, vec2(0.28, 0.25), at) * (1.0 - smoothstep(vec2(0.72, 0.76), vec2(0.72, 0.76) + pixel, at));
    vec3 glass = light <= lights ? vec3(1.0, 0.88, 0.54) : night > 0.5 ? mix(paint, vec3(${NAVY.join()}), 0.42) : mix(paint, vec3(1.0), 0.5);
    it = mix(it, glass, inside.x * inside.y);
  }
  gl_FragColor = vec4(it, 1.0);
}`;

// The shadow of a box is the box itself, laid flat on the ground to the right of it. Its colour holds its land.
const SHADOW_VERTEX = `
attribute vec3 place, colour;
attribute vec4 motion;
uniform vec2 turn, middle, zoom, shift;
uniform vec4 times;
varying vec2 ground;
varying vec3 land;
void main() {
  vec2 it = place.xz - middle;
  float left = 1.0 - clamp((times.x - motion.x * 0.45) / 0.55, 0.0, 1.0);
  float y = place.y * (1.0 - left * left * left);
  vec2 at = vec2(it.x * turn.x - it.y * turn.y + y * 0.55, it.x * turn.y + it.y * turn.x - y * 0.2);
  ground = vec2(at.x * turn.x + at.y * turn.y, at.y * turn.x - at.x * turn.y) + middle;
  land = colour;
  gl_Position = vec4(vec2(at.x, -at.y * ${SIN}) * zoom + shift, 0.0, 1.0);
}`;

const SHADOW_FRAGMENT = `
precision highp float;
varying vec2 ground;
varying vec3 land;
void main() {
  vec2 at = ground - land.xy;
  if (min(at.x, at.y) < 0.0 || max(at.x, at.y) > land.z) discard;
  gl_FragColor = vec4(vec3(${NAVY.join()}) * 0.2, 0.2);
}`;

/** The city of design/source/scene.js, drawn by the graphics chip. Its meshes change only when the plan changes. */
export class City implements Model3D {
  private readonly times: Times = { grow: 1, drop: 1, lights: 1, born: 1 };
  private plots: readonly Plot[] = [];
  private look: Look = { dark: false, mood: 1 };
  private frame: Frame = { height: 1, top: 0, bottom: 0 };
  /** True shows the outline of the finished building, also before the first block. */
  private outline = false;
  private isNew = true;
  private readonly ground = new Mesh();
  private readonly shadows = new Mesh();
  private readonly things = new Mesh();
  /** The crane and the flags. They change in every frame. */
  private readonly moving = new Mesh();
  private programs?: { paint: WebGLProgram; shadow: WebGLProgram };

  /** [waits] is the movement that has not started yet. */
  constructor(waits: keyof Times | null) {
    if (waits) this.times[waits] = 0;
  }

  move(name: keyof Times, part: number) {
    this.times[name] = part;
  }

  show(plots: readonly Plot[], look: Look, frame: Frame, outline: boolean) {
    this.frame = frame;
    if (plots === this.plots && look.dark === this.look.dark && look.mood === this.look.mood && outline === this.outline) return;
    this.plots = plots;
    this.look = look;
    this.outline = outline;
    this.build();
    this.isNew = true;
  }

  start(gl: GL) {
    this.programs = { paint: makeProgram(gl, VERTEX, FRAGMENT), shadow: makeProgram(gl, SHADOW_VERTEX, SHADOW_FRAGMENT) };
    for (const it of [this.ground, this.shadows, this.things, this.moving]) it.forget();
    this.isNew = true;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  draw(gl: GL, view: View3D) {
    clear(gl, view);
    if (!this.programs || this.plots.length === 0) return;
    if (this.isNew) for (const it of [this.ground, this.shadows, this.things]) it.send(gl);
    this.isNew = false;
    const { paint, shadow } = this.programs;
    const { grow, drop, born } = this.times;
    const place = this.placeOf(view);
    const start = (program: WebGLProgram) => {
      const uniform = (name: string) => gl.getUniformLocation(program, name);
      gl.useProgram(program);
      gl.uniform2f(uniform('turn'), Math.cos(view.yaw), Math.sin(view.yaw));
      gl.uniform2f(uniform('middle'), place.cx, place.cz);
      gl.uniform2f(uniform('zoom'), (2 * place.scale) / view.width, (2 * place.scale) / view.height);
      gl.uniform2f(uniform('shift'), 0, 1 - (2 * place.oy) / view.height);
      gl.uniform4f(uniform('times'), grow, drop, 1 - (1 - Math.min(1, born / 0.22)) ** 3, 1 - (1 - Math.min(1, Math.max(0, (born - 0.3) / 0.4))) ** 2);
      return uniform;
    };
    const uniform = start(paint);
    gl.uniform1f(uniform('pixel'), 1 / place.scale);
    gl.uniform1f(uniform('dash'), (4 * view.height) / this.frame.height / place.scale);
    gl.uniform1f(uniform('lights'), this.times.lights * 1.25);
    gl.uniform1f(uniform('night'), this.look.dark || this.look.mood === 0 ? 1 : 0);
    gl.disable(gl.DEPTH_TEST);
    this.ground.draw(gl, paint);
    // All shadows have the same depth, so where two of them meet, only the first one is drawn.
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    start(shadow);
    this.shadows.draw(gl, shadow);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(paint);
    this.buildMoving(place, view);
    this.moving.send(gl);
    this.moving.draw(gl, paint);
    this.things.draw(gl, paint);
  }

  /** The project whose building is at this point of the screen. */
  projectAt(x: number, y: number, view: View3D): number | null {
    const place = this.placeOf(view);
    let best: number | null = null;
    let nearest = -Infinity;
    for (const it of this.plots.flatMap((plot) => plot.buildings)) {
      const [px, bottom, depth] = this.pointOf(it.x + it.width / 2, 0, it.z + it.depth / 2, place, view);
      const top = bottom - Math.max(it.blocks / it.width / it.depth, 1) * place.scale * COS;
      const wide = ((it.width + it.depth) / 2) * place.scale * 0.7;
      const isHere = Math.abs(x - px) < wide + 8 && y > top - 8 && y < bottom + wide / 2 + 8;
      if (isHere && depth > nearest) {
        nearest = depth;
        best = it.projectId;
      }
    }
    return best;
  }

  private pointOf(x: number, y: number, z: number, { cx, cz, scale, oy }: Place, { yaw, width }: View3D) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const depth = (x - cx) * sin + (z - cz) * cos;
    return [width / 2 + ((x - cx) * cos - (z - cz) * sin) * scale, oy + depth * scale * SIN - y * scale * COS, depth] as const;
  }

  /** Makes everything fit in the frame at every angle. */
  private placeOf({ width, height }: View3D): Place {
    const { plots, frame, outline } = this;
    const ratio = height / frame.height;
    const x0 = Math.min(...plots.map((it) => it.x));
    const x1 = Math.max(...plots.map((it) => it.x + it.size));
    const z0 = Math.min(...plots.map((it) => it.z));
    const z1 = Math.max(...plots.map((it) => it.z + it.size));
    const high = Math.max(4, ...plots.flatMap((plot) => plot.buildings.map((it) => (it.blocks > 0 || outline ? it.height : 3))));
    const radius = (Math.max(x1 - x0, z1 - z0) / 2) * 1.3;
    const space = height - (frame.top + frame.bottom) * ratio;
    const scale = Math.min((width * 0.97) / 2 / radius, space / (2 * radius * SIN + high * COS * 0.9));
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, scale, oy: frame.top * ratio + space - radius * scale * SIN - 2 * ratio, top: frame.top * ratio };
  }

  private build() {
    const { ground, shadows, things, look, plots } = this;
    for (const it of [ground, shadows, things]) it.clear();
    const { dark, mood } = look;
    const grass = rgb(dark ? '#2B4A4C' : mood === 0 ? '#7D9C8A' : '#9FCF8B');
    const street = rgb(dark ? '#3C4668' : '#E9EDF5');
    const slot = rgb(dark ? '#4A5578' : '#D5DBE8');
    const leaves = rgb(dark ? '#2F7A62' : mood === 2 ? '#D98A2B' : '#3F9A62');
    for (const plot of plots) {
      const { x, z, size, grid } = plot;
      ground.box([x, -0.7, z], [size, 0.7, size], grass);
      for (let i = 1; i < grid; i++) {
        const at = (size / grid) * i - 0.55;
        ground.slot(x + at, z, 1.1, size, street);
        ground.slot(x, z + at, size, 1.1, street);
      }
      for (const it of plot.buildings) {
        ground.slot(it.x - 0.4, it.z - 0.4, it.width + 0.8, it.depth + 0.8, slot);
        const high = Math.ceil(it.blocks / (it.width * it.depth));
        if (high > 0) shadows.box([it.x, 0, it.z], [it.width, high, it.depth], [x, z, size], { turn: it.turn });
        this.buildBlocks(it);
      }
      for (const [tx, tz, tall] of plot.trees) {
        things.box([tx - 0.12, 0, tz - 0.12], [0.24, 0.5, 0.24], WOOD);
        things.box([tx - 0.45, 0.5, tz - 0.45], [0.9, 0.9 * tall, 0.9], leaves);
      }
    }
  }

  private buildBlocks({ x, z, width, depth, height, blocks, added, lights, turn, colour }: Building) {
    const { things, look, outline } = this;
    const floor = width * depth;
    const whole = Math.floor(blocks + 1e-6);
    const rest = blocks - whole;
    const old = Math.max(0, blocks - added);
    const firstNew = added > 0 ? Math.floor(old + 1e-6) : Infinity;
    const newCount = Math.max(1, Math.ceil(blocks) - firstNew);
    const levels = Math.ceil(blocks / floor);
    const base = rgb(projectColour(colour));
    const covers = (i: number, k: number, j: number) => {
      const id = k * floor + j * width + i;
      return i >= 0 && j >= 0 && i < width && j < depth && id < whole && id < firstNew;
    };
    for (let id = 0; id < Math.ceil(blocks); id++) {
      const isPart = id === whole;
      if (isPart && rest < 0.02) continue;
      const k = Math.floor(id / floor);
      const j = Math.floor((id % floor) / width);
      const i = (id % floor) % width;
      const isNew = id >= firstNew;
      const paint = isNew ? GOLD : mix(base, (id * 7 + i * 3) % 5 === 0 ? WHITE : NAVY, ((id * 13) % 7) * 0.018);
      const moves = {
        turn,
        top: isNew ? 0 : levels,
        drop: isNew ? ((id - firstNew) / newCount) * 0.5 : -1,
        light: lights ? (k + 0.5) / levels : DARK_WINDOW,
      };
      // A side that another block covers is never drawn.
      const hides = isNew ? undefined : ([dx, dy, dz]: Point) => (dy > 0 || !isPart) && covers(i + dx, k + dy, j + dz);
      things.box([x + i, k, z + j], [1, isPart ? Math.max(rest, 0.12) : 1, 1], paint, moves, hides);
    }
    if (whole >= floor * height || (blocks === 0 && !outline)) return;
    const line: Colour = look.dark || look.mood === 0 ? WHITE : rgb('#10203F');
    const ends = [[x, z], [x + width, z], [x + width, z + depth], [x, z + depth]];
    ends.forEach(([ax, az], at) => {
      const [bx, bz] = ends[(at + 1) % 4];
      things.dashes([ax, 0, az], [ax, height, az], line);
      things.dashes([ax, height, az], [bx, height, bz], line);
    });
  }

  /** The flag of a confirmed project always looks at the user. The crane works only once. */
  private buildMoving(place: Place, { yaw }: View3D) {
    const { moving, times, look } = this;
    moving.clear();
    const isNight = look.dark || look.mood === 0;
    const pole = isNight ? WHITE : rgb('#16213D');
    const up = soft((times.lights - 0.78) / 0.22);
    const right = [Math.cos(yaw), -Math.sin(yaw)];
    for (const it of this.plots.flatMap((plot) => plot.buildings)) {
      if (it.lights && times.grow >= 1 && up > 0) {
        const foot: Point = [it.x + it.width / 2, it.blocks / it.width / it.depth, it.z + it.depth / 2];
        const top = foot[1] + 2.4 * up;
        const end: Point = [foot[0] + right[0] * 1.5, top - 0.5, foot[2] + right[1] * 1.5];
        moving.beam(foot, [foot[0], top, foot[2]], 0.12, pole);
        moving.quad([[foot[0], top, foot[2]], end, end, [foot[0], top - 1, foot[2]]], [0, 0, 0], FLAG, 9, 9);
      }
      if (times.born < 1) this.buildCrane(it, place, isNight ? GOLD : rgb('#D98A00'), isNight ? WHITE : rgb('#55607D'));
    }
  }

  /** A crane rises, brings the first stone and leaves. */
  private buildCrane(it: Building, { scale, oy, top, cx, cz }: Place, paint: Colour, rope: Colour) {
    const { moving } = this;
    const t = this.times.born;
    const size = soft(t / 0.24) * (1 - soft((t - 0.86) / 0.14));
    if (size <= 0.01) return;
    const x = it.x + it.width + 1;
    const z = it.z - 0.6;
    // It never goes above the picture.
    const space = (oy - Math.hypot(x - cx, z - cz) * scale * SIN - top * 0.86) / (scale * COS) - 0.8;
    const high = Math.min(it.height + 2.5, space) * size;
    const [mx, mz] = [it.x + it.width / 2, it.z + it.depth / 2];
    const length = Math.hypot(mx - x, mz - z);
    const angle = Math.atan2(mz - z, mx - x) + (1 - soft((t - 0.22) / 0.3)) * 2.2;
    const tip: Point = [x + Math.cos(angle) * length, high, z + Math.sin(angle) * length];
    const tail: Point = [x - Math.cos(angle) * 1.5, high, z - Math.sin(angle) * 1.5];
    const head: Point = [x, high + 0.8 * size, z];
    const y = Math.max(0, (high - 1.6) * (1 - soft((t - 0.52) / 0.26)));
    const isHanging = t < 0.8;
    const left = 1 - soft((t - 0.8) / 0.16);
    if (t > 0.1 && left > 0.02) {
      const [sx, sz] = isHanging ? [tip[0], tip[2]] : [mx, mz];
      moving.box([sx - 0.5, y, sz - 0.5], [1, isHanging ? Math.min(1, size * 1.2) : left, 1], GOLD);
      if (isHanging) moving.beam([tip[0], y + 1, tip[2]], tip, 0.06, rope);
    }
    moving.beam([x, 0, z], head, 0.26, paint);
    moving.beam(tail, tip, 0.2, paint);
    moving.beam(head, tip, 0.07, paint);
    moving.beam(head, tail, 0.07, paint);
  }
}

interface Place {
  readonly cx: number;
  readonly cz: number;
  /** Real pixels for one block. */
  readonly scale: number;
  /** Where the middle of the ground is, from the top. */
  readonly oy: number;
  readonly top: number;
}
