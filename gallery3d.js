import * as THREE from './three_js/three.module.min.js';
import { GLTFLoader } from './three_js/GLTFLoader.js';
import { OrbitControls } from './three_js/OrbitControls.js';

const BASE_URL = new URL('./', import.meta.url).href;
const DEFAULT_VIEW_DIR = new THREE.Vector3(-0.35, 0.25, -1).normalize();
const FIT_PADDING = 1.15;
const MIN_ZOOM_MULT = 0.25;
const MAX_ZOOM_MULT = 4.0;
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const IS_COARSE = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

function applyOrbitState(card, enabled) {
  card.orbitEnabled = Boolean(enabled);
  if (card.controls) card.controls.enabled = card.orbitEnabled;
  if (card.renderer && card.renderer.domElement) {
    card.renderer.domElement.style.touchAction = card.orbitEnabled ? 'none' : 'pan-y';
  }
  if (card.orbitBtn) {
    card.orbitBtn.setAttribute('aria-pressed', String(card.orbitEnabled));
    card.orbitBtn.classList.toggle('active', card.orbitEnabled);
    card.orbitBtn.textContent = card.orbitEnabled ? 'LOCK' : 'ORBIT';
  }
}

const wireframeMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  wireframe: true,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
  toneMapped: false,
});

const loader = new GLTFLoader();
loader.setCrossOrigin('anonymous');

const cards = [];
const clock = new THREE.Clock();
let rafRunning = false;

function toUnlit(material) {
  if (Array.isArray(material)) {
    return material.map(toUnlit);
  }
  return new THREE.MeshBasicMaterial({
    color: material.color ? material.color.clone() : new THREE.Color(0xffffff),
    map: material.map || null,
    alphaMap: material.alphaMap || null,
    transparent: material.transparent,
    opacity: material.opacity,
    alphaTest: material.alphaTest,
    side: material.side,
    vertexColors: material.vertexColors,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function computeExactBounds(meshes) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const obj of meshes) {
    if (obj.isSkinnedMesh && obj.skeleton) {
      obj.skeleton.update();
    }
    const pos = obj.geometry && obj.geometry.attributes && obj.geometry.attributes.position;
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      if (typeof obj.getVertexPosition === 'function') {
        obj.getVertexPosition(i, v);
      } else {
        v.fromBufferAttribute(pos, i);
      }
      v.applyMatrix4(obj.matrixWorld);
      box.expandByPoint(v);
    }
  }
  return box;
}

function getFitDistance(card, viewDir) {
  const aspect = card.width / Math.max(card.height, 1);
  const vFov = THREE.MathUtils.degToRad(card.camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

  const right = new THREE.Vector3().crossVectors(WORLD_UP, viewDir);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  const up = new THREE.Vector3().crossVectors(viewDir, right).normalize();

  const hs = card.modelHalfSize;
  const projX = Math.abs(right.x) * hs.x + Math.abs(right.y) * hs.y + Math.abs(right.z) * hs.z;
  const projY = Math.abs(up.x) * hs.x + Math.abs(up.y) * hs.y + Math.abs(up.z) * hs.z;
  const projZ = Math.abs(viewDir.x) * hs.x + Math.abs(viewDir.y) * hs.y + Math.abs(viewDir.z) * hs.z;

  const distV = projY / Math.tan(vFov / 2);
  const distH = projX / Math.tan(hFov / 2);

  return Math.max(distV, distH) * FIT_PADDING + projZ;
}

function fitCamera(card, initial = false) {
  if (!card.loaded || !card.camera || !card.controls || card.width < 2 || card.height < 2) {
    return;
  }

  let dir;
  let fitDistance;
  if (initial || !card.lastFitDistance) {
    dir = DEFAULT_VIEW_DIR.clone();
    fitDistance = getFitDistance(card, dir);
    card.controls.target.copy(card.modelCenter);
    card.camera.position.copy(card.modelCenter).addScaledVector(dir, fitDistance);
  } else {
    const offset = card.camera.position.clone().sub(card.controls.target);
    const currentDist = offset.length();
    const zoomRatio = currentDist / card.lastFitDistance;
    dir = currentDist > 0 ? offset.normalize() : DEFAULT_VIEW_DIR.clone();
    fitDistance = getFitDistance(card, dir);
    card.controls.target.copy(card.modelCenter);
    card.camera.position.copy(card.modelCenter).addScaledVector(dir, fitDistance * zoomRatio);
  }

  card.camera.aspect = card.width / Math.max(card.height, 1);
  card.controls.minDistance = fitDistance * MIN_ZOOM_MULT;
  card.controls.maxDistance = fitDistance * MAX_ZOOM_MULT;
  card.camera.near = Math.max(card.modelRadius * 0.001, 0.001);
  card.camera.far = Math.max(fitDistance * 20, 1000);
  card.camera.updateProjectionMatrix();

  card.lastFitDistance = fitDistance;
  card.controls.update();
}

function ensureRenderer(card) {
  if (card.renderer || card.width < 2 || card.height < 2) return;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
  renderer.setClearColor(0xffffff, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(card.width, card.height, false);
  renderer.domElement.className = 'm3d-canvas';

  card.stage.insertBefore(renderer.domElement, card.stage.firstChild);

  const camera = new THREE.PerspectiveCamera(45, card.width / Math.max(card.height, 1), 0.01, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;

  card.renderer = renderer;
  card.camera = camera;
  card.controls = controls;
  applyOrbitState(card, card.orbitEnabled);

  if (card.loaded) {
    fitCamera(card, true);
    card.renderer.render(card.scene, card.camera);
  }
}

function resizeCard(card, width, height) {
  card.width = Math.floor(width);
  card.height = Math.floor(height);
  if (card.width < 2 || card.height < 2) return;

  if (!card.renderer) {
    ensureRenderer(card);
    return;
  }

  card.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  card.renderer.setSize(card.width, card.height, false);
  fitCamera(card, !card.lastFitDistance);
}

const resizeObserver = typeof ResizeObserver !== 'undefined'
  ? new ResizeObserver((entries) => {
      for (const entry of entries) {
        const card = entry.target.__m3dCard;
        if (!card) continue;
        resizeCard(card, entry.contentRect.width, entry.contentRect.height);
      }
    })
  : null;

const intersectionObserver = typeof IntersectionObserver !== 'undefined'
  ? new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const card = entry.target.__m3dCard;
        if (!card) continue;
        card.inView = entry.isIntersecting;
      }
    }, { rootMargin: '120px' })
  : null;

