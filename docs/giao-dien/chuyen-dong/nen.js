// the background of the picks and bans: frosted glass cut into a bent grid of triangles, whose edges a wave of light climbs
// every 4.77 s. the grid's shape and the wave's pace were measured on a recording of the game's own, none of the game's
// pictures are in it. film.mjs turns it into the clip the mod plays, and alpha4.js puts it behind the board
const LOOP = 143 / 30; // seconds, a whole number of frames
const GRID = `#version 300 es
precision highp float; uniform float t; uniform vec2 size; out vec4 colour;
const float D = 102.63; // between two lines. all lengths are for a screen 576 high
vec3 lines(vec2 u) { vec3 f = vec3(u.x, u.x * .5 + u.y * .8660254, u.x * .5 - u.y * .8660254) / D - vec3(0., .5, .5); return abs(f - round(f)) * D; }
float blob(vec2 p, vec2 at, vec2 r) { vec2 q = (p - at) / r; return exp(-dot(q, q)); }
void main() {
  vec2 p = (gl_FragCoord.xy - size * .5) * 576. / size.y; p.y = -p.y; // from the middle, y down
  // bent as by a lens
  float r = length(p * vec2(1., 1.636)) * 1.4383e-3 + 1e-6; vec2 u = p * atan(r) / r * vec2(1., .9476);
  // what's there without the light: large blurred stains, and the lines, hardly visible
  vec3 c = vec3(98., 104., 116.);
  c = mix(c, vec3(108., 88., 122.), .8 * blob(p, vec2(-420., -170.), vec2(330., 240.)));
  c = mix(c, vec3(70., 26., 52.), .95 * blob(p, vec2(-660., 250.), vec2(250., 210.)));
  c = mix(c, vec3(62., 82., 132.), .85 * blob(p, vec2(170., 300.), vec2(230., 150.)));
  c = mix(c, vec3(74., 104., 116.), .7 * blob(p, vec2(-250., 90.), vec2(210., 200.)));
  c = mix(c, vec3(112., 78., 118.), .75 * blob(p, vec2(600., 240.), vec2(210., 170.)));
  c = mix(c, vec3(84., 104., 124.), .7 * blob(p, vec2(420., -230.), vec2(330., 170.)));
  vec3 v = lines(u); float near = min(v.x, min(v.y, v.z));
  // frosted glass: darker than the game's so that the lines stand out, each pane catching a little light of its own
  vec3 n = floor(vec3(u.x, u.x * .5 + u.y * .8660254, u.x * .5 - u.y * .8660254) / D - vec3(0., .5, .5));
  float pane = fract(sin(dot(n, vec3(12.99, 78.23, 37.72))) * 43758.5453);
  c = c * .74 * (.94 + .12 * pane) + 9. * exp(-near / 9.) + 14. * exp(-near * near / 1.6);
  // the light: only the lines have it, white with a narrow violet glow, brighter where they cross
  float s = D * 1.1547005, far = 1e9;
  for (float i = -1.; i < 2.; i++) { float x = round(u.x / D) + i, m = round(u.y / s - x * .5 - .5); far = min(far, length(u - vec2(x * D, (m + x * .5 + .5) * s))); }
  vec3 lit = vec3(170., 165., 130.) * exp(-near * near / 1.5) + vec3(78., 62., 215.) * exp(-near / 4.2) + vec3(80., 80., 190.) * exp(-far / 6.);
  // the wave goes up. a point brightens and fades within 2.8 s
  float at = mod(t + u.y * .00264 - 2.034 + ${(LOOP / 2).toFixed(4)}, ${LOOP.toFixed(4)}) - ${(LOOP / 2).toFixed(4)}, e = abs(at) < 1.4 ? pow(cos(at / 1.4 * 1.5707963), 2.6) : 0.;
  c += lit * e;
  c += fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5; // no bands in the soft parts
  colour = vec4(c / 255., 1.);
}`;
let lights;
/** the lights at a time, as a canvas to draw. the wave enters at 0 */
function grid(t, wide = 1600, high = 720) {
  if (!lights) {
    const k = document.createElement("canvas"); k.width = wide; k.height = high; const g = k.getContext("webgl2", { preserveDrawingBuffer: true }), p = g.createProgram();
    for (const [kind, text] of [[g.VERTEX_SHADER, "#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }"], [g.FRAGMENT_SHADER, GRID]]) { const s = g.createShader(kind); g.shaderSource(s, text); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
    g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    lights = { k, g, t: g.getUniformLocation(p, "t") }; g.viewport(0, 0, wide, high); g.uniform2f(g.getUniformLocation(p, "size"), wide, high);
  }
  lights.g.uniform1f(lights.t, t % LOOP); lights.g.drawArrays(lights.g.TRIANGLES, 0, 3); return lights.k;
}
