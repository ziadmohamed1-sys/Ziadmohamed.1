/* ============================================================
   Opening beat: globe + extruded chrome initials.
   three.js, no addons. Falls back to type if WebGL is missing.
   ============================================================ */

import * as THREE from 'three';

const intro = document.getElementById('intro');
const canvas = document.getElementById('gl');

/* ---------- capability checks ---------- */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

if (!hasWebGL() || reduceMotion) {
  intro.classList.add('no-3d');
} else {
  start();
}

function start() {
  const weak =
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    window.innerWidth < 700;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !weak,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    intro.classList.add('no-3d');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, weak ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  camera.position.set(0, 0, 6.1);

  /* ---------- environment: studio chrome from a drawn equirect ---------- */
  function envTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d');

    // a dark studio room with bright softboxes: this is what makes metal read as metal
    g.fillStyle = '#0f0a1b';
    g.fillRect(0, 0, 1024, 512);

    // ceiling light across the top
    let lg = g.createLinearGradient(0, 0, 0, 170);
    lg.addColorStop(0, 'rgba(255,255,255,0.92)');
    lg.addColorStop(0.55, 'rgba(214,199,255,0.35)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, 1024, 170);

    // floor bounce, violet
    lg = g.createLinearGradient(0, 512, 0, 350);
    lg.addColorStop(0, 'rgba(124,79,240,0.4)');
    lg.addColorStop(1, 'rgba(124,79,240,0)');
    g.fillStyle = lg;
    g.fillRect(0, 350, 1024, 162);

    // horizon: a bright band the flat faces of the letters reflect, which is what
    // turns a flat slab into something that reads as polished metal
    lg = g.createLinearGradient(0, 150, 0, 340);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.28, 'rgba(246,241,255,0.55)');
    lg.addColorStop(0.52, 'rgba(206,188,255,0.22)');
    lg.addColorStop(1, 'rgba(20,12,36,0)');
    g.fillStyle = lg;
    g.fillRect(0, 150, 1024, 190);

    // soft elliptical panels, the highlights that sweep across the bevels
    function panel(cx, cy, w, h, alpha, tint) {
      const r = Math.max(w, h);
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      grd.addColorStop(0, 'rgba(' + tint + ',' + alpha + ')');
      grd.addColorStop(0.45, 'rgba(' + tint + ',' + alpha * 0.8 + ')');
      grd.addColorStop(1, 'rgba(' + tint + ',0)');
      g.save();
      g.translate(cx, cy);
      g.scale(w / r, h / r);
      g.translate(-cx, -cy);
      g.fillStyle = grd;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
      g.restore();
    }

    panel(150, 150, 120, 300, 1, '255,255,255');
    panel(240, 210, 70, 120, 1, '255,255,255');
    panel(300, 90, 210, 90, 0.7, '255,255,255');
    panel(520, 210, 80, 230, 0.9, '255,255,255');
    panel(700, 120, 150, 160, 0.55, '255,255,255');
    panel(880, 200, 60, 200, 0.8, '255,255,255');
    panel(430, 300, 190, 110, 0.45, '178,150,255');
    panel(60, 330, 140, 120, 0.35, '196,181,253');

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(envTexture());
  scene.environment = envRT.texture;
  pmrem.dispose();

  /* ---------- lights ---------- */
  scene.add(new THREE.AmbientLight(0x9d8bd6, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8b5cf6, 2.0);
  rim.position.set(-5, -1, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x6f4ad6, 1.1);
  fill.position.set(-4, 1, 5);
  scene.add(fill);

  /* ---------- the globe ---------- */
  const world = new THREE.Group();
  world.position.y = 0.05;
  scene.add(world);

  const globeGroup = new THREE.Group();
  globeGroup.rotation.z = -0.28;
  globeGroup.rotation.x = 0.32;
  world.add(globeGroup);

  const loader = new THREE.TextureLoader();
  const earthMap = loader.load('assets/earth.jpg');
  earthMap.colorSpace = THREE.SRGBColorSpace;
  earthMap.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const globeMat = new THREE.MeshStandardMaterial({
    map: earthMap,
    emissiveMap: earthMap,
    emissive: new THREE.Color(0x2b1a56),
    emissiveIntensity: 1.0,
    roughness: 0.85,
    metalness: 0.05,
    color: 0xffffff,
  });

  const globe = new THREE.Mesh(new THREE.SphereGeometry(1.15, weak ? 36 : 64, weak ? 26 : 48), globeMat);
  globeGroup.add(globe);

  if (!weak) {
    const grid = new THREE.Mesh(
      new THREE.SphereGeometry(1.153, 30, 20),
      new THREE.MeshBasicMaterial({
        color: 0x9d7bff,
        wireframe: true,
        transparent: true,
        opacity: 0.07,
        depthWrite: false,
      })
    );
    globeGroup.add(grid);
  }

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x7c4ff0) } },
      vertexShader: `
        varying vec3 vN;
        void main() {
          vN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vN;
        uniform vec3 uColor;
        void main() {
          float i = pow(0.72 - dot(vN, vec3(0.0, 0.0, 1.0)), 3.4);
          i = clamp(i, 0.0, 1.0) * 0.55;
          gl_FragColor = vec4(uColor, 1.0) * i;
        }`,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
    })
  );
  world.add(atmosphere);

  /* ---------- stars ---------- */
  if (!weak) {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 8 + Math.random() * 12;
      const t = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(t);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(t) * 0.6 - 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xc4b5fd,
        size: 0.045,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    scene.add(stars);
    scene.userData.stars = stars;
  }

  /* ---------- initials, extruded from the real letterforms ---------- */
  const GLYPHS = {
    Z: 'M62.7-16.3L62.7 0L4.2 0L4.2-15.1L38.5-55.5L3.8-55.5L3.8-71.8L61.7-71.8L61.7-56.4L27.2-16.3L62.7-16.3Z',
    M: 'M55.1 0L39.5 0L24.1-41.4L24.1 0L7 0L7-71.8L29.3-71.8L47.4-23.1L65.4-71.8L87.7-71.8L87.7 0L70.6 0L70.6-41.9L55.1 0Z',
  };
  const ADVANCE = { Z: 66.5, M: 94.7 };

  function shapeFromPath(d) {
    const shape = new THREE.Shape();
    const tokens = d.match(/[MLZmlz]|-?\d*\.?\d+/g) || [];
    let i = 0;
    let mode = '';
    while (i < tokens.length) {
      const t = tokens[i];
      if (/[MLZmlz]/.test(t)) {
        mode = t.toUpperCase();
        i++;
        continue;
      }
      const x = parseFloat(tokens[i]) / 100;
      const y = -parseFloat(tokens[i + 1]) / 100;
      if (mode === 'M') shape.moveTo(x, y);
      else shape.lineTo(x, y);
      i += 2;
    }
    return shape;
  }

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xfdfbff,
    metalness: 1,
    roughness: 0.2,
    envMapIntensity: 2.7,
  });

  const letters = new THREE.Group();
  letters.position.set(0, -0.02, 1.34);
  letters.rotation.set(-0.06, 0.1, 0);
  world.add(letters);

  const capScale = 0.62 / 0.718; // cap height 71.8 units -> 0.62 world units
  const gap = 0.04;

  const extrudeOpts = {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: weak ? 1 : 2,
    curveSegments: 2,
  };

  function makeLetter(ch) {
    const geo = new THREE.ExtrudeGeometry(shapeFromPath(GLYPHS[ch]), extrudeOpts);
    geo.center();
    const mesh = new THREE.Mesh(geo, chrome);
    mesh.userData.width = (ADVANCE[ch] / 100) * capScale;
    return mesh;
  }

  const zMesh = makeLetter('Z');
  const mMesh = makeLetter('M');

  const zW = (ADVANCE.Z / 100) * capScale;
  const mW = (ADVANCE.M / 100) * capScale;
  const totalW = zW + gap + mW;

  zMesh.position.set(-totalW / 2 + zW / 2, 0, 0);
  mMesh.position.set(totalW / 2 - mW / 2, 0, 0);
  letters.add(zMesh, mMesh);

  /* ---------- pointer parallax ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true }
  );

  /* ---------- sizing ---------- */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the composition centred on tall screens
    camera.fov = w / h < 0.9 ? 52 : 40;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  /* ---------- scroll progress ---------- */
  let progress = 0;
  let smooth = 0;
  function readProgress() {
    const rect = intro.getBoundingClientRect();
    const span = intro.offsetHeight - window.innerHeight;
    progress = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;
  }
  readProgress();
  window.addEventListener('scroll', readProgress, { passive: true });

  /* ---------- render loop ---------- */
  let visible = true;
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
    },
    { threshold: 0 }
  );
  io.observe(intro);

  const clock = new THREE.Clock();
  const smoothstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  function frame() {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    smooth += (progress - smooth) * 0.08;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;

    globeGroup.rotation.y += dt * 0.12;

    // scroll: pull back, drop the globe, split the letters, fade the canvas
    camera.position.z = 6.1 + smooth * 2.6;
    camera.position.y = smooth * 0.4;
    world.position.y = 0.05 - smooth * 0.35;
    world.rotation.x = pointer.y * 0.06 + smooth * 0.12;
    world.rotation.y = pointer.x * 0.14;
    world.scale.setScalar(1 - smooth * 0.08);

    zMesh.position.x = -totalW / 2 + zW / 2 - smooth * 0.85;
    mMesh.position.x = totalW / 2 - mW / 2 + smooth * 0.85;
    letters.position.y = -0.02 + smooth * 0.5 + Math.sin(t * 0.7) * 0.012;
    letters.rotation.y = 0.1 + pointer.x * 0.24;
    letters.rotation.x = -0.06 - pointer.y * 0.14;

    canvas.style.opacity = String(1 - smoothstep(0.55, 0.95, smooth));

    if (scene.userData.stars) scene.userData.stars.rotation.y = t * 0.008;

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  // keep the first paint clean: fade the canvas in once the map is ready
  canvas.style.opacity = '0';
  canvas.style.transition = 'opacity 1.1s ease';
  earthMap.addEventListener?.('load', () => {
    requestAnimationFrame(() => {
      canvas.style.transition = 'opacity 1.1s ease';
      if (smooth < 0.55) canvas.style.opacity = '1';
    });
  });
  setTimeout(() => {
    if (smooth < 0.55) canvas.style.opacity = '1';
  }, 900);

  canvas.addEventListener('webglcontextlost', () => intro.classList.add('no-3d'));
}
