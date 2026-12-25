// Draws a small black hole that really bends light, on a see-through background. The same idea as the big one in Orbit.
// First the light itself with its real brightness, then a second pass adds the glow a camera would see.
// One hidden WebGL canvas paints for every place he shows up in, so ten small pictures of him cost one.

/** Half the picture is this many hole sizes wide, and the dark middle looks 2.6 of them big. */
const VIEW = 6.7;
/** How big the dark middle is, as a part of the whole picture's width. */
export const SHADOW = 2.6 / VIEW / 2;

const VERTEX = `#version 300 es
out vec2 vAt;
void main() {
  vAt = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  gl_Position = vec4(vAt, 0, 1);
}`;

// Light follows a curve around the hole. Each step bends the ray a little, and every time it crosses the flat disk of
// hot gas, that spot of the disk adds its light. Light that goes round twice makes the thin ring by itself.
const LIGHT = `#version 300 es
precision highp float;
in vec2 vAt;
out vec4 color;
uniform vec3 uAxis, uTint;
uniform float uTime, uGlow, uRoll, uPixel, uLit;
uniform vec4 uEye[2], uBend;
const float INNER = 2.45, OUTER = 6.6;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.103, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

// Thin threads of gas, pulled long by the turning. Wide clouds push them around so they never look like a record.
float threads(float at, float r, float z, float wide) {
  vec2 d = vec2(cos(at), sin(at));
  float push = noise(vec3(d * 1.7, r * 0.8 + z)) - 0.5;
  float R = r + push * 0.9;
  float sum = noise(vec3(d * 1.9, R * 1.9 + z)) * 0.44 + noise(vec3(d * 2.8, R * 5.5 + z * 2.0)) * 0.3;
  sum += mix(0.5, noise(vec3(d * 3.2, R * 12.0 + z * 3.0)), smoothstep(0.9, 0.3, 12.0 * wide)) * 0.17;
  sum += mix(0.5, noise(vec3(d * 3.8, R * 25.0 + z * 5.0)), smoothstep(0.9, 0.3, 25.0 * wide)) * 0.09;
  return sum;
}

vec3 heatColor(float heat) {   // from a dull glow over his own colour to almost white
  vec3 dull = pow(uTint, vec3(2.6)) * 0.75, warm = pow(uTint, vec3(1.35)), hot = mix(uTint, vec3(1.0, 0.95, 0.88), 0.82);
  return mix(mix(dull, warm, smoothstep(0.1, 0.55, heat)), hot, smoothstep(0.5, 1.15, heat));
}

vec4 gas(vec3 hit, float r, vec3 ray, int pass, float wide) {
  vec3 a = normalize(cross(uAxis, vec3(0.0, 0.0, 1.0)) + vec3(0.0001, 0.0, 0.0));
  vec3 b = cross(uAxis, a);
  float grain = 0.5;
  if (pass < 3) {
    float angle = atan(dot(hit, b), dot(hit, a));
    // The inside turns faster. Two copies take turns so the pattern never winds up.
    float turn = 5.5 * pow(r, -1.5);
    grain = 0.0;
    for (int i = 0; i < 2; i++) {
      float phase = fract(uTime / 14.0 + float(i) * 0.5), seen = 1.0 - abs(2.0 * phase - 1.0);
      grain += threads(angle - turn * (phase - 0.5) * 14.0, r, float(i) * 7.0, wide) * seen;
    }
    grain = mix(grain, 0.5, pass == 2 ? 0.45 : 0.0);
  }
  float t = (r - INNER) / (OUTER - INNER);
  float rough = smoothstep(0.3, 0.72, grain);
  float body = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.16 + 0.42 * grain, 0.5 + 0.42 * grain, t));
  float thick = body * mix(0.22, 1.35, rough);
  // Gas coming toward us is brighter and whiter than gas moving away.
  float speed = 0.82 * sqrt(0.5 / (r - 1.0));
  float toward = dot(normalize(cross(uAxis, hit)), -ray) * speed;
  float shift = sqrt(1.0 - speed * speed) / (1.0 - toward);
  float heat = pow(INNER / r, 1.15) * mix(1.0, shift, 0.75) * (0.72 + 0.5 * rough);
  float power = pow(INNER / r, 2.1) * pow(shift, 2.6) * (0.3 + 1.5 * rough * rough);
  return vec4(heatColor(heat) * power * body * 4.6, clamp(thick * 1.1, 0.0, 0.97));
}

// One eye: a slim light with a hot middle. x, y, half width, half height, and uBend says how it curves and leans.
vec2 eye(vec2 p, vec4 e, float bend, float lean) {
  p -= e.xy;
  p = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * p;
  float x = clamp(p.x, -e.z, e.z);
  p.y += bend * x * x;
  float away = length(p - vec2(x, clamp(p.y, -e.w, e.w)) * 0.8);   // for the shine around it
  float k = length(p / e.zw), steep = length(p / (e.zw * e.zw));   // thin at both ends, like light through a slit
  return vec2(k * (k - 1.0) / max(steep, 0.0001), away);
}

vec4 trace(vec2 screen) {
  vec3 at = vec3(screen * ${VIEW.toFixed(2)}, 0.0), ray = vec3(0.0, 0.0, -1.0);
  float miss = length(at.xy);
  if (miss > ${(VIEW * 1.06).toFixed(2)}) return vec4(0);
  at.z = sqrt(max(92.0 - miss * miss, 0.0));
  float spin = miss * miss, open = 1.0, side = dot(at, uAxis), dark = 0.0;
  int passes = 0;
  vec3 light = vec3(0), pull = -1.5 * spin * at / pow(length(at), 5.0);
  for (int i = 0; i < 150; i++) {
    float r = length(at);
    if (r < 1.02) { dark = 1.0; break; }
    if (r > 9.7 && dot(at, ray) > 0.0) break;
    float dt = r > 7.5 ? 0.1 * r : 0.022 + 0.06 * (r - 0.8);
    vec3 half_ = ray + pull * dt * 0.5, next = at + half_ * dt;
    float far2 = dot(next, next);
    pull = -1.5 * spin * next / (far2 * far2 * sqrt(far2));
    ray = half_ + pull * dt * 0.5;
    float other = dot(next, uAxis);
    if (side * other < 0.0 && passes < 3) {
      vec3 hit = mix(at, next, side / (side - other));
      float far = length(hit);
      passes++;
      if (far > INNER && far < OUTER + 0.6) {
        vec4 spot = gas(hit, far, normalize(ray), passes, uPixel / max(abs(dot(normalize(ray), uAxis)), 0.12));
        // Light that comes round again right at the dark edge lands on single dots. It fades in, so the ring stays clean.
        if (passes > 1) spot *= smoothstep(2.6, 2.6 + max(0.035, uPixel * 1.5), miss);
        light += spot.rgb * open;
        open *= 1.0 - spot.a;
      }
    }
    side = other;
    at = next;
    if (open < 0.02) break;
  }
  // At small sizes the ring is thinner than one dot, so it gets a little help to stay visible.
  float width = max(0.022, uPixel * 0.75);
  light += heatColor(0.8) * exp(-pow((miss - 2.625) / width, 2.0)) * open * (1.35 - 0.8 * vAt.x * ${(VIEW / 2.6).toFixed(3)});
  light *= uGlow;
  // His eyes float in the dark, behind the gas that passes in front.
  vec2 p = mat2(cos(uRoll), -sin(uRoll), sin(uRoll), cos(uRoll)) * (screen * ${(VIEW / 2.6).toFixed(5)});
  for (int i = 0; i < 2; i++) {
    vec2 e = eye(p, uEye[i], uBend[i], uBend[i + 2]);
    float d = e.x, thin = min(uEye[i].z, uEye[i].w), soft = max(0.016, uPixel * 0.4);
    float fill = smoothstep(soft, -soft, d), core = smoothstep(0.0, -thin * 0.8, d);
    float near = max(e.y - thin, 0.0);
    vec3 warm = mix(uTint, vec3(1.0, 0.96, 0.9), 0.72);
    light += open * uLit * (warm * fill * (1.1 + 2.2 * core) + uTint * (exp(-near * 16.0) * 0.32 + exp(-near * 5.0) * 0.07)) * smoothstep(1.0, 0.9, length(p));
  }
  return vec4(light, 1.0 - open * (1.0 - dark));
}
void main() { color = trace(vAt); }`;

