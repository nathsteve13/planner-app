import { MUSCLES } from '../../core/exercises';
import { attribute, clear, type GL, makeProgram, type Model3D, type View3D } from './program';

/** Group 0 is the rest of the body, and 1 to 13 are the muscles. */
export const GROUPS = MUSCLES.length + 1;

export interface Mesh {
  readonly place: Float32Array;
  /** Which way the surface looks at each corner. */
  readonly normal: Float32Array;
  readonly group: Uint8Array;
  /** Three corners for each triangle. */
  readonly corners: Uint16Array;
}

let mesh: Mesh | undefined;
/** Reads the body once, only when it is needed for the first time. */
export function bodyMesh(): Mesh {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- An import at the top would read it when the app starts.
  mesh ??= readMesh((require('./body-data') as typeof import('./body-data')).BODY);
  return mesh;
}

/** The file has "B3D1", two counts, then x, y and z as differences, the groups, and the triangles as differences. */
function readMesh(text: string): Mesh {
  const letters = atob(text);
  const bytes = new Uint8Array(letters.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = letters.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const count = view.getUint32(4, true);
  const triangles = view.getUint32(8, true);
  let at = 12;
  const place = new Float32Array(count * 3);
  for (let axis = 0; axis < 3; axis++) {
    let value = 0;
    for (let i = 0; i < count; i++, at += 2) {
      value = (value + view.getUint16(at, true)) & 65535;
      place[i * 3 + axis] = value / 65535 - (axis === 1 ? 0 : 0.5);
    }
  }
  const group = bytes.slice(at, at + count);
  at += count;
  const corners = new Uint16Array(triangles * 3);
  let corner = 0;
  for (let i = 0; i < corners.length; i++, at += 2) {
    corner = (corner + view.getUint16(at, true)) & 65535;
    corners[i] = corner;
  }
  return { place, normal: normals(place, corners), group, corners };
}

function normals(place: Float32Array, corners: Uint16Array): Float32Array {
  const normal = new Float32Array(place.length);
  for (let i = 0; i < corners.length; i += 3) {
    const a = corners[i] * 3;
    const b = corners[i + 1] * 3;
    const c = corners[i + 2] * 3;
    const ux = place[b] - place[a], uy = place[b + 1] - place[a + 1], uz = place[b + 2] - place[a + 2];
    const vx = place[c] - place[a], vy = place[c + 1] - place[a + 1], vz = place[c + 2] - place[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const it of [a, b, c]) {
      normal[it] += x;
      normal[it + 1] += y;
      normal[it + 2] += z;
    }
  }
  for (let i = 0; i < normal.length; i += 3) {
    const length = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    normal[i] /= length;
    normal[i + 1] /= length;
    normal[i + 2] /= length;
  }
  return normal;
}

const ZOOM = 1.93;
/** Things that are nearer look a little bigger. */
const DEPTH = 0.32;
const MIDDLE = 0.5;

const VERTEX = `
attribute vec3 place, normal;
attribute float group;
uniform vec2 zoom, turn;
uniform vec3 colours[${GROUPS}];
uniform float swell[${GROUPS}];
varying vec3 look, colour;
vec3 turned(vec3 it) { return vec3(it.x * turn.x + it.z * turn.y, it.y, it.z * turn.x - it.x * turn.y); }
void main() {
  int number = int(group + 0.5);
  vec3 it = turned(place + normal * swell[number] - vec3(0.0, ${MIDDLE}, 0.0));
  look = turned(normal);
  colour = colours[number];
  gl_Position = vec4(it.xy * zoom, -it.z * 0.5, 1.0 - it.z * ${DEPTH});
}`;

const FRAGMENT = `
precision mediump float;
varying vec3 look, colour;
uniform vec3 shade, rim;
void main() {
  vec3 n = normalize(look);
  float main_light = max(dot(n, normalize(vec3(-0.45, 0.55, 0.75))), 0.0);
  float side_light = max(dot(n, normalize(vec3(0.8, 0.1, 0.35))), 0.0);
  float shine = pow(max(dot(n, normalize(vec3(-0.3, 0.4, 1.0))), 0.0), 22.0);
  float edge = pow(1.0 - max(n.z, 0.0), 3.0);
  vec3 it = mix(colour * shade, colour, clamp(0.12 + 0.86 * main_light + 0.26 * side_light, 0.0, 1.0));
  gl_FragColor = vec4(it + shine * 0.13 + rim * edge * 0.3, 1.0);
}`;

/** A real 3D body. The colours and the size of each muscle can change in every frame. */
export class Body implements Model3D {
  readonly colours = new Float32Array(GROUPS * 3);
  readonly swell = new Float32Array(GROUPS);
  private shade: readonly number[] = [1, 1, 1];
  private rim: readonly number[] = [1, 1, 1];
  private program?: WebGLProgram;
  private readonly places = new Map<string, WebGLUniformLocation | null>();

  paint(group: number, colour: readonly number[]) {
    this.colours.set(colour, group * 3);
  }

  light(shade: readonly number[], rim: readonly number[]) {
    this.shade = shade;
    this.rim = rim;
  }

  start(gl: GL) {
    const { place, normal, group, corners } = bodyMesh();
    const program = makeProgram(gl, VERTEX, FRAGMENT);
    this.program = program;
    this.places.clear();
    attribute(gl, program, 'place', place, 3);
    attribute(gl, program, 'normal', normal, 3);
    attribute(gl, program, 'group', group, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
  }

  draw(gl: GL, view: View3D) {
    if (!this.program) return;
    clear(gl, view);
    gl.uniform2f(this.uniform(gl, 'zoom'), (ZOOM * view.height) / view.width, ZOOM);
    gl.uniform2f(this.uniform(gl, 'turn'), Math.cos(view.yaw), Math.sin(view.yaw));
    gl.uniform3fv(this.uniform(gl, 'colours'), this.colours);
    gl.uniform1fv(this.uniform(gl, 'swell'), this.swell);
    gl.uniform3fv(this.uniform(gl, 'shade'), this.shade as number[]);
    gl.uniform3fv(this.uniform(gl, 'rim'), this.rim as number[]);
    gl.drawElements(gl.TRIANGLES, bodyMesh().corners.length, gl.UNSIGNED_SHORT, 0);
  }

  private uniform(gl: GL, name: string) {
    let place = this.places.get(name);
    if (place === undefined) {
      place = gl.getUniformLocation(this.program!, name);
      this.places.set(name, place);
    }
    return place;
  }
}

/** A finger is wide, so the places around the tap count too. */
const AROUND = [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]] as const;

/** The group under a tap, or 0. This is calculated without the graphics chip, with the same turn and zoom as above. */
export function groupAt(x: number, y: number, { yaw, width, height }: View3D): number {
  const { place, group, corners } = bodyMesh();
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const count = group.length;
  const sx = new Float32Array(count);
  const sy = new Float32Array(count);
  const near = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const px = place[i * 3];
    const pz = place[i * 3 + 2];
    const z = pz * cos - px * sin;
    const w = 1 - z * DEPTH;
    sx[i] = width / 2 + ((px * cos + pz * sin) * ZOOM * height) / 2 / w;
    sy[i] = height / 2 - ((place[i * 3 + 1] - MIDDLE) * ZOOM * height) / 2 / w;
    near[i] = z;
  }
  for (const [dx, dy] of AROUND) {
    const tx = x + dx;
    const ty = y + dy;
    let best = -Infinity;
    let found = 0;
    for (let i = 0; i < corners.length; i += 3) {
      const a = corners[i], b = corners[i + 1], c = corners[i + 2];
      const area = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (sy[b] - sy[a]);
      if (area === 0) continue;
      const u = ((sx[b] - tx) * (sy[c] - ty) - (sx[c] - tx) * (sy[b] - ty)) / area;
      const v = ((sx[c] - tx) * (sy[a] - ty) - (sx[a] - tx) * (sy[c] - ty)) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const z = near[a] * u + near[b] * v + near[c] * (1 - u - v);
      if (z <= best) continue;
      best = z;
      found = group[a];
    }
    if (found > 0) return found;
  }
  return 0;
}
