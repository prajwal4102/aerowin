/* ============================================================
   AEROWIN — Three.js scenes (ES module)
   All showcase parts are real 3D models:
   - F110 turbofan engine (MIT, krabduke/f110-turbofan)
   - 2-cylinder engine & gearbox (Khronos glTF CAD samples)
   ============================================================ */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import * as BufferGeometryUtils from "three/addons/utils/BufferGeometryUtils.js";

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Studio environment map (neutral photo studio) ---------- */
function makeStudioEnv() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 512;
  const ctx = c.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#ffffff");
  g.addColorStop(0.35, "#b9bcbf");
  g.addColorStop(0.55, "#86898c");
  g.addColorStop(0.72, "#3f4245");
  g.addColorStop(1.0, "#131415");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  function softbox(x, y, w, h, brightness) {
    const sb = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, Math.max(w, h) / 1.4);
    sb.addColorStop(0, `rgba(255,255,255,${brightness})`);
    sb.addColorStop(0.75, `rgba(255,255,255,${brightness * 0.5})`);
    sb.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sb;
    ctx.fillRect(x - w, y - h, w * 3, h * 3);
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, brightness + 0.1)})`;
    ctx.fillRect(x, y, w, h);
  }
  softbox(120, 60, 220, 90, 0.95);
  softbox(640, 100, 300, 60, 0.8);
  softbox(420, 30, 120, 160, 0.7);

  ctx.fillStyle = "rgba(10,12,14,0.85)";
  ctx.fillRect(340, 120, 60, 240);
  ctx.fillRect(880, 90, 80, 280);
  ctx.fillStyle = "rgba(15,18,20,0.6)";
  ctx.fillRect(560, 160, 40, 220);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const envTex = makeStudioEnv();

/* ---------- Steel materials (for the CAD sample re-style) ---------- */
function steelPolished() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xd9dde0, metalness: 1.0, roughness: 0.16,
    clearcoat: 0.6, clearcoatRoughness: 0.22,
    envMap: envTex, envMapIntensity: 1.25, transparent: true
  });
}
function steelMachined() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xc9ced2, metalness: 1.0, roughness: 0.3,
    envMap: envTex, envMapIntensity: 1.1, transparent: true
  });
}
function gunmetal() {
  return new THREE.MeshPhysicalMaterial({
    color: 0x3f464c, metalness: 1.0, roughness: 0.34,
    envMap: envTex, envMapIntensity: 1.0, transparent: true
  });
}

function addLights(scene, s = 1) {
  scene.add(new THREE.AmbientLight(0xffffff, 0.35 * s));
  const key = new THREE.DirectionalLight(0xffffff, 1.4 * s);
  key.position.set(5, 8, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5 * s);
  fill.position.set(-6, 3, -2);
  scene.add(fill);
  const under = new THREE.DirectionalLight(0xdfe8ee, 0.25 * s);
  under.position.set(0, -6, 4);
  scene.add(under);
}

function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}

/* ---------- Soft contact shadow ---------- */
function makeContactShadow(size, opacity) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, `rgba(0,0,0,${opacity})`);
  g.addColorStop(0.55, `rgba(0,0,0,${opacity * 0.35})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size * 0.6),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* ============================================================
   Model loading helpers
   ============================================================ */
const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath("assets/draco/");
loader.setDRACOLoader(draco);

/* Keep the model's own materials (turbofan has proper engine
   materials) but hook them to our studio env + make fade-able. */
function prepOriginalMaterials(root) {
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(m => {
      m.envMap = envTex;
      m.envMapIntensity = 1.0;
      if (typeof m.roughness === "number") m.roughness = Math.max(m.roughness, 0.26);
      m.transparent = true;
      m.needsUpdate = true;
    });
  });
}

/* Re-style CAD sample models as uniform steel. */
function restyleAsSteel(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const col = o.material && o.material.color ? o.material.color : null;
    let mat;
    if (col) {
      const lum = 0.299 * col.r + 0.587 * col.g + 0.114 * col.b;
      mat = lum < 0.22 ? gunmetal() : (lum < 0.5 ? steelMachined() : steelPolished());
    } else {
      mat = steelMachined();
    }
    o.material = mat;
  });
}

function normalize(root, targetSize) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = targetSize / Math.max(size.x, size.y, size.z);
  root.position.sub(center).multiplyScalar(scale);
  root.scale.setScalar(scale);
}