// Bright spots spill over in a camera. Smaller and smaller copies of the picture give that glow almost for free.
const CAMERA = `#version 300 es
precision highp float;
in vec2 vAt;
out vec4 color;
uniform sampler2D uLight;
uniform float uWide, uTop, uSpill;
vec3 blur(vec2 at, float level) {
  float s = exp2(level) / float(textureSize(uLight, 0).x);
  vec3 sum = textureLod(uLight, at, level).rgb * 0.25;
  sum += (textureLod(uLight, at + vec2(s, 0), level).rgb + textureLod(uLight, at - vec2(s, 0), level).rgb + textureLod(uLight, at + vec2(0, s), level).rgb + textureLod(uLight, at - vec2(0, s), level).rgb) * 0.125;
  sum += (textureLod(uLight, at + s, level).rgb + textureLod(uLight, at - s, level).rgb + textureLod(uLight, at + vec2(s, -s), level).rgb + textureLod(uLight, at + vec2(-s, s), level).rgb) * 0.0625;
  return sum;
}
void main() {
  vec2 at = vAt * 0.5 + 0.5;
  vec4 own = texture(uLight, at);
  float miss = length(vAt) * ${VIEW.toFixed(2)};
  vec3 glow = blur(at, uTop - 5.6) * 0.1 + blur(at, uTop - 4.6) * 0.085 + blur(at, uTop - 3.7) * 0.07 + blur(at, uTop - 2.9) * 0.05;
  float room = (1.0 - smoothstep(4.4, 6.65, miss)) * mix(0.42, 1.0, smoothstep(2.2, 2.75, miss));   // the dark stays dark
  vec3 light = own.rgb * (1.0 - smoothstep(6.2, 6.7, miss)) + glow * room * uSpill;
  // Film-like: bright gas goes to white slowly and keeps its streaks.
  light = light * (2.1 * light + 0.05) / (light * (1.85 * light + 0.72) + 0.16);
  light = clamp(light, 0.0, 1.0);
  // A patch of night behind the glow, so he looks just as good on a white window.
  float edge = max(miss - 2.6, 0.0);
  float flat2 = max(length(vec2(vAt.x * 0.56, vAt.y * 1.15) * ${VIEW.toFixed(2)}) - 2.3, 0.0);
  float night = 0.86 * max(exp(-edge * edge * 0.34), exp(-flat2 * flat2 * 1.7)) * (1.0 - smoothstep(4.6, 6.6, miss));
  float cover = max(max(max(light.r, light.g), light.b), max(own.a, night * uWide));
  color = vec4(light, clamp(cover, 0.0, 1.0));
}`;

