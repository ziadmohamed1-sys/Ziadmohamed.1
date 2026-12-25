/* ============================================================
   Hero: split name fitting, entrance, and the portrait shader.
   The portrait crossfades into a "machine" version of the same
   photo (chrome skin, violet seams) along a noise-edged ring,
   with a painted trail the pointer leaves behind.
   ============================================================ */

(function () {
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const who = hero.querySelector('[data-hero-who]');
  const canvas = who ? who.querySelector('canvas') : null;
  const img = who ? who.querySelector('img') : null;
  const first = hero.querySelector('.hero-first');
  const last = hero.querySelector('.hero-last');
  const rest = Array.from(hero.querySelectorAll('[data-part="rest"]'));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- name: fit both words into their halves ---------------- */
  /* The fit is measured against what is actually on screen, not against a
     guess about the font. It runs again whenever the font arrives late, the
     hero is resized, or the viewport changes, and a final pass shrinks the
     word if it still ends past the frame. That keeps the last name inside the
     frame at every width, whatever the font does. */
  let fitW = 0;
  let fitH = 0;

  function fitName() {
    if (!first || !last) return;
    const W = hero.clientWidth;
    const H = hero.clientHeight;
    if (!W || !H) return;
    const mobile = W < 760;
    const gutter = Math.min(80, Math.max(20, W * 0.05));
    const offA = H * (mobile ? 0 : 0.165);
    const offB = H * (mobile ? 0 : 0.165);
    const maxSize = mobile ? Math.min(W * 0.34, H * 0.13, 120) : Math.min(W * 0.16, H * 0.225, 176);
    const availA = mobile ? W - 2 * gutter - 8 : W / 2 - offA - gutter - 6;
    const availB = mobile ? W - 2 * gutter - 8 : W / 2 - offB - gutter - 6;

    hero.style.setProperty('--size', '100px');
    let size = 100;
    for (let i = 0; i < 8; i++) {
      const wA = first.getBoundingClientRect().width || 1;
      const wB = last.getBoundingClientRect().width || 1;
      const fit = Math.min((size * availA) / wA, (size * availB) / wB);
      const next = Math.max(mobile ? 30 : 34, Math.min(maxSize, fit));
      if (i > 0 && Math.abs(next - size) < 0.2) {
        size = next;
        hero.style.setProperty('--size', size.toFixed(2) + 'px');
        break;
      }
      size = next;
      hero.style.setProperty('--size', size.toFixed(2) + 'px');
    }

    /* last word: whatever the font did, it has to end inside the frame.
       measured from the layout position, not the painted one, so the
       entrance slide and the scroll state cannot fool it. */
    const slack = mobile ? gutter : gutter + 6;
    for (let i = 0; i < 5; i++) {
      const wLast = last.getBoundingClientRect().width;
      const frame = hero.getBoundingClientRect();
      const left = mobile ? frame.left + (W - wLast) / 2 : frame.left + W / 2 + offB;
      const over = left + wLast - (frame.right - slack);
      if (over <= 0.5) break;
      size = Math.max(mobile ? 26 : 30, size * ((wLast - over) / Math.max(1, wLast)));
      hero.style.setProperty('--size', size.toFixed(2) + 'px');
    }

    hero.style.setProperty('--size', size.toFixed(1) + 'px');
    hero.style.setProperty('--eye', (H * 0.285 - size * 0.12).toFixed(1) + 'px');
    hero.style.setProperty('--offA', offA.toFixed(1) + 'px');
    hero.style.setProperty('--offB', offB.toFixed(1) + 'px');
    fitW = W;
    fitH = H;
  }

  function refit() {
    if (hero.clientWidth !== fitW || hero.clientHeight !== fitH) fitName();
  }

  fitName();
  window.addEventListener('resize', fitName);
  window.addEventListener('orientationchange', fitName);
  window.addEventListener('load', fitName);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitName);
  if (window.ResizeObserver) {
    try { new ResizeObserver(refit).observe(hero); } catch (e) {}
  }
  if (document.fonts) {
    document.fonts.ready.then(fitName).catch(function () {});
    try { document.fonts.addEventListener('loadingdone', fitName); } catch (e) {}
    try { document.fonts.load('750 100px "Hubot Sans"').then(fitName).catch(function () {}); } catch (e) {}
  }
  [400, 1200, 2600].forEach(function (t) { setTimeout(fitName, t); });

  /* ---------------- entrance ---------------- */
  let entered = false;
  function enter() {
    if (entered) return;
    entered = true;
    hero.classList.add('is-in');
    onHeroScroll();
  }
  /* the entrance must land even if the observer never fires: the words sit
     shifted outward until is-in is set, so this is also what keeps the last
     name from hanging outside the frame */
  setTimeout(enter, 1600);

  /* ---------------- the portrait shader ---------------- */
  const VERT = `#version 300 es
in vec2 p;
out vec2 vUv;
void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D ph, ma, mk;
uniform float W, g;
uniform float BASE;
uniform vec2 ctr, asp;

float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noi(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x),
             mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main(){
  vec2 u = vec2(vUv.x, 1.0 - vUv.y);
  float N = noi(u * 9.0) * 0.55 + noi(u * 21.0) * 0.3 + noi(u * 47.0) * 0.15;
  float r = distance((u - ctr) * asp, vec2(0.0));
  float a = W * 1.55 - r - N * 0.24;

  float m = texture(mk, u).r;
  float b = m - 0.4 - (N - 0.5) * 0.5;
  float on = step(0.001, W) * step(W, 0.999);
  float ring = 1.0 - smoothstep(0.0, 0.02, a);
  float hover = smoothstep(0.0, 0.07, b);

  /* the resting portrait is already treated: the machine plate is the base,
     the ring and the pointer paint add the last of it on top */
  float M = max(mix(BASE, 1.0, ring), hover);

  vec4 P = texture(ph, u);
  vec4 K = texture(ma, u);
  float lv = dot(K.rgb, vec3(0.299, 0.587, 0.114));
  K.rgb *= 1.0 + g * 0.10 + m * 0.30;
  /* hold the face's own detail: a touch of local contrast, no reshaping */
  K.rgb = mix(vec3(lv), K.rgb, 1.16) * 1.03;
  lv = dot(K.rgb, vec3(0.299, 0.587, 0.114));

  vec4 c = mix(P, K, M);

  /* violet circuit seams, read off the machine plate, so they sit on the
     face at rest as well as during the sweep */
  float violet = clamp((K.b - K.g) * 2.2, 0.0, 1.0);
  float seam = violet * smoothstep(0.26, 0.82, lv);
  c.rgb += vec3(0.52, 0.30, 1.0) * seam * 0.34 * c.a;

  float e = exp(-abs(a) * 44.0) * on + exp(-abs(b) * 16.0) * smoothstep(0.04, 0.3, m);
  c.rgb += vec3(0.55, 0.33, 1.0) * e * c.a * 0.95 + vec3(0.35, 0.30, 0.40) * pow(e, 4.0) * c.a;
  o = c;
}`;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 250;
  maskCanvas.height = 228;
  const mctx = maskCanvas.getContext('2d');

  let gl = null, prog = null, uni = {}, running = false, dirty = true;
  let W = 0;
  let glow = 1;
  let sweepStart = 0;
  let sweepDur = 2000;
  let visible = false;
  let painting = false, paintLeft = 0, lastPaint = null;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  function initGL() {
    if (!canvas) return false;
    gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return false;
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(prog));
      return false;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    uni = {
      ph: gl.getUniformLocation(prog, 'ph'),
      ma: gl.getUniformLocation(prog, 'ma'),
      mk: gl.getUniformLocation(prog, 'mk'),
      W: gl.getUniformLocation(prog, 'W'),
      g: gl.getUniformLocation(prog, 'g'),
      ctr: gl.getUniformLocation(prog, 'ctr'),
      asp: gl.getUniformLocation(prog, 'asp'),
      BASE: gl.getUniformLocation(prog, 'BASE'),
    };

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    return true;
  }

  function texture(image, unit) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return t;
  }

  function maskTexture() {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
    return t;
  }

  function draw() {
    if (!gl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(who.clientWidth * dpr);
    const h = Math.round(who.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform1f(uni.W, W);
    gl.uniform1f(uni.g, glow);
    gl.uniform2f(uni.ctr, 0.5, 0.79);
    gl.uniform2f(uni.asp, who.clientWidth / Math.max(1, who.clientHeight), 1.0);
    gl.uniform1f(uni.BASE, 0.88);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    dirty = false;
  }

  function paintAt(x, y, radius) {
    const grd = mctx.createRadialGradient(x, y, 0, x, y, radius);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    mctx.fillStyle = grd;
    mctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  let maskTex = null;

  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);

    if (sweepStart && W < 1) {
      const t = Math.min(1, (now - sweepStart) / sweepDur);
      W = t < 1 ? easeInOut(t) : 1;
      glow = 1 - t;
      dirty = true;
    } else if (glow > 0) {
      glow = Math.max(0, glow - 0.02);
      dirty = true;
    }

    if (paintLeft > 0) {
      mctx.fillStyle = 'rgba(0,0,0,0.045)';
      mctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
      paintLeft--;
      if (paintLeft === 0) {
        mctx.fillStyle = '#000';
        mctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
      }
      if (gl) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, maskTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
      }
      dirty = true;
    }

    if (dirty && visible) draw();
  }

  function easeInOut(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function startSweep() {
    if (reduce) {
      W = 0;
      glow = 0;
      dirty = true;
      return;
    }
    sweepStart = performance.now();
    sweepDur = 2600;
    W = 0;
    glow = 1;
    dirty = true;
  }

  function boot() {
    if (!who || !canvas) return;
    if (!initGL()) {
      // no WebGL: show the treated plate itself, mark it as the fallback
      who.classList.add('no-gl');
      if (img) img.src = 'assets/hero-machine.webp';
      return;
    }
    const load = (src) =>
      new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = src;
      });

    Promise.all([load(img.getAttribute('src')), load('assets/hero-machine.webp')])
      .then(([photo, machine]) => {
        texture(photo, 0);
        gl.uniform1i(uni.ph, 0);

        texture(machine, 1);
        gl.uniform1i(uni.ma, 1);

        mctx.fillStyle = '#000';
        mctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
        maskTex = maskTexture();
        gl.uniform1i(uni.mk, 2);

        who.dataset.live = 'true';
        draw();
      })
      .catch(() => {
        who.classList.add('no-gl');
      });
  }

  /* pointer: paint a trail of the machine version */
  function toMask(e) {
    const r = who.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * maskCanvas.width,
      y: ((e.clientY - r.top) / r.height) * maskCanvas.height,
      inside: e.clientX >= r.left - 40 && e.clientX <= r.right + 40 && e.clientY >= r.top - 40 && e.clientY <= r.bottom + 40,
    };
  }

  function onMove(e) {
    if (!who.dataset.live || e.pointerType === 'touch') return;
    const p = toMask(e);
    if (!p.inside) {
      lastPaint = null;
      return;
    }
    const from = lastPaint || p;
    const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 9));
    for (let i = 1; i <= steps; i++) {
      paintAt(from.x + ((p.x - from.x) * i) / steps, from.y + ((p.y - from.y) * i) / steps, 34);
    }
    lastPaint = p;
    paintLeft = 110;
    if (!running) {
      running = true;
      requestAnimationFrame(loop);
    }
  }

  hero.addEventListener('pointermove', onMove, { passive: true });
  hero.addEventListener('pointerleave', () => { lastPaint = null; });

  window.__heroSetW = (v) => { W = v; glow = v > 0 && v < 1 ? 1 : 0; dirty = true; if (visible) draw(); };
  window.__heroFreeze = (v, g) => { sweepStart = 0; W = v; glow = g === undefined ? (v > 0 && v < 1 ? 0.9 : 0) : g; dirty = true; if (visible) draw(); };
  window.__heroState = () => ({ W: W, glow: glow, sweepStart: sweepStart, visible: visible, running: running, t: performance.now() });

  /* ---------------- start ---------------- */
  if (who && canvas) boot();

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) {
        enter();
        if (!running) {
          running = true;
          requestAnimationFrame(loop);
        }
        if (!reduce && !sweepStart && !hero.dataset.swept) {
          hero.dataset.swept = 'true';
          setTimeout(startSweep, 350);
        }
      }
    },
    { threshold: 0.25 }
  );
  io.observe(hero);

  window.addEventListener('resize', () => {
    dirty = true;
    if (visible) draw();
  });

  /* ---------------- chrome sheen that follows the pointer over the name ---------------- */
  const words = [first, last].filter(Boolean);
  const sheen = { x: 0, y: 0, r: 0 };
  let sheenTarget = { x: 0, y: 0, r: 0 };
  let sheenRaf = 0;

  function paintSheen() {
    sheenRaf = 0;
    sheen.x += (sheenTarget.x - sheen.x) * 0.18;
    sheen.y += (sheenTarget.y - sheen.y) * 0.18;
    sheen.r += (sheenTarget.r - sheen.r) * 0.14;
    words.forEach((w) => {
      const b = w.getBoundingClientRect();
      w.style.setProperty('--px', (sheen.x - b.left).toFixed(0) + 'px');
      w.style.setProperty('--py', (sheen.y - b.top).toFixed(0) + 'px');
      w.style.setProperty('--pr', sheen.r.toFixed(0) + 'px');
    });
    if (Math.abs(sheenTarget.r - sheen.r) > 0.5 || Math.abs(sheenTarget.x - sheen.x) > 0.5) {
      sheenRaf = requestAnimationFrame(paintSheen);
    }
  }
  function kickSheen() { if (!sheenRaf) sheenRaf = requestAnimationFrame(paintSheen); }

  if (!reduce && words.length) {
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (sheen.r < 1) { sheen.x = e.clientX; sheen.y = e.clientY; }
      sheenTarget = { x: e.clientX, y: e.clientY, r: window.innerHeight * 0.24 };
      kickSheen();
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      sheenTarget = { ...sheenTarget, r: 0 };
      kickSheen();
    });
  }

  /* ---------------- scroll choreography: the words part, the small print fades ---------------- */
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  let ticking = false;
  function onHeroScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (!entered || reduce) return;
      const h = hero.offsetHeight || 1;      const vh = window.innerHeight || 1;
      const p = clamp01((window.scrollY - hero.offsetTop) / (1.2 * vh));
      if (p < 0.01) {
        if (first) first.style.transform = '';
        if (last) last.style.transform = '';
        rest.forEach((el) => { el.style.opacity = ''; });
        if (who) who.style.transform = '';
        return;
      }
      /* the words keep their resting position: the frame edge is the limit of
         the fit, so any outward drift would clip the last name on narrower
         laptops. the portrait and the small print carry the scroll motion. */
      if (first) first.style.transform = '';
      if (last) last.style.transform = '';
      if (who) who.style.transform = 'translateX(-50%) scale(' + (1 + p * 0.04).toFixed(3) + ')';
      const fade = clamp01((p - 0.55) / 0.35);
      rest.forEach((el) => { el.style.opacity = String(1 - fade); });
    });
  }
  window.addEventListener('scroll', onHeroScroll, { passive: true });
  window.addEventListener('resize', onHeroScroll);

  /* ---------------- nav: solid pill once you leave the top ---------------- */
  const nav = document.getElementById('nav');
  if (nav) {
    const setTop = () => nav.classList.toggle('is-top', window.scrollY < 30);
    setTop();
    window.addEventListener('scroll', setTop, { passive: true });
  }

})();
