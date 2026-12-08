// 3D stem and lily, drawn with three.js on a transparent layer.
// Reads `bloom` (0 to 1) from script.js.
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.domElement.id = 'three';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const sun = new THREE.DirectionalLight(0xfff0e0, 0.85);
sun.position.set(3, 5, 6);
scene.add(sun);
const bouquet = new THREE.Group();
scene.add(bouquet);

// seeded random, so the bouquet looks the same every time
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const solid = options => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.65, ...options });

// petal colours: golden throat to magenta to crimson, with veins and freckles
const petalMat = solid({ vertexColors: true, emissive: 0x220008 });
const gold = new THREE.Color(0xffc12e), magenta = new THREE.Color(0xe0156f), crimson = new THREE.Color(0x990030);
const COLS = 12, ROWS = 24;

function makePetal(flower, angle, length, width) {
  const geo = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
  const colours = [];
  for (let row = 0; row <= ROWS; row++) {
    for (let col = 0; col <= COLS; col++) {
      const u = row / ROWS, v = col / COLS * 2 - 1;
      const c = gold.clone().lerp(magenta, ease((u - 0.1) * 1.8)).lerp(crimson, clamp((u - 0.6) * 2));
      if (col % 2) c.multiplyScalar(0.82);                      // radial veins
      if (u < 0.55 && random() < 0.12) c.multiplyScalar(0.55);  // freckles
      if (Math.abs(v) < 0.1) c.lerp(gold, 0.6 * (1 - u));       // centre rib
      colours.push(c.r, c.g, c.b);
    }
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const holder = new THREE.Group();
  holder.rotation.y = angle;
  holder.add(new THREE.Mesh(geo, petalMat));
  flower.add(holder);
  return { geo, length, width };
}

// closed bud when open = 0, cupped then curled back when open = 1
function shapePetal(p, open) {
  const pos = p.geo.attributes.position;
  let y = 0, z = 0;
  for (let row = 0; row <= ROWS; row++) {
    const u = row / ROWS;
    const lean = 0.06 + open * (0.4 + 1.6 * u * u);
    if (row) { y += Math.cos(lean) * p.length / ROWS; z += Math.sin(lean) * p.length / ROWS; }
    const half = p.width * Math.sin(Math.PI * Math.pow(u, 0.75)) + 0.012;
    for (let col = 0; col <= COLS; col++) {
      const v = col / COLS * 2 - 1;
      const ruffle = Math.sin(u * 22) * 0.025 * Math.abs(v) * open;
      pos.setXYZ(row * (COLS + 1) + col, v * half, y + v * v * half * 0.35, z - v * v * half * 0.3 + ruffle);
    }
  }
  pos.needsUpdate = true;
  p.geo.computeVertexNormals();
}

const stemMat = solid({ color: 0x3f8f3a, emissive: 0x0c2a0c });
const antherMat = solid({ color: 0x8a3b00, emissive: 0x552200 });
const filamentMat = solid({ color: 0xffe08a, emissive: 0x443300 });

function makeLeaf(position, turn) {
  const geo = new THREE.PlaneGeometry(0.5, 2, 4, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), u = pos.getY(i) / 2 + 0.5;
    pos.setXYZ(i, x * Math.sin(Math.PI * u), u * 2, u * u * 0.8 + Math.abs(x) * 0.5);
  }
  geo.computeVertexNormals();
  const leaf = new THREE.Mesh(geo, stemMat);
  leaf.position.copy(position);
  leaf.rotation.set(0, turn, -0.6 * Math.sign(turn));
  bouquet.add(leaf);
  return leaf;
}

// x, y, z of each head, size, how far it opens, start delay
const blooms = [
  [0, 1.2, 0.4, 1, 1, 0],
  [-2, 0.1, -0.5, 0.75, 0.9, 0.12],
  [1.9, 0.5, -0.3, 0.8, 0.75, 0.2],
  [1.1, -1.5, 0.8, 0.45, 0.3, 0.25]  // small side bud
].map(([x, y, z, size, maxOpen, delay], n) => {
  const curve = new THREE.QuadraticBezierCurve3(V(0, -5.5, 0), V(x * 0.15, y - 2.5, z), V(x, y, z));
  const stem = new THREE.TubeGeometry(curve, 60, 0.07, 8, false);
  bouquet.add(new THREE.Mesh(stem, stemMat));

  const flower = new THREE.Group();
  flower.position.set(x, y, z);
  flower.rotation.set(0.75, 0, -x * 0.25);
  bouquet.add(flower);
  const petals = [];
  for (let i = 0; i < 6; i++) {
    petals.push(makePetal(flower, i * Math.PI / 3 + n, i % 2 ? 1.7 : 1.95, i % 2 ? 0.5 : 0.38));
  }
  const stamens = new THREE.Group();
  flower.add(stamens);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + 0.5;
    const path = new THREE.QuadraticBezierCurve3(V(0, 0, 0), V(Math.cos(a) * 0.1, 0.9, Math.sin(a) * 0.1),
      V(Math.cos(a) * 0.55, 1.4, Math.sin(a) * 0.55));
    stamens.add(new THREE.Mesh(new THREE.TubeGeometry(path, 16, 0.016, 5), filamentMat));
    const anther = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), antherMat);
    anther.position.copy(path.v2);
    anther.scale.y = 1.8;
    stamens.add(anther);
  }
  const leaf = n < 3 ? makeLeaf(curve.getPoint(0.4), n === 1 ? -1.2 : 1.2 + n) : null;
  return { stem, flower, petals, stamens, leaf, size, maxOpen, delay };
});

// soft drifting particles
const dots = new Float32Array(240 * 3);
for (let i = 0; i < dots.length; i += 3) dots.set([(random() - 0.5) * 9, (random() - 0.5) * 8, (random() - 0.5) * 4], i);
const dotGeo = new THREE.BufferGeometry();
dotGeo.setAttribute('position', new THREE.BufferAttribute(dots, 3));
const dust = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: 0xffb36b, size: 0.035, transparent: true }));
scene.add(dust);

function resize3d() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.position.set(0, 0, Math.max(11, 9.5 / camera.aspect));
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize3d);
resize3d();

function render3d(now) {
  const t = now / 1000;
  bouquet.visible = bloom > 0;
  for (const b of blooms) {
    const local = clamp((bloom - b.delay) / (1 - b.delay));
    const grow = clamp(local / 0.5);
    const open = ease((local - 0.45) / 0.55) * b.maxOpen;
    b.stem.setDrawRange(0, Math.floor(grow * 60) * 48);
    const head = clamp((grow - 0.85) / 0.15);
    b.flower.visible = head > 0;
    b.flower.scale.setScalar(b.size * head * (0.6 + 0.4 * open));
    b.stamens.scale.setScalar(Math.max(0.01, open));
    if (b.leaf) b.leaf.scale.setScalar(Math.max(0.01, clamp((grow - 0.4) * 2.5)));
    const breathe = Math.sin(t * 1.5 + b.delay * 20) * 0.025;
    b.petals.forEach(p => shapePetal(p, Math.max(0, open + breathe * open)));
  }
  bouquet.rotation.y = Math.sin(t * 0.4) * 0.45;
  bouquet.rotation.z = Math.sin(t * 0.9) * 0.015;
  dust.rotation.y = t * 0.05;
  dust.material.opacity = bloom * 0.7;
  renderer.render(scene, camera);
  requestAnimationFrame(render3d);
}
requestAnimationFrame(render3d);
