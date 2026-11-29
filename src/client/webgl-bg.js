const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform float u_velocity;
  uniform float u_scroll;
  uniform float u_pulse;
  uniform vec2 u_pulsePos;

  float blob(vec2 uv, vec2 center, float radius) {
    float d = length(uv - center);
    return exp(- (d * d) / (radius * radius));
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
    vec2 m = vec2((u_mouse.x - 0.5) * aspect, (1.0 - u_mouse.y - 0.5));

    float t = u_time * 0.22;
    float scrollShift = u_scroll * 0.18;

    // Gentle liquid warp around cursor
    vec2 toMouse = p - m;
    float distMouse = length(toMouse);
    float pull = exp(-distMouse * distMouse * 5.5) * (0.06 + u_velocity * 0.09);
    vec2 warped = p - toMouse * pull;

    // Subtle click ripple
    vec2 mp = vec2((u_pulsePos.x - 0.5) * aspect, (1.0 - u_pulsePos.y - 0.5));
    float dPulse = length(p - mp);
    float rippleRing = exp(-pow((dPulse - u_pulse * 0.85) * 10.0, 2.0)) * (1.0 - u_pulse) * 0.28;

    // Drifting aurora centers in GITO palette
    vec2 cBlue  = vec2(0.42 * aspect * sin(t * 0.9 + 0.5), 0.26 * cos(t * 0.7) - scrollShift * 0.4);
    vec2 cCoral = vec2(-0.38 * aspect * cos(t * 0.8), 0.22 * sin(t * 1.1 + 1.2) + scrollShift * 0.3);
    vec2 cGold  = vec2(0.24 * aspect * cos(t * 0.6 + 2.1), -0.28 * sin(t * 0.85) - scrollShift * 0.2);
    vec2 cSage  = vec2(-0.30 * aspect * sin(t * 0.75 + 2.7), -0.24 * cos(t * 0.65) + scrollShift * 0.35);

    float wBlue  = blob(warped, cBlue,  0.56);
    float wCoral = blob(warped, cCoral, 0.50);
    float wGold  = blob(warped, cGold,  0.48);
    float wSage  = blob(warped, cSage,  0.54);
    float wMouse = blob(p, m, 0.26 + u_velocity * 0.10);

    vec3 base  = vec3(0.945, 0.960, 0.988); // #f1f5fc soft glass canvas
    vec3 blue  = vec3(0.153, 0.529, 0.933); // #2787ee
    vec3 coral = vec3(0.835, 0.416, 0.322); // #d56a52
    vec3 gold  = vec3(0.914, 0.741, 0.404); // #e9bd67
    vec3 sage  = vec3(0.769, 0.827, 0.737); // #c4d3bc

    vec3 color = base;
    color = mix(color, blue,  clamp(wBlue  * 0.24, 0.0, 0.32));
    color = mix(color, coral, clamp(wCoral * 0.22, 0.0, 0.30));
    color = mix(color, gold,  clamp(wGold  * 0.22, 0.0, 0.28));
    color = mix(color, sage,  clamp(wSage  * 0.26, 0.0, 0.34));

    // Cursor luminous aura (blends sky blue & coral)
    vec3 cursorTint = mix(blue, coral, 0.45 + 0.35 * sin(t * 2.0));
    color = mix(color, cursorTint, clamp(wMouse * (0.20 + u_velocity * 0.14), 0.0, 0.34));
    color += vec3(0.98, 0.90, 0.82) * rippleRing * 0.35;

    gl_FragColor = vec4(color, 1.0);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function initWebglBackground() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'webgl-bg';
  canvas.setAttribute('aria-hidden', 'true');

  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
    || canvas.getContext('experimental-webgl');
  if (!gl) return;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) return;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);

  const uniforms = {
    resolution: gl.getUniformLocation(program, 'u_resolution'),
    time: gl.getUniformLocation(program, 'u_time'),
    mouse: gl.getUniformLocation(program, 'u_mouse'),
    velocity: gl.getUniformLocation(program, 'u_velocity'),
    scroll: gl.getUniformLocation(program, 'u_scroll'),
    pulse: gl.getUniformLocation(program, 'u_pulse'),
    pulsePos: gl.getUniformLocation(program, 'u_pulsePos'),
  };

  document.body.prepend(canvas);
  document.body.classList.add('has-webgl');

  let targetX = 0.5;
  let targetY = 0.35;
  let currentX = targetX;
  let currentY = targetY;
  let velocity = 0;
  let pulse = 1;
  let pulseX = 0.5;
  let pulseY = 0.35;
  let rafId = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', event => {
    const nx = event.clientX / Math.max(window.innerWidth, 1);
    const ny = event.clientY / Math.max(window.innerHeight, 1);
    const speed = Math.hypot(nx - targetX, ny - targetY);
    velocity = Math.min(1, velocity + speed * 5.0);
    targetX = nx;
    targetY = ny;
  }, { passive: true });

  window.addEventListener('pointerdown', event => {
    pulseX = event.clientX / Math.max(window.innerWidth, 1);
    pulseY = event.clientY / Math.max(window.innerHeight, 1);
    pulse = 0;
  }, { passive: true });

  resize();

  const start = performance.now();
  function render(now) {
    if (document.hidden) {
      rafId = 0;
      return;
    }
    currentX += (targetX - currentX) * 0.08;
    currentY += (targetY - currentY) * 0.08;
    velocity *= 0.92;
    if (pulse < 1) pulse = Math.min(1, pulse + 0.022);

    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const scrollRatio = window.scrollY / maxScroll;

    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, (now - start) * 0.001);
    gl.uniform2f(uniforms.mouse, currentX, currentY);
    gl.uniform1f(uniforms.velocity, velocity);
    gl.uniform1f(uniforms.scroll, scrollRatio);
    gl.uniform1f(uniforms.pulse, pulse);
    gl.uniform2f(uniforms.pulsePos, pulseX, pulseY);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    rafId = requestAnimationFrame(render);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !rafId) {
      rafId = requestAnimationFrame(render);
    }
  });

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  });

  rafId = requestAnimationFrame(render);
}
