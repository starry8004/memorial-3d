// 빈소 3D 공간 구성 — 배치 값은 모두 layout.js에서 읽습니다.
import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { CONTENT } from './content.js';
import * as TX from './textures.js';
import { Smoke } from './smoke.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildSpace } from './space.js';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// 재질 (공유)
const M = {
  black: new THREE.MeshLambertMaterial({ color: 0x101010 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.35, metalness: 0.2 }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.55 }),
  whiteCloth: new THREE.MeshLambertMaterial({ color: 0xe9e6df }),
  brass: new THREE.MeshStandardMaterial({ color: 0xa8843f, roughness: 0.35, metalness: 0.8 }),
  ash: new THREE.MeshLambertMaterial({ color: 0xb9b1a2 }),
  candle: new THREE.MeshLambertMaterial({ color: 0xf3efe6 }),
  incense: new THREE.MeshLambertMaterial({ color: 0x5a3b26 }),
  ember: new THREE.MeshBasicMaterial({ color: 0xff5a1f }),
  stem: new THREE.MeshLambertMaterial({ color: 0x3f6b35 }),
  leaf: new THREE.MeshLambertMaterial({ color: 0x2f5a2a, side: THREE.DoubleSide }),
  petal: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  suit: new THREE.MeshLambertMaterial({ color: 0x141416 }),
  shirt: new THREE.MeshLambertMaterial({ color: 0xe8e8e6 }),
  head: new THREE.MeshLambertMaterial({ color: 0x6e655e }),
  hair: new THREE.MeshLambertMaterial({ color: 0x1c1a19 }),
};

export function createScene(renderer, { portraitUrl, tabletText, funeral, aiPortrait } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a09);
  scene.fog = new THREE.Fog(0x0b0a09, 9, 30);

  const flowerTex = TX.chrysanthemumTexture();
  const glowTex = TX.glowTexture();
  const smoke = new Smoke(renderer);
  scene.add(smoke.points);

  const portraitSrc = portraitUrl || import.meta.env.BASE_URL + 'portrait.svg';
  const space = buildSpace(scene, { flowerTex, funeral, portraitSrc });
  buildLights(scene);
  buildAltar(scene, flowerTex);
  buildPortrait(scene, portraitSrc, tabletText, aiPortrait);
  buildFlowerTable(scene);
  const flames = [];
  const incense = buildIncenseTable(scene, glowTex, flames, smoke);

  return { scene, smoke, flames, incense, flowerTex, glowTex, space };
}

// ---------------------------------------------------------------- 조명 (광원 5개, 그림자 없음)
function buildLights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x1a1816, 0.75));

  // 제단을 비추는 따뜻한 스포트라이트
  const p = LAYOUT.portrait.position;
  const spot = new THREE.SpotLight(0xffe6c4, 60, 12, 0.6, 0.7, 1.5);
  spot.position.set(0, LAYOUT.hall.height - 0.1, p[2] + 3.4);
  spot.target.position.set(0, 1.4, p[2]);
  scene.add(spot, spot.target);

  // 상·상주·조문객 주변을 은은하게
  const fill = new THREE.PointLight(0xffe2bd, 6, 8, 1.6);
  fill.position.set(0.4, 2.4, -0.2);
  scene.add(fill);

  // 복도·로비 (천장 조명 대신 점광원 두 개)
  const C = LAYOUT.corridor;
  const corr = new THREE.PointLight(0xffe7c8, 7, 9, 1.4);
  corr.position.set(0, C.height - 0.4, (C.zFrom + C.zTo) / 2);
  const L = LAYOUT.lobby;
  const lob = new THREE.PointLight(0xffe9cf, 14, 16, 1.2);
  lob.position.set(0, L.height - 0.5, (L.zFrom + L.zTo) / 2);
  scene.add(corr, lob);
}