function wrapNormalized(scene3d, targetSize) {
  const wrap = new THREE.Group();
  normalize(scene3d, targetSize);
  wrap.add(scene3d);
  return wrap;
}

/* deep clone with independent materials (so hero & showcase
   can fade separately) */
function cloneWithMaterials(root) {
  const c = root.clone(true);
  c.traverse(o => {
    if (o.isMesh && o.material) {
      o.material = Array.isArray(o.material)
        ? o.material.map(m => m.clone())
        : o.material.clone();
    }
  });
  return c;
}

/* ============================================================
   HERO SCENE — white studio, F110 turbofan
   ============================================================ */
const heroAPI = (function heroScene() {
  const canvas = document.getElementById("heroCanvas");
  if (!canvas) return null;

  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.7, 6.6);
  camera.lookAt(0, -0.1, 0);
  addLights(scene, 1);

  const holder = new THREE.Group();
  holder.rotation.x = 0.25;
  scene.add(holder);

  const shadow = makeContactShadow(5.6, 0.3);
  shadow.position.y = -1.8;
  scene.add(shadow);

  let mouseX = 0, mouseY = 0;
  window.addEventListener("pointermove", e => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    holder.scale.setScalar(w > 820 ? 1 : 0.8);
    camera.updateProjectionMatrix();
  }
  layout();
  window.addEventListener("resize", layout);

  const clock = new THREE.Clock();
  let inView = true;
  new IntersectionObserver(en => { inView = en[en.length - 1].isIntersecting; }).observe(canvas);

  (function animate() {
    requestAnimationFrame(animate);
    if (!inView) return;
    const t = clock.getElapsedTime();
    if (!prefersReduced) {
      holder.rotation.y = t * 0.25;
      holder.rotation.x = 0.25 + Math.sin(t * 0.4) * 0.04 + mouseY * 0.05;
      holder.rotation.z = mouseX * 0.04;
      holder.position.y = Math.sin(t * 0.8) * 0.05;
    }
    renderer.render(scene, camera);
  })();

  return { holder };
})();

/* ============================================================
   SHOWCASE SCENE — dark stage, scroll-driven, 3 real models
   ============================================================ */