let shared;

function start() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const real = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");   // keeps bright spots brighter than white
  const make = (text, names) => {
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, text]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn("no black hole:", gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) && { program, ...Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)])) };
  };
  const light = make(LIGHT, ["uAxis", "uTint", "uTime", "uGlow", "uRoll", "uPixel", "uLit", "uEye", "uBend"]), camera = make(CAMERA, ["uLight", "uWide", "uTop", "uSpill"]);
  if (!light || !camera) return null;
  gl.bindVertexArray(gl.createVertexArray());
  canvas.addEventListener("webglcontextlost", () => { shared = undefined; });   // the graphics card was reset, so start again next time
  return { canvas, gl, light, camera, real, sizes: new Map() };
}

/** A picture to paint the light into. Every size keeps its own, and the oldest goes when there are too many. */
function sheet(size) {
  const { gl, sizes, real } = shared;
  let it = sizes.get(size);
  if (it) return sizes.delete(size), sizes.set(size, it), it;
  const top = Math.floor(Math.log2(size)), image = gl.createTexture(), buffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, image);
  gl.texStorage2D(gl.TEXTURE_2D, top + 1, real ? gl.RGBA16F : gl.RGBA8, size, size);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
  sizes.set(size, it = { image, buffer, top });
  if (sizes.size > 6) { const [old, gone] = sizes.entries().next().value; gl.deleteTexture(gone.image); gl.deleteFramebuffer(gone.buffer); sizes.delete(old); }
  return it;
}

const NONE = [[0, 0, .01, .01], [0, 0, .01, .01]];

/** Paints him `px` wide and gives back the canvas to copy from, or null where WebGL doesn't work.
 *  `eyes` is two times [x, y, half width, half height, bend, lean] in sizes of the dark middle, `lit` how bright they are. */
export function paintHole(px, { tint, time, glow = 1, tilt = .17, roll = 0, night = 1, eyes = null, lit = eyes ? 1 : 0 }) {
  if (shared === undefined) shared = start();
  if (!shared) return null;
  const { canvas, gl, light, camera } = shared, size = Math.round(px * (px < 260 ? 2 : px < 720 ? 1.5 : 1)), { image, buffer, top } = sheet(size), two = eyes ?? NONE;
  if (canvas.width !== px) canvas.width = canvas.height = px;
  gl.useProgram(light.program); gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.viewport(0, 0, size, size);
  gl.uniform3f(light.uAxis, -Math.sin(roll) * Math.cos(tilt), Math.cos(roll) * Math.cos(tilt), Math.sin(tilt));
  gl.uniform3f(light.uTint, ...tint);
  gl.uniform1f(light.uTime, time); gl.uniform1f(light.uGlow, glow); gl.uniform1f(light.uRoll, roll);
  gl.uniform1f(light.uPixel, 2 * VIEW / size); gl.uniform1f(light.uLit, lit);
  gl.uniform4fv(light.uEye, two.flatMap(e => e.slice(0, 4))); gl.uniform4f(light.uBend, two[0][4] ?? 0, two[1][4] ?? 0, two[0][5] ?? 0, two[1][5] ?? 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindTexture(gl.TEXTURE_2D, image); gl.generateMipmap(gl.TEXTURE_2D);
  gl.useProgram(camera.program); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, px, px);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1i(camera.uLight, 0); gl.uniform1f(camera.uWide, night); gl.uniform1f(camera.uTop, Math.log2(size)); gl.uniform1f(camera.uSpill, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return canvas;
}