// ---------------------------------------------------------------- 계단식 국화 제단
function buildAltar(scene, flowerTex) {
  const A = LAYOUT.altar;
  const origin = v3(A.position);
  const group = new THREE.Group();
  group.position.copy(origin);
  scene.add(group);

  const spots = []; // 국화 위치들
  let zFront = 0;
  A.tiers.forEach((t, i) => {
    const prevH = i === 0 ? 0 : A.tiers[i - 1].height;
    // 단 몸체 (꽃 뒤에 가려지는 검은 받침) — 맨 뒤 단 끝까지 이어 붙임
    const totalDepth = A.tiers.reduce((s, x) => s + x.depth, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(t.width, t.height, totalDepth - zFront), M.black);
    box.position.set(0, t.height / 2, -(zFront + totalDepth) / 2);
    group.add(box);

    // 앞면(prevH ~ height)을 국화로 채움
    const s = A.flowerSize;
    const cols = Math.floor(t.width / (s * 0.72));
    const rows = Math.max(1, Math.round((t.height - prevH) / (s * 0.72)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = -t.width / 2 + (c + 0.5 + (r % 2) * 0.5) * (t.width / cols);
        if (Math.abs(x) > t.width / 2 - s * 0.3) continue;
        const y = prevH + (r + 0.5) * ((t.height - prevH) / rows);
        spots.push({ x, y, z: -zFront + 0.03 + Math.random() * 0.02, tier: i, row: r });
      }
    }
    // 윗면 앞 가장자리 한 줄 (위에서 볼 때 꽃이 보이도록)
    for (let c = 0; c < cols; c++) {
      const x = -t.width / 2 + (c + 0.5) * (t.width / cols);
      spots.push({ x, y: t.height + 0.02, z: -zFront - 0.06, tier: i, top: true });
    }
    zFront += t.depth;
  });

  // 영정 뒤 국화 벽 (영정 자리만 비움)
  const B = A.backdrop;
  const P = LAYOUT.portrait;
  const s = A.flowerSize;
  const bCols = Math.floor(B.width / (s * 0.72));
  const bRows = Math.round((B.top - B.bottom) / (s * 0.72));
  for (let r = 0; r < bRows; r++) {
    for (let c = 0; c < bCols; c++) {
      const x = -B.width / 2 + (c + 0.5 + (r % 2) * 0.5) * (B.width / bCols);
      const y = B.bottom + (r + 0.5) * ((B.top - B.bottom) / bRows);
      const inHole = Math.abs(x - P.position[0]) < P.width / 2 + 0.1 && Math.abs(y - P.position[1]) < P.height / 2 + 0.1;
      // 위쪽 모서리는 둥글게 깎아 아치 모양으로
      const arch = (y - B.bottom) / (B.top - B.bottom) > 0.55 && Math.abs(x) / (B.width / 2) > Math.cos(((y - B.bottom) / (B.top - B.bottom) - 0.55) * 3.2);
      if (inHole || arch || Math.abs(x) > B.width / 2 - s * 0.3) continue;
      spots.push({ x, y, z: B.z - origin.z + Math.random() * 0.03, tier: -1 });
    }
  }
  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(B.width, B.top - B.bottom), M.black);
  backPanel.position.set(0, (B.top + B.bottom) / 2, B.z - origin.z - 0.03);
  group.add(backPanel);

  // 국화 인스턴스 (한 번의 드로우콜)
  const geo = new THREE.CircleGeometry(0.5, 12);
  const mat = new THREE.MeshLambertMaterial({ map: flowerTex, alphaTest: 0.5, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  spots.forEach((sp, i) => {
    const size = A.flowerSize * (0.95 + Math.random() * 0.35);
    e.set(sp.top ? -0.9 : (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4, Math.random() * Math.PI);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(sp.x, sp.y, sp.z), q, new THREE.Vector3(size, size, size));
    mesh.setMatrixAt(i, m4);
    // 아래 단에 은은한 노란 국화 물결 한 줄
    const wave = sp.tier === 0 && !sp.top && Math.abs(sp.y - (0.27 + Math.sin(sp.x * 1.6) * 0.12)) < 0.07;
    col.set(wave ? 0xf3e6b6 : 0xffffff);
    if (!wave) col.multiplyScalar(0.9 + Math.random() * 0.1);
    mesh.setColorAt(i, col);
  });
  group.add(mesh);

  // 제단 양 끝 초록 잎 장식
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2f4a2a });
  const leafGeo = new THREE.IcosahedronGeometry(0.5, 0);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, 60);
  for (let i = 0; i < 60; i++) {
    const side = i % 2 ? 1 : -1;
    const t = A.tiers[i % A.tiers.length];
    const sz = 0.06 + Math.random() * 0.05;
    m4.compose(
      new THREE.Vector3(side * (t.width / 2 + 0.02 - Math.random() * 0.1), Math.random() * t.height, -Math.random() * 0.4),
      q.setFromEuler(e.set(Math.random() * 3, Math.random() * 3, 0)),
      new THREE.Vector3(sz, sz * 0.5, sz),
    );
    leaves.setMatrixAt(i, m4);
  }
  group.add(leaves);
}