(function showcaseScene() {
  const canvas = document.getElementById("showcaseCanvas");
  const section = document.querySelector(".showcase");
  if (!canvas || !section) return;

  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0.3, 6.4);
  addLights(scene, 1.25);

  const parts = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const baseTilt = [0.1, 0.45, 0.25, 0.55];
  const N = parts.length;
  parts.forEach(p => { scene.add(p); p.visible = false; });

  /* Customer GLBs carry no materials: apply steel + crease-aware normals. */
  function applySteel(root, matFor) {
    const meshes = [];
    root.traverse(o => { if (o.isMesh) meshes.push(o); });
    // largest mesh first, so "main part" material mapping is stable
    meshes.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
    meshes.forEach((o, i) => {
      o.geometry = BufferGeometryUtils.toCreasedNormals(o.geometry, Math.PI / 5);
      o.material = matFor(i);
    });
    return root;
  }

  /* ---- Prioritized sequential loading: the hero/first part arrives first,
         the rest follow one by one in scroll order, so first paint is fast. ---- */
  const modelQueue = [
    {
      // hero only: the F110 turbofan on the landing screen
      url: "assets/models/turbofan.glb",
      add(gltf) {
        prepOriginalMaterials(gltf.scene);
        if (heroAPI) heroAPI.holder.add(wrapNormalized(gltf.scene, 5.2));
      }
    },
    {
      url: "assets/models/engine.glb",
      add(gltf) {
        restyleAsSteel(gltf.scene);
        parts[0].add(wrapNormalized(gltf.scene, 3.4));
      }
    },
    {
      url: "assets/models/front-housing.glb",
      add(gltf) {
        applySteel(gltf.scene, () => steelMachined());
        parts[1].add(wrapNormalized(gltf.scene, 3.4));
      }
    },
    {
      url: "assets/models/housing-asm.glb",
      add(gltf) {
        applySteel(gltf.scene, i => (i === 0 ? steelMachined() : steelPolished()));
        parts[2].add(wrapNormalized(gltf.scene, 3.6));
      }
    },
    {
      url: "assets/models/impeller.glb",
      add(gltf) {
        applySteel(gltf.scene, () => steelPolished());
        gltf.scene.traverse(o => { if (o.isMesh) o.geometry.rotateX(-Math.PI / 2); }); // hub axis vertical
        parts[3].add(wrapNormalized(gltf.scene, 3.2));
      }
    },
  ];
  function loadNext(i) {
    if (i >= modelQueue.length) return;
    loader.load(modelQueue[i].url,
      gltf => {
        try { modelQueue[i].add(gltf); }
        catch (e) { console.warn("model setup failed", modelQueue[i].url, e); }
        loadNext(i + 1);
      },
      undefined,
      err => { console.warn("model load failed", modelQueue[i].url, err); loadNext(i + 1); });
  }
  // wait for the page itself (fonts, css, images) to finish before pulling
  // megabytes of models - keeps first paint fast on slow connections
  if (document.readyState === "complete") loadNext(0);
  else window.addEventListener("load", () => loadNext(0));

  function setOpacity(group, v) {
    group.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => { m.opacity = v; });
    });
    group.visible = v > 0.015;
  }

  let dragX = 0, dragY = 0, isDown = false, lastX = 0, lastY = 0;
  canvas.addEventListener("pointerdown", e => { isDown = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener("pointerup", () => { isDown = false; });
  window.addEventListener("pointermove", e => {
    if (!isDown) return;
    dragX += (e.clientX - lastX) * 0.008;
    // touch spins around the vertical axis only - tilting fights page scroll
    if (e.pointerType !== "touch") {
      dragY += (e.clientY - lastY) * 0.005;
      dragY = Math.max(-0.8, Math.min(0.8, dragY));
    }
    lastX = e.clientX; lastY = e.clientY;
  }, { passive: true });

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w > 820 ? 6.4 : 8.6;
    camera.updateProjectionMatrix();
  }
  layout();
  window.addEventListener("resize", layout);

  const captions = document.querySelectorAll(".showcase__caption");
  const dots = document.querySelectorAll(".showcase__dot");
  let currentStep = -1;

  function setStep(s) {
    if (s === currentStep) return;
    currentStep = s;
    captions.forEach(c => c.classList.toggle("active", +c.dataset.step === s));
    dots.forEach(d => d.classList.toggle("active", +d.dataset.step === s));
  }

  const clock = new THREE.Clock();
  let inView = true;
  new IntersectionObserver(en => { inView = en[en.length - 1].isIntersecting; }).observe(section);

  (function animate() {
    requestAnimationFrame(animate);
    if (!inView) return;

    const rect = section.getBoundingClientRect();
    const total = rect.height - window.innerHeight;
    const progress = Math.max(0, Math.min(1, -rect.top / total));

    const seg = progress * N;
    const step = Math.min(N - 1, Math.floor(seg));
    setStep(step);

    const t = clock.getElapsedTime();

    for (let i = 0; i < N; i++) {
      const p = parts[i];
      const local = seg - i;
      let op, scale, yOff;

      // Strictly sequential: a part lives inside local [0,1] only, so the
      // outgoing part is fully faded before the next one starts to appear.
      if (local < 0 || local > 1) { op = 0; scale = 0.6; yOff = -1.5; }
      else if (local < 0.14 && i > 0) {
        const e = local / 0.14;
        op = e; scale = 0.78 + 0.22 * e; yOff = (1 - e) * -1.1;
      } else if (local > 0.86 && i < N - 1) {
        const l = (local - 0.86) / 0.14;
        op = 1 - l; scale = 1 - 0.18 * l; yOff = l * 1.3;
      } else { op = 1; scale = 1; yOff = 0; }

      setOpacity(p, op);
      if (op > 0) {
        const narrow = canvas.clientWidth <= 820;
        p.scale.setScalar(scale * (narrow ? 0.84 : 1.12));
        p.position.x = canvas.clientWidth > 1000 ? 0.9 : 0;
        // on phones, lift the part above the caption block
        p.position.y = yOff + (narrow ? 0.7 : 0) + Math.sin(t * 0.9 + i) * 0.05;
        const spin = prefersReduced ? 0 : t * 0.25;
        // rotation comes only from the slow auto-spin and the user's own drag;
        // page scroll never turns the model (felt twitchy on mobile)
        p.rotation.y = spin + dragX;
        p.rotation.x = baseTilt[i] + dragY * (i === 1 ? 0.6 : 1);
      }
    }

    renderer.render(scene, camera);
  })();
})();
