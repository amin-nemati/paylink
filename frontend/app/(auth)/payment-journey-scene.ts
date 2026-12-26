import {
  AmbientLight, CatmullRomCurve3, Color, DirectionalLight, ExtrudeGeometry,
  Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera,
  Scene, Shape, SphereGeometry, Vector3, WebGLRenderer,
  type BufferGeometry, type Material,
} from "three";

const duration = 8400;
const pauseDuration = 2000;

function roundedRectangle(width: number, height: number, radius: number) {
  const x = width / 2;
  const y = height / 2;
  const shape = new Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  return shape;
}

export function mountPaymentJourney(host: HTMLElement) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;

  const renderer = new WebGLRenderer({ canvas, context });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.className = "absolute inset-0 size-full";

  const scene = new Scene();
  const camera = new OrthographicCamera(-6, 6, 3, -3, 0.1, 30);
  camera.position.z = 16;
  scene.add(new AmbientLight(0xc8dbff, 2));
  const keyLight = new DirectionalLight(0xf4f8ff, 3);
  keyLight.position.set(-4, 6, 8);
  scene.add(keyLight);

  const brand = new Color(getComputedStyle(host).getPropertyValue("--brand-600").trim());
  const mint = new Color(0x66ecc3);
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();

  function addMesh(parent: Group | Scene, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
    geometries.add(geometry);
    materials.add(material);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function surface(color: Color | number, metalness = 0.15) {
    return new MeshStandardMaterial({ color, metalness, roughness: 0.34 });
  }

  function slab(parent: Group, width: number, height: number, depth: number, radius: number, material: Material, x = 0, y = 0, z = 0) {
    const geometry = new ExtrudeGeometry(roundedRectangle(width, height, radius), {
      depth, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 6,
    });
    return addMesh(parent, geometry, material, x, y, z);
  }

  const link = new Group();
  link.position.set(3.47, 0.5, 0);
  slab(link, 2.26, 2.16, 0.22, 0.38, surface(0x203e79));
  slab(link, 1.98, 1.88, 0.04, 0.3, surface(brand.clone().multiplyScalar(0.42)), 0, 0, 0.23);
  const ringOutline = roundedRectangle(1.05, 0.62, 0.29);
  ringOutline.holes.push(roundedRectangle(0.76, 0.33, 0.15));
  const ring = new ExtrudeGeometry(ringOutline, {
    depth: 0.11, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 8,
  });
  const chain = new Group();
  chain.position.z = 0.36;
  chain.rotation.z = Math.PI / 4;
  addMesh(chain, ring, surface(0xc4d8ff, 0.45), -0.32);
  addMesh(chain, ring, surface(brand, 0.22), 0.32, 0, 0.12);
  link.add(chain);

  const payment = new Group();
  payment.position.set(0, 0.2, 0.28);
  slab(payment, 3.04, 1.98, 0.24, 0.26, surface(brand));
  slab(payment, 2.91, 1.83, 0.025, 0.19, surface(brand.clone().lerp(new Color(0xa6c4ff), 0.14)), 0, 0, 0.24);
  const cardDetails = new MeshBasicMaterial({ color: 0xe2edff });
  slab(payment, 0.55, 0.42, 0.02, 0.085, surface(0xf1d6a0), 0.86, 0.36, 0.31);
  slab(payment, 1.2, 0.08, 0.02, 0.04, cardDetails, 0.54, -0.42, 0.3);
  slab(payment, 0.69, 0.08, 0.02, 0.04, cardDetails, 0.79, -0.63, 0.3);
  const cardMark = new SphereGeometry(0.17, 14, 10);
  addMesh(payment, cardMark, surface(0x5876e8), -0.89, 0.49, 0.29).scale.z = 0.25;
  addMesh(payment, cardMark, surface(0x98baff), -1.08, 0.49, 0.29).scale.z = 0.25;

  const receipt = new Group();
  receipt.position.set(-3.42, 0.65, 0);
  slab(receipt, 1.82, 2.58, 0.2, 0.22, surface(0xc9d9f9));
  const ink = new MeshBasicMaterial({ color: 0x637fac });
  slab(receipt, 0.94, 0.1, 0.015, 0.045, ink, 0.12, 0.7, 0.23);
  slab(receipt, 1.16, 0.08, 0.015, 0.04, ink, 0, 0.35, 0.23);
  slab(receipt, 0.8, 0.08, 0.015, 0.04, ink, 0.18, 0.1, 0.23);
  const badge = new Group();
  badge.position.set(-0.49, -0.64, 0.31);
  addMesh(badge, new SphereGeometry(0.46, 26, 16), surface(mint)).scale.z = 0.32;
  const check = new MeshBasicMaterial({ color: 0x173b40 });
  slab(badge, 0.21, 0.05, 0.01, 0.025, check, -0.11, -0.02, 0.16).rotation.z = -0.7;
  slab(badge, 0.36, 0.05, 0.01, 0.025, check, 0.07, 0.038, 0.16).rotation.z = 0.84;
  receipt.add(badge);
  scene.add(link, payment, receipt);

  const track = new CatmullRomCurve3([
    new Vector3(3.43, -1.36, -0.25),
    new Vector3(1.72, -1.88, -0.25),
    new Vector3(0, -1.7, -0.25),
    new Vector3(-1.75, -1.95, -0.25),
    new Vector3(-3.42, -1.38, -0.25),
  ]);
  const inactive = new MeshBasicMaterial({ color: 0x4c6b9f });
  const active = new MeshBasicMaterial({ color: 0x92beff });
  materials.add(active);
  const dot = new SphereGeometry(0.045, 10, 8);
  const dots = track.getPoints(36).map((position, index) => {
    const marker = addMesh(scene, dot, inactive, position.x, position.y, position.z);
    if (index % 18 === 0) marker.scale.setScalar(2.2);
    return marker;
  });
  const pulse = addMesh(scene, new SphereGeometry(0.12, 18, 12), new MeshBasicMaterial({ color: 0xd7e9ff }));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let animation = 0;
  let lastFrame: number | undefined;
  let elapsed = 0;
  let progress = 0;
  let sized = false;
  let lost = false;

  function render() {
    const still = reducedMotion.matches;
    const phase = progress * 2 * Math.PI;
    const linkLift = still ? 0 : Math.sin(phase);
    const cardLift = still ? 0 : Math.sin(phase - 1);
    const receiptLift = still ? 0 : Math.sin(phase - 2);
    link.position.y = 0.5 + linkLift * 0.18;
    payment.position.y = 0.2 + cardLift * 0.22;
    receipt.position.y = 0.65 + receiptLift * 0.18;
    link.rotation.set(-0.24, -0.31 + linkLift * 0.11, -0.12);
    payment.rotation.set(-0.22 + cardLift * 0.07, 0.2 - cardLift * 0.14, -0.13);
    receipt.rotation.set(-0.12, 0.34 - receiptLift * 0.09, 0.16);

    const traveled = still ? 1 : MathUtils.clamp((progress - 0.06) / 0.58, 0, 1);
    const reset = still ? 0 : MathUtils.smoothstep(progress, 0.82, 0.99);
    dots.forEach((marker, index) => {
      const position = index / (dots.length - 1);
      marker.material = still || (traveled > 0 && reset < 1 && position >= reset && position <= traveled)
        ? active
        : inactive;
    });
    pulse.position.copy(track.getPointAt(traveled));
    const pulseSize = MathUtils.smoothstep(progress, 0.06, 0.13) * (1 - MathUtils.smoothstep(progress, 0.59, 0.66));
    pulse.visible = !still && pulseSize > 0;
    pulse.scale.setScalar(pulseSize);
    badge.scale.setScalar(still ? 1 : MathUtils.smoothstep(progress, 0.58, 0.71) * (1 - reset));
    renderer.render(scene, camera);
  }

  function step(now: number) {
    if (lastFrame !== undefined) elapsed += Math.min(now - lastFrame, 100);
    lastFrame = now;
    const nextProgress = Math.min((elapsed % (duration + pauseDuration)) / duration, 1);
    if (nextProgress !== progress) {
      if (nextProgress === 1 || progress === 1) {
        host.dataset.journey = nextProgress === 1 ? "intermission" : "playing";
      }
      progress = nextProgress;
      render();
    }
    animation = requestAnimationFrame(step);
  }

  function syncPlayback() {
    cancelAnimationFrame(animation);
    lastFrame = undefined;
    if (!sized || lost) return;
    render();
    host.dataset.journey = reducedMotion.matches ? "complete" : progress === 1 ? "intermission" : "playing";
    if (!reducedMotion.matches) animation = requestAnimationFrame(step);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (lost || width < 1 || height < 1) return;
    const aspect = width / height;
    const halfWidth = Math.max(5.4, aspect * 2.65);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfWidth / aspect;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (sized) {
      render();
      return;
    }
    sized = true;
    syncPlayback();
  }

  function showFallback() {
    lost = true;
    cancelAnimationFrame(animation);
    delete host.dataset.journey;
  }

  const observer = new ResizeObserver(resize);
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  canvas.addEventListener("webglcontextlost", showFallback);
  observer.observe(host);
  reducedMotion.addEventListener("change", syncPlayback);
  resize();

  return () => {
    observer.disconnect();
    reducedMotion.removeEventListener("change", syncPlayback);
    showFallback();
    canvas.removeEventListener("webglcontextlost", showFallback);
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
}
