const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Преломление и отражение Френеля из FluidGlass, на поверхности воды во всю ширину плитки.
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uLevel;
uniform float uTime;
uniform float uMotion;
out vec4 color;

vec3 backdrop(vec2 uv) {
  float diagonal = clamp(dot(uv, vec2(0.39, 0.61)), 0.0, 1.0);
  vec3 blue = mix(vec3(0.84, 0.95, 1.0), vec3(0.37, 0.72, 0.94), diagonal);
  float glow = 1.0 - smoothstep(0.02, 0.77, length((uv - vec2(0.09, 0.02)) * vec2(0.8, 1.0)));
  return mix(blue, vec3(0.96, 0.99, 1.0), glow * 0.65);
}

float surface(float x) {
  return 1.0 - uLevel + uMotion * (
    0.025 * sin(x * 6.3 - uTime * 1.25) +
    0.011 * sin(x * 12.7 + uTime * 1.85) -
    0.0165 * (exp(-x / 0.08) + exp(-(1.0 - x) / 0.08))
  );
}

float relief(vec2 uv) {
  float d = max(0.0, uv.y - surface(uv.x));
  float width = 0.043 + 0.018 * sin(uv.x * 3.2 + 0.6 - uTime * 0.68);
  float curve = d / width;
  float rim = 0.041 * sqrt(max(0.0, 1.0 - exp(-curve * 2.8)));
  float edge = 0.016 * (1.0 - exp(-min(uv.x, 1.0 - uv.x) * 28.0));
  float ripple = sin(uv.x * 17.0 + d * 21.0 + uTime * 0.85)
               * sin(uv.x * 9.0 - d * 33.0 - uTime * 0.66);
  return rim + edge + 0.0038 * ripple * smoothstep(0.005, 0.07, d);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uSize.x, 1.0 - gl_FragCoord.y / uSize.y);
  float d = max(0.0, uv.y - surface(uv.x));
  vec2 stepUV = 1.0 / uSize;
  float nx = relief(uv + vec2(stepUV.x, 0)) - relief(uv - vec2(stepUV.x, 0));
  float ny = relief(uv + vec2(0, stepUV.y)) - relief(uv - vec2(0, stepUV.y));
  vec3 n = normalize(vec3(-nx / (2.0 * stepUV.x), -ny / (2.0 * stepUV.y), 1.0));
  vec3 ray = vec3(0.0, 0.0, -1.0);
  float ior = 1.333;
  vec3 through = refract(ray, n, 1.0 / ior);
  vec2 sampleUV = uv + through.xy * 0.24;
  vec2 spread = through.xy * 0.012;
  vec3 transmitted = vec3(backdrop(sampleUV - spread).r, backdrop(sampleUV).g, backdrop(sampleUV + spread).b);
  transmitted *= mix(vec3(0.94, 1.0, 1.0), vec3(0.57, 0.92, 0.99), smoothstep(0.0, 0.62, d));

  vec3 reflected = reflect(ray, n);
  float f0 = pow((ior - 1.0) / (ior + 1.0), 2.0);
  float fresnel = f0 + (1.0 - f0) * pow(1.0 - max(0.0, dot(-ray, n)), 5.0);
  float key = pow(max(0.0, dot(reflected, normalize(vec3(0.36, 0.78, 0.52)))), 13.0);
  // Узкий светлый блик и широкая голубая полоса образуют выпуклую кромку.
  float width = 0.043 + 0.018 * sin(uv.x * 3.2 + 0.6 - uTime * 0.68);
  float curve = d / width;
  float ridge = (curve - 0.30) * 6.0;
  float highlight = exp(-ridge * ridge) * (0.25 + 0.45 * pow(max(0.0, sin(uv.x * 4.7 - uTime * 0.68)), 2.0));
  float underRim = (curve - 1.02) * 2.7;
  float darkRim = exp(-underRim * underRim);
  transmitted = mix(transmitted, vec3(0.19, 0.50, 0.74), 0.25 * darkRim);
  float edge = exp(-min(uv.x, 1.0 - uv.x) * 70.0);
  float glint = min(0.83, fresnel * 2.8 + key * 0.58 + highlight + edge * 0.21);
  // Кромка проходит поверх иллюстрации, а в глубине слой почти прозрачный.
  float opacity = min(0.68, 0.14 + 0.52 * highlight + 0.28 * darkRim + 0.17 * edge);
  color = vec4(mix(transmitted, vec3(0.96, 0.995, 1.0), glint), opacity);
}`;

export function mountWaterOptics(canvas, onAvailable) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Не удалось подключить шейдер воды', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  const size = gl.getUniformLocation(program, 'uSize');
  const level = gl.getUniformLocation(program, 'uLevel');
  const time = gl.getUniformLocation(program, 'uTime');
  const motion = gl.getUniformLocation(program, 'uMotion');
  const hide = () => {
    canvas.hidden = true;
    onAvailable(false);
  };
  canvas.addEventListener('webglcontextlost', hide);
  onAvailable(true);

  return {
    draw(width, height, fill, seconds, animated) {
      if (!width || !height || gl.isContextLost()) return;
      const ratio = Math.min(devicePixelRatio, 1.5);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.useProgram(program);
      gl.uniform2f(size, w, h);
      gl.uniform1f(level, fill);
      gl.uniform1f(time, seconds);
      gl.uniform1f(motion, Number(animated));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', hide);
      gl.deleteProgram(program);
    },
  };
}
