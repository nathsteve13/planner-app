import type { ExpoWebGLRenderingContext } from 'expo-gl';

export type GL = ExpoWebGLRenderingContext;

/** What is needed to draw one frame. The sizes are in real pixels of the phone. */
export interface View3D {
  readonly yaw: number;
  readonly width: number;
  readonly height: number;
}

/** Something that can be drawn in 3D and turned around. */
export interface Model3D {
  start: (gl: GL) => void;
  draw: (gl: GL, view: View3D) => void;
}

export function makeProgram(gl: GL, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('This phone has no 3D');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Bad shader');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Bad program');
  gl.useProgram(program);
  return program;
}

/** One value for each corner, such as its place or its colour. */
export function attribute(gl: GL, program: WebGLProgram, name: string, data: Float32Array | Uint8Array, size: number) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, name);
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, size, data instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0);
}

export function clear(gl: GL, { width, height }: View3D) {
  gl.viewport(0, 0, width, height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
}

/** '#2446D0' as three numbers from 0 to 1. */
export const rgb = (colour: string): [number, number, number] => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16) / 255) as [number, number, number];
export const mix = (from: readonly number[], to: readonly number[], part: number) => from.map((it, i) => it + (to[i] - it) * part);
export const soft = (part: number) => {
  const it = Math.min(1, Math.max(0, part));
  return it * it * (3 - 2 * it);
};