// ---------------------------------------------------------------- 영정 + 위패
function buildPortrait(scene, portraitUrl, tabletText, aiPortrait) {
  const P = LAYOUT.portrait;
  const g = new THREE.Group();
  g.position.copy(v3(P.position));
  scene.add(g);

  const border = 0.06;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(P.width + border * 2, P.height + border * 2, 0.05), M.frame);
  g.add(frame);

  const tex = new THREE.TextureLoader().load(portraitUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(P.width, P.height), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xcfcfcf }));
  photo.position.z = 0.026;
  g.add(photo);

  // 양쪽 위 모서리 검은 리본
  const ribbonGeo = new THREE.BoxGeometry(0.34, 0.05, 0.01);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(ribbonGeo, M.black);
    r.position.set((s * (P.width + border)) / 2 - s * 0.08, P.height / 2 + border / 2 - 0.08, 0.035);
    r.rotation.z = -s * Math.PI / 4;
    g.add(r);
  }

  // AI 생성 가상 인물임을 영정 아래에 작게 표시
  if (aiPortrait) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 48;
    const x = c.getContext('2d');
    x.fillStyle = '#9a958b';
    x.font = '26px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('AI로 만든 가상 인물 (시안)', 256, 24);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.047), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
    label.position.set(0, -P.height / 2 - border - 0.1, 0.18);
    g.add(label);
  }

  // 받침대
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.25), M.black);
  stand.position.set(0, -P.height / 2 - border - 0.03, 0.05);
  g.add(stand);

  // 위패
  const T = LAYOUT.tablet;
  const tablet = new THREE.Group();
  tablet.position.copy(v3(T.position));
  const face = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.36, 0.03),
    [M.darkWood, M.darkWood, M.darkWood, M.darkWood, new THREE.MeshLambertMaterial({ map: TX.tabletTexture(tabletText || CONTENT.sampleTabletText) }), M.darkWood],
  );
  face.position.y = 0.22;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.1), M.darkWood);
  base.position.y = 0.025;
  tablet.add(face, base);
  scene.add(tablet);
}

// ---------------------------------------------------------------- 헌화대
function buildFlowerTable(scene) {
  const F = LAYOUT.flowerTable;
  const table = new THREE.Mesh(new THREE.BoxGeometry(F.width, F.height, F.depth), M.whiteCloth);
  table.position.set(F.position[0], F.height / 2, F.position[2]);
  scene.add(table);
  // 먼저 올려진 국화 몇 송이
  [-0.55, -0.32, 0.3, 0.52].forEach((x, i) => {
    const f = makeChrysanthemum();
    f.position.set(F.position[0] + x, F.height + 0.02, F.position[2]);
    f.rotation.set(-Math.PI / 2, 0, 0);
    f.rotateZ((i - 1.5) * 0.06);
    scene.add(f);
  });
}

/** 국화 한 송이 — 꽃잎을 여러 겹 둘러 세운 입체 꽃 (그룹 로컬: 꽃이 +y 끝, 줄기는 -y 쪽) */
export function makeChrysanthemum() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.42, 6), M.stem);
  stem.position.y = -0.21;
  g.add(stem);
  const head = new THREE.Mesh(flowerHeadGeometry(), M.petal);
  head.position.y = -0.005;
  g.add(head);
  // 꽃받침 + 잎 두 장
  const calyx = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.03, 8), M.stem);
  calyx.rotation.x = Math.PI;
  calyx.position.y = -0.012;
  g.add(calyx);
  for (const [y, s] of [[-0.15, 1], [-0.24, -1]]) {
    const leaf = new THREE.Mesh(leafGeometry(), M.leaf);
    leaf.position.set(0, y, 0);
    leaf.rotation.set(0, s > 0 ? 0 : Math.PI, s * 0.9);
    g.add(leaf);
  }
  return g;
}