function initStage(stage) {
  if (stage.dataset.m3dInit === '1') return;
  const rawModel = (stage.getAttribute('data-model') || '').trim();
  if (!/^[a-zA-Z0-9._-]+\.glb$/.test(rawModel)) return;
  stage.dataset.m3dInit = '1';

  const loaderEl = document.createElement('div');
  loaderEl.className = 'm3d-loader';
  const labelEl = document.createElement('div');
  labelEl.className = 'm3d-label';
  labelEl.textContent = 'LOADING...';
  const trackEl = document.createElement('div');
  trackEl.className = 'm3d-track';
  const barEl = document.createElement('div');
  barEl.className = 'm3d-bar indeterminate';
  trackEl.appendChild(barEl);
  loaderEl.appendChild(labelEl);
  loaderEl.appendChild(trackEl);

  const trisEl = document.createElement('div');
  trisEl.className = 'm3d-tris';

  const wireBtn = document.createElement('button');
  wireBtn.className = 'm3d-wire';
  wireBtn.type = 'button';
  wireBtn.setAttribute('aria-pressed', 'false');
  wireBtn.textContent = 'WIRE';

  stage.appendChild(loaderEl);
  stage.appendChild(trisEl);
  stage.appendChild(wireBtn);

  let orbitBtn = null;
  if (IS_COARSE) {
    orbitBtn = document.createElement('button');
    orbitBtn.className = 'm3d-orbit';
    orbitBtn.type = 'button';
    orbitBtn.setAttribute('aria-pressed', 'false');
    orbitBtn.textContent = 'ORBIT';
    stage.appendChild(orbitBtn);
  }

  const card = {
    stage,
    modelFile: rawModel,
    scene: new THREE.Scene(),
    renderer: null,
    camera: null,
    controls: null,
    mixer: null,
    modelCenter: new THREE.Vector3(),
    modelHalfSize: new THREE.Vector3(0.5, 0.5, 0.5),
    modelRadius: 1,
    lastFitDistance: null,
    wireframeEnabled: false,
    wireframeOverlays: [],
    orbitEnabled: !IS_COARSE,
    orbitBtn,
    width: 0,
    height: 0,
    loaded: false,
    inView: true,
    loaderEl,
    labelEl,
    barEl,
    trisEl,
  };

  stage.__m3dCard = card;
  cards.push(card);

  if (orbitBtn) {
    orbitBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    orbitBtn.addEventListener('wheel', (e) => e.stopPropagation());
    orbitBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !card.orbitEnabled;
      if (next) {
        for (let i = 0; i < cards.length; i++) {
          if (cards[i] !== card && cards[i].orbitEnabled) applyOrbitState(cards[i], false);
        }
      }
      applyOrbitState(card, next);
    });
  }

  wireBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  wireBtn.addEventListener('wheel', (e) => e.stopPropagation());
  wireBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    card.wireframeEnabled = !card.wireframeEnabled;
    wireBtn.setAttribute('aria-pressed', String(card.wireframeEnabled));
    wireBtn.classList.toggle('active', card.wireframeEnabled);
    for (const overlay of card.wireframeOverlays) {
      overlay.visible = card.wireframeEnabled;
    }
  });

  if (resizeObserver) resizeObserver.observe(stage);
  if (intersectionObserver) intersectionObserver.observe(stage);

  const rect = stage.getBoundingClientRect();
  if (rect.width >= 2 && rect.height >= 2) {
    resizeCard(card, rect.width, rect.height);
  }

  loader.load(
    `${BASE_URL}${rawModel}`,
    (gltf) => {
      const model = gltf.scene;
      const meshes = [];
      model.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          meshes.push(obj);
        }
      });

      let triCount = 0;
      for (const obj of meshes) {
        const geom = obj.geometry;
        if (geom) {
          const count = geom.index
            ? geom.index.count
            : (geom.attributes.position ? geom.attributes.position.count : 0);
          triCount += Math.floor(count / 3);
        }
      }
      card.trisEl.textContent = `TRIS: ${triCount.toLocaleString()}`;
      card.trisEl.classList.add('ready');

      for (const obj of meshes) {
        obj.material = toUnlit(obj.material);

        let overlay;
        if (obj.isSkinnedMesh) {
          overlay = new THREE.SkinnedMesh(obj.geometry, wireframeMaterial);
          overlay.bind(obj.skeleton, obj.bindMatrix);
        } else {
          overlay = new THREE.Mesh(obj.geometry, wireframeMaterial);
        }

        if (obj.morphTargetInfluences) {
          overlay.morphTargetInfluences = obj.morphTargetInfluences;
        }

        overlay.frustumCulled = obj.frustumCulled;
        overlay.renderOrder = 1;
        overlay.visible = card.wireframeEnabled;

        obj.add(overlay);
        card.wireframeOverlays.push(overlay);
      }

      const yawDegAttr = parseFloat(stage.getAttribute('data-yaw') || '');
      const yawDeg = Number.isFinite(yawDegAttr)
        ? yawDegAttr
        : (rawModel === 'base_mesh.glb' ? 180 : 0);
      if (yawDeg) {
        model.rotation.y += THREE.MathUtils.degToRad(yawDeg);
      }

      card.scene.add(model);

      if (gltf.animations && gltf.animations.length > 0) {
        card.mixer = new THREE.AnimationMixer(model);
        gltf.animations.forEach((clip) => {
          card.mixer.clipAction(clip).play();
        });
        card.mixer.update(0);
      }

      model.updateMatrixWorld(true);
      const box = computeExactBounds(meshes);
      if (!box.isEmpty()) {
        box.getCenter(card.modelCenter);
        box.getSize(card.modelHalfSize).multiplyScalar(0.5);
      }
      card.modelRadius = card.modelHalfSize.length() || 1;
      card.loaded = true;

      card.barEl.classList.remove('indeterminate');
      card.barEl.style.width = '100%';
      card.labelEl.textContent = 'LOADING 100%';
      card.loaderEl.classList.add('hidden');

      if (card.renderer) {
        fitCamera(card, true);
        card.renderer.render(card.scene, card.camera);
      }
    },
    (xhr) => {
      if (xhr.lengthComputable && xhr.total > 0) {
        const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
        card.barEl.classList.remove('indeterminate');
        card.barEl.style.width = `${pct}%`;
        card.labelEl.textContent = `LOADING ${pct}%`;
      }
    },
    (error) => {
      console.error(`Failed to load ${rawModel}:`, error);
      card.barEl.classList.remove('indeterminate');
      card.loaderEl.classList.add('error');
      card.labelEl.textContent = 'LOAD ERROR';
    }
  );
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.1);
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card.loaded || !card.renderer || !card.inView || card.width < 2 || card.height < 2) {
      continue;
    }
    if (card.mixer) card.mixer.update(delta);
    card.controls.update();
    card.renderer.render(card.scene, card.camera);
  }
}

function initAllStages() {
  const stages = document.querySelectorAll('.model-stage[data-model]');
  for (let i = 0; i < stages.length; i++) {
    initStage(stages[i]);
  }
  if (!rafRunning) {
    rafRunning = true;
    animate();
  }
}

initAllStages();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAllStages);
}
window.addEventListener('load', initAllStages);
window.addEventListener('hashchange', () => {
  setTimeout(() => {
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].stage.getBoundingClientRect();
      if (rect.width >= 2 && rect.height >= 2) {
        resizeCard(cards[i], rect.width, rect.height);
      }
    }
  }, 60);
});
