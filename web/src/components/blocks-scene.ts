import { FULL, matrixOf, meshOf, type Block, type Eye } from "@/lib/blocks";

const SHARED = `#version 300 es
precision highp float;
uniform mat4 view; uniform float tall[80];`;
const BLOCK_V = `${SHARED}
in vec3 at; in vec3 normal; in float id;
out vec3 p; out vec3 n; out float high; flat out int who;
void main() { who = int(id + 0.5); high = tall[who]; p = vec3(at.x, at.z * high, at.y); n = normal; gl_Position = view * vec4(p, 1.0); }`;
const BLOCK_F = `#version 300 es
precision highp float;
in vec3 p; in vec3 n; in float high; flat in int who;
uniform vec3 eye; uniform float time; uniform int chosen; uniform float faded;
out vec4 color;
vec3 water(float cm) {
  vec3 a = vec3(0.043, 0.122, 0.40), b = vec3(0.07, 0.227, 0.682), c = vec3(0.184, 0.4, 0.933), d = vec3(0.612, 0.737, 1.0);
  return cm < -20.0 ? mix(a, b, clamp((cm + 45.0) / 25.0, 0.0, 1.0)) : cm < 0.0 ? mix(b, c, (cm + 20.0) / 20.0) : mix(c, d, clamp(cm / 15.0, 0.0, 1.0));
}
void main() {
  float cm = (high - ${FULL.toFixed(3)}) / 0.0098;
  vec3 base = mix(water(cm), vec3(0.49, 0.52, 0.6), faded), look = normalize(eye - p), up = normalize(n), sun = normalize(vec3(-0.45, 0.8, 0.5));
  vec3 lit;
  if (up.y > 0.5) {
    vec2 q = p.xz * 60.0;
    vec3 face = normalize(vec3(sin(q.x * 0.9 + q.y * 0.4 + time * 1.3) + sin(q.x * -0.5 + q.y * 1.3 - time), 24.0, sin(q.y * 1.1 - q.x * 0.3 + time * 1.1) + sin(q.x * 1.5 + time * 0.8)));
    float rim = pow(1.0 - max(dot(look, face), 0.0), 3.0);
    lit = base * 1.18 + vec3(0.32, 0.42, 0.5) * rim + vec3(1.0) * pow(max(dot(reflect(-look, face), sun), 0.0), 70.0) * 0.7;
  } else {
    float side = max(dot(up, sun), 0.0), deep = clamp(p.y / max(high, 0.05), 0.0, 1.0);
    lit = base * (0.42 + 0.55 * side) * (0.55 + 0.45 * deep) + vec3(0.5, 0.68, 1.0) * smoothstep(0.02, 0.0, high - p.y) * 0.45;
  }
  if (who == chosen) lit = mix(lit, vec3(1.0, 0.76, 0.22) * (0.45 + dot(lit, vec3(0.5))), 0.85);
  else if (chosen >= 0) lit *= 0.82;
  color = vec4(lit, 1.0);
}`;
const LINE_V = `${SHARED}
in vec3 at; uniform float level; uniform int chosen; out float strong; out float over;
void main() { int who = int(at.z + 0.5); strong = who == chosen ? 1.0 : 0.0; over = tall[who] > level ? 0.0 : 1.0; gl_Position = view * vec4(at.x, level, at.y, 1.0); }`;
const LINE_F = `#version 300 es
precision highp float;
in float strong; in float over; out vec4 color;
void main() { float a = mix(0.42, 1.0, strong) * mix(0.35, 1.0, over); color = vec4(vec3(1.0, 0.86, 0.62) * a, a); }`;
const FLOOR_V = `${SHARED}
in vec2 at; out vec2 q; void main() { q = at; gl_Position = view * vec4(at.x, -0.002, at.y, 1.0); }`;
const FLOOR_F = `#version 300 es
precision highp float;
in vec2 q; out vec4 color; void main() { float a = smoothstep(1.75, 0.5, length(q * vec2(1.0, 0.9))) * 0.5; color = vec4(vec3(0.06, 0.025, 0.015) * a, a); }`;

type Program = { it: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };

export class BlocksScene {
  private gl: WebGL2RenderingContext;
  private blocks: Program; private lines: Program; private floor: Program;
  private shapes: [WebGLVertexArrayObject, WebGLVertexArrayObject, WebGLVertexArrayObject];
  private counts: [number, number];

  constructor(private canvas: HTMLCanvasElement, blocks: Block[]) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (!gl) throw new Error("no webgl");
    this.gl = gl;
    this.blocks = this.program(BLOCK_V, BLOCK_F);
    this.lines = this.program(LINE_V, LINE_F);
    this.floor = this.program(FLOOR_V, FLOOR_F);
    const mesh = meshOf(blocks);
    this.counts = [mesh.index.length, mesh.lines.length / 3];
    this.shapes = [
      this.shape(this.blocks, mesh.data, 28, [["at", 3, 0], ["normal", 3, 12], ["id", 1, 24]], mesh.index),
      this.shape(this.lines, mesh.lines, 12, [["at", 3, 0]]),
      this.shape(this.floor, new Float32Array([-2, -2, 2, -2, -2, 2, 2, 2]), 8, [["at", 2, 0]]),
    ];
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  private program(vertex: string, fragment: string): Program {
    const { gl } = this, it = gl.createProgram()!;
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(kind)!; gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(it, s);
    }
    gl.linkProgram(it);
    return { it, at: (name) => gl.getUniformLocation(it, name) };
  }
  private shape(p: Program, data: Float32Array, stride: number, parts: [string, number, number][], index?: Uint32Array) {
    const { gl } = this, v = gl.createVertexArray()!;
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [name, size, from] of parts) { const at = gl.getAttribLocation(p.it, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, from); }
    if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
    gl.bindVertexArray(null);
    return v;
  }
  size() {
    const { canvas } = this, d = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return w / Math.max(1, h);
  }
  draw(eye: Eye, tall: Float32Array, time: number, chosen: number, faded: boolean) {
    const { gl, canvas, shapes } = this, view = matrixOf(eye);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const bind = (p: Program) => { gl.useProgram(p.it); gl.uniformMatrix4fv(p.at("view"), false, view); gl.uniform1fv(p.at("tall"), tall); };
    gl.enable(gl.BLEND); gl.depthMask(false);
    bind(this.floor); gl.bindVertexArray(shapes[2]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND); gl.depthMask(true);
    bind(this.blocks); gl.uniform3fv(this.blocks.at("eye"), eye.at); gl.uniform1f(this.blocks.at("time"), time); gl.uniform1i(this.blocks.at("chosen"), chosen); gl.uniform1f(this.blocks.at("faded"), faded ? 0.8 : 0);
    gl.bindVertexArray(shapes[0]); gl.drawElements(gl.TRIANGLES, this.counts[0], gl.UNSIGNED_INT, 0);
    gl.enable(gl.BLEND); gl.depthMask(false);
    bind(this.lines); gl.uniform1f(this.lines.at("level"), FULL); gl.uniform1i(this.lines.at("chosen"), chosen);
    gl.bindVertexArray(shapes[1]); gl.drawArrays(gl.LINES, 0, this.counts[1]);
    gl.disable(gl.BLEND); gl.depthMask(true);
  }
  destroy() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