let _flowerHead;
function flowerHeadGeometry() {
  if (_flowerHead) return _flowerHead;
  const parts = [];
  const rings = [
    { n: 9, len: 0.014, wid: 0.006, tilt: 0.25 },
    { n: 12, len: 0.022, wid: 0.007, tilt: 0.55 },
    { n: 15, len: 0.03, wid: 0.008, tilt: 0.85 },
    { n: 18, len: 0.038, wid: 0.0085, tilt: 1.12 },
    { n: 22, len: 0.046, wid: 0.009, tilt: 1.38 },
    { n: 24, len: 0.05, wid: 0.009, tilt: 1.62 },
  ];
  const col = new THREE.Color();
  rings.forEach((r, ri) => {
    for (let i = 0; i < r.n; i++) {
      const p = new THREE.PlaneGeometry(r.wid, r.len, 1, 3);
      // 가운데가 살짝 오목하고 끝이 뾰족한 꽃잎
      const pos = p.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const y = pos.getY(k) / r.len + 0.5; // 0(밑)~1(끝)
        pos.setX(k, pos.getX(k) * Math.sin(Math.PI * Math.min(1, y * 1.1 + 0.05)) * (1 - y * 0.35));
        pos.setZ(k, -Math.abs(pos.getX(k)) * 0.6 + y * y * 0.004);
      }
      p.translate(0, r.len / 2, 0);
      p.rotateX(r.tilt + (Math.random() - 0.5) * 0.12);
      p.rotateY((i / r.n) * Math.PI * 2 + ri * 0.4);
      // 안쪽은 연둣빛, 바깥은 흰색
      const c = col.setHSL(0.15, 0.25 - ri * 0.04, 0.72 + ri * 0.045);
      const colors = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) colors.set([c.r, c.g, c.b], k * 3);
      p.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(p);
    }
  });
  _flowerHead = mergeGeometries(parts);
  _flowerHead.computeVertexNormals();
  return _flowerHead;
}

let _leaf;
function leafGeometry() {
  if (_leaf) return _leaf;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.025, 0.02, 0.07, 0);
  shape.quadraticCurveTo(0.025, -0.02, 0, 0);
  _leaf = new THREE.ShapeGeometry(shape, 4);
  return _leaf;
}

// ---------------------------------------------------------------- 분향대 (향로·촛대)
function buildIncenseTable(scene, glowTex, flames, smoke) {
  const T = LAYOUT.incenseTable;
  const [x0, , z0] = T.position;
  const top = new THREE.Mesh(new THREE.BoxGeometry(T.width, 0.05, T.depth), M.darkWood);
  top.position.set(x0, T.height - 0.025, z0);
  scene.add(top);
  const body = new THREE.Mesh(new THREE.BoxGeometry(T.width - 0.1, T.height - 0.12, T.depth - 0.1), M.darkWood);
  body.position.set(x0, (T.height - 0.12) / 2 + 0.05, z0);
  scene.add(body);

  // 향로 (회전체)
  const pts = [
    [0, 0], [0.05, 0], [0.055, 0.015], [0.075, 0.03], [0.09, 0.07], [0.088, 0.09], [0.082, 0.095],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const censer = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M.brass);
  censer.position.set(x0, T.height, z0);
  scene.add(censer);
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), M.ash);
  ash.rotation.x = -Math.PI / 2;
  ash.position.set(x0, T.height + 0.085, z0);
  scene.add(ash);
  const censerTop = new THREE.Vector3(x0, T.height + 0.085, z0);

  // 이미 피워져 있는 향 2개
  [[-0.025, 0.01, 0.06], [0.022, -0.012, -0.05]].forEach(([dx, dz, tilt]) => {
    const stick = makeIncenseStick(glowTex);
    stick.group.position.set(censerTop.x + dx, censerTop.y, censerTop.z + dz);
    stick.group.rotation.z = tilt;
    scene.add(stick.group);
    stick.group.updateMatrixWorld(true);
    smoke.addSource(stick.tipWorld());
  });

  // 촛대 2개
  for (const s of [-1, 1]) {
    const cx = x0 + s * (T.width / 2 - 0.16);
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.05, 16), M.brass);
    holder.position.set(cx, T.height + 0.025, z0 - 0.05);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 12), M.candle);
    candle.position.set(cx, T.height + 0.16, z0 - 0.05);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.035, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
    flame.position.set(cx, T.height + 0.29, z0 - 0.05);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
    glow.scale.set(0.14, 0.14, 1);
    glow.position.copy(flame.position);
    scene.add(holder, candle, flame, glow);
    flames.push({ flame, glow, seed: Math.random() * 10 });
  }

  return { censerTop };
}

/** 향 한 개. group 원점 = 아래 끝, +y 방향으로 길이 0.24 */
export function makeIncenseStick(glowTex) {
  const group = new THREE.Group();
  const L = 0.24;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, L, 5), M.incense);
  stick.position.y = L / 2;
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 4), M.ember);
  ember.position.y = L;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
  glow.scale.set(0.03, 0.03, 1);
  glow.position.y = L;
  group.add(stick, ember, glow);
  return {
    group,
    length: L,
    tipWorld: () => ember.getWorldPosition(new THREE.Vector3()),
  };
}

