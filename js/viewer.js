import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const CAMERA_PRESETS = {
  iso: new THREE.Vector3(2.45, 1.75, 2.75),
  front: new THREE.Vector3(0, 0.28, 3.65),
  top: new THREE.Vector3(0, 3.75, 0.01),
  side: new THREE.Vector3(3.65, 0.35, 0.01),
  bottom: new THREE.Vector3(0.4, -3.55, 0.9),
};

export class HardwareViewer {
  constructor(containerEl, canvasEl) {
    this.container = containerEl;
    this.canvas = canvasEl;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
    this.camera.position.copy(CAMERA_PRESETS.iso);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    // Studio PBR environment reflections (makes gold pins, brushed metal, platters gleam)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Studio 3-point lighting + subtle cyber rim accents
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(4, 6, 5);
    this.scene.add(keyLight);

    const purpleRim = new THREE.DirectionalLight(0x8b5cf6, 1.35);
    purpleRim.position.set(-5, 2.5, -4);
    this.scene.add(purpleRim);

    const cyanFill = new THREE.DirectionalLight(0x38bdf8, 0.95);
    cyanFill.position.set(4, -2, -3);
    this.scene.add(cyanFill);

    // Subtle futuristic studio pedestal ring & grid
    this.pedestalGroup = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.48, 1.54, 64),
      new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    this.pedestalGroup.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.075, 64),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    this.pedestalGroup.add(innerRing);

    const polarGrid = new THREE.PolarGridHelper(1.5, 8, 4, 48, 0x3b82f6, 0x1e293b);
    polarGrid.material.transparent = true;
    polarGrid.material.opacity = 0.22;
    this.pedestalGroup.add(polarGrid);
    this.pedestalGroup.position.y = -0.85;
    this.scene.add(this.pedestalGroup);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.45;
    this.controls.maxDistance = 7.2;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.6;

    // Cancel camera tween if user grabs the model
    this.controls.addEventListener('start', () => {
      this.cameraAnim = null;
    });

    // Loader & Asset Cache
    this.loader = new GLTFLoader();
    this.modelCache = new Map();
    this.currentGroup = null;
    this.loadToken = 0;

    // Smooth camera animation state
    this.cameraAnim = null;

    // Resize handling
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();

    // Start render loop
    this.clock = new THREE.Clock();
    this._animate = this._animate.bind(this);
    this._rafId = requestAnimationFrame(this._animate);
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _animate() {
    this._rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(this.clock.getDelta(), 0.1);

    if (this.cameraAnim) {
      this.cameraAnim.elapsed += dt;
      const t = Math.min(this.cameraAnim.elapsed / this.cameraAnim.duration, 1);
      // Cubic ease-out
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.cameraAnim.fromPos, this.cameraAnim.toPos, ease);
      this.controls.target.lerpVectors(this.cameraAnim.fromTarget, this.cameraAnim.toTarget, ease);
      if (t >= 1) this.cameraAnim = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = Boolean(enabled);
  }

  setAngle(presetName = 'iso', duration = 0.42) {
    const base = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.iso;
    // Preserve current zoom distance if user zoomed, or reset gently on 'iso'
    const targetPos = base.clone();
    if (presetName !== 'iso') {
      const currDist = this.camera.position.distanceTo(this.controls.target);
      const clampedDist = THREE.MathUtils.clamp(currDist, 2.2, 5.2);
      targetPos.normalize().multiplyScalar(clampedDist);
    }

    this.cameraAnim = {
      elapsed: 0,
      duration,
      fromPos: this.camera.position.clone(),
      toPos: targetPos,
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(0, 0, 0),
    };
  }

  zoomBy(factor) {
    const dir = this.camera.position.clone().sub(this.controls.target);
    const currDist = dir.length();
    const nextDist = THREE.MathUtils.clamp(currDist * factor, this.controls.minDistance, this.controls.maxDistance);
    dir.normalize().multiplyScalar(nextDist);

    this.cameraAnim = {
      elapsed: 0,
      duration: 0.22,
      fromPos: this.camera.position.clone(),
      toPos: this.controls.target.clone().add(dir),
      fromTarget: this.controls.target.clone(),
      toTarget: this.controls.target.clone(),
    };
  }

  preload(paths) {
    paths.forEach((p) => {
      if (!this.modelCache.has(p)) {
        this.loader.load(
          p,
          (gltf) => {
            if (!this.modelCache.has(p)) {
              this.modelCache.set(p, gltf.scene);
            }
          },
          undefined,
          () => {}
        );
      }
    });
  }

  async loadModel(modelPath, defaultAngle = 'iso') {
    const token = ++this.loadToken;

    let templateScene = this.modelCache.get(modelPath);
    if (!templateScene) {
      templateScene = await new Promise((resolve, reject) => {
        this.loader.load(
          modelPath,
          (gltf) => {
            this.modelCache.set(modelPath, gltf.scene);
            resolve(gltf.scene);
          },
          undefined,
          (err) => reject(err)
        );
      });
    }

    // Ignore stale load if user switched questions or exited
    if (token !== this.loadToken) return false;

    this._clearCurrentModel();

    const instance = templateScene.clone(true);

    // Normalize scale & center at origin
    const rawBox = new THREE.Box3().setFromObject(instance);
    const size = rawBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetSpan = 2.55;
    const scaleFactor = targetSpan / maxDim;

    instance.scale.setScalar(scaleFactor);
    instance.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(instance);
    const center = scaledBox.getCenter(new THREE.Vector3());
    instance.position.sub(center);

    const wrapper = new THREE.Group();
    wrapper.add(instance);
    this.scene.add(wrapper);
    this.currentGroup = wrapper;

    // Adjust studio pedestal right underneath the normalized model
    const finalBox = new THREE.Box3().setFromObject(wrapper);
    this.pedestalGroup.position.y = Math.min(finalBox.min.y - 0.22, -0.48);

    // Snap camera smoothly to default viewing angle
    this.resize();
    this.setAngle(defaultAngle, 0.35);

    return true;
  }

  _clearCurrentModel() {
    if (!this.currentGroup) return;
    this.scene.remove(this.currentGroup);
    // Do not dispose shared geometries/materials because templateScene is cached in modelCache
    this.currentGroup = null;
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    this.resizeObserver.disconnect();
    this._clearCurrentModel();
    this.envRT?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
