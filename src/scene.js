// 빈소 3D 공간 구성 — 배치 값은 모두 layout.js에서 읽습니다.
import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { CONTENT } from './content.js';
import * as TX from './textures.js';
import { Smoke } from './smoke.js';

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
  suit: new THREE.MeshLambertMaterial({ color: 0x141416 }),
  shirt: new THREE.MeshLambertMaterial({ color: 0xe8e8e6 }),
  head: new THREE.MeshLambertMaterial({ color: 0x6e655e }),
  hair: new THREE.MeshLambertMaterial({ color: 0x1c1a19 }),
};

export function createScene(renderer, { portraitUrl, tabletText } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a0a);
  scene.fog = new THREE.Fog(0x0a0a0a, 7, 15);

  const flowerTex = TX.chrysanthemumTexture();
  const glowTex = TX.glowTexture();
  const smoke = new Smoke(renderer);
  scene.add(smoke.points);

  buildRoom(scene);
  buildLights(scene);
  buildAltar(scene, flowerTex);
  buildPortrait(scene, portraitUrl, tabletText);
  buildFlowerTable(scene, flowerTex);
  const flames = [];
  const incense = buildIncenseTable(scene, glowTex, flames, smoke);
  const mourner = buildMourner(scene);

  return {
    scene,
    smoke,
    flames,
    mourner,
    incense, // { censerTop: Vector3 }
    flowerTex,
    glowTex,
  };
}

// ---------------------------------------------------------------- 방
function buildRoom(scene) {
  const { width: W, depth: D, height: H, centerZ } = LAYOUT.room;
  const floorMat = new THREE.MeshStandardMaterial({ map: TX.floorTexture(), roughness: 0.55, metalness: 0.0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = centerZ;
  scene.add(floor);

  const wallMat = new THREE.MeshLambertMaterial({ map: TX.wallTexture(), color: 0x8f8a82 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
  back.position.set(0, H / 2, centerZ - D / 2);
  scene.add(back);

  const sideMat = wallMat.clone();
  sideMat.map = wallMat.map.clone();
  sideMat.map.repeat.set(12, 1);
  sideMat.map.needsUpdate = true;
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), sideMat);
    side.position.set((s * W) / 2, H / 2, centerZ);
    side.rotation.y = -s * (Math.PI / 2);
    scene.add(side);
  }

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ color: 0x3a3733, emissive: 0x141210 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, centerZ);
  scene.add(ceil);

  // 천장 매립등 (빛나는 원판만 — 실제 광원은 추가하지 않음)
  const dlGeo = new THREE.CircleGeometry(0.06, 20);
  const dlMat = new THREE.MeshBasicMaterial({ color: 0xffe9c8 });
  const dlGlowMat = new THREE.MeshBasicMaterial({ color: 0x5a4a36, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const dlGlowGeo = new THREE.CircleGeometry(0.16, 24);
  for (const x of [-2.2, 0, 2.2]) {
    for (let z = centerZ - D / 2 + 1.5; z < centerZ + D / 2; z += 2.2) {
      const d = new THREE.Mesh(dlGeo, dlMat);
      d.rotation.x = Math.PI / 2;
      d.position.set(x, H - 0.005, z);
      const glow = new THREE.Mesh(dlGlowGeo, dlGlowMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(x, H - 0.003, z);
      scene.add(glow, d);
    }
  }

  // 제단 뒤 검은 휘장 (주름진 천)
  const curtainGeo = new THREE.PlaneGeometry(5.6, H, 120, 1);
  const pos = curtainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 9) * 0.04);
  curtainGeo.computeVertexNormals();
  const curtain = new THREE.Mesh(curtainGeo, new THREE.MeshLambertMaterial({ color: 0x151515 }));
  curtain.position.set(0, H / 2, centerZ - D / 2 + 0.12);
  scene.add(curtain);

  // 제단 뒤 벽 위쪽의 은은한 간접조명 (광원 없이 반투명 판으로 표현)
  const washTex = (() => {
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, 'rgba(255,214,160,0.9)');
    grd.addColorStop(1, 'rgba(255,214,160,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 8, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.4, 1.6),
    new THREE.MeshBasicMaterial({ map: washTex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  wash.position.set(0, H - 0.8, centerZ - D / 2 + 0.16);
  scene.add(wash);
  const cove = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 0.05), new THREE.MeshBasicMaterial({ color: 0xc9a77a }));
  cove.position.set(0, H - 0.03, centerZ - D / 2 + 0.17);
  scene.add(cove);

  // 걸레받이(바닥 몰딩) — 공간감
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x1b1a19 });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, D), baseMat);
    b.position.set((s * W) / 2 - s * 0.02, 0.06, centerZ);
    scene.add(b);
  }
}

// ---------------------------------------------------------------- 조명 (광원 3개, 그림자 없음)
function buildLights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x1a1816, 0.8));

  // 제단을 비추는 따뜻한 스포트라이트
  const p = LAYOUT.portrait.position;
  const spot = new THREE.SpotLight(0xffe6c4, 60, 12, 0.6, 0.7, 1.5);
  spot.position.set(0, LAYOUT.room.height - 0.1, p[2] + 3.4);
  spot.target.position.set(0, 1.4, p[2]);
  scene.add(spot, spot.target);

  // 상·상주 주변을 은은하게 (천장에 밝은 점이 생기지 않게 낮게)
  const fill = new THREE.PointLight(0xffe2bd, 5, 7, 1.8);
  fill.position.set(0.4, 2.3, -0.6);
  scene.add(fill);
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
function buildPortrait(scene, portraitUrl, tabletText) {
  const P = LAYOUT.portrait;
  const g = new THREE.Group();
  g.position.copy(v3(P.position));
  scene.add(g);

  const border = 0.06;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(P.width + border * 2, P.height + border * 2, 0.05), M.frame);
  g.add(frame);

  const tex = new THREE.TextureLoader().load(portraitUrl || import.meta.env.BASE_URL + 'portrait.svg');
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
function buildFlowerTable(scene, flowerTex) {
  const F = LAYOUT.flowerTable;
  const table = new THREE.Mesh(new THREE.BoxGeometry(F.width, F.height, F.depth), M.whiteCloth);
  table.position.set(F.position[0], F.height / 2, F.position[2]);
  scene.add(table);
  // 먼저 올려진 국화 몇 송이
  [-0.55, -0.32, 0.3, 0.52].forEach((x, i) => {
    const f = makeChrysanthemum(flowerTex);
    f.position.set(F.position[0] + x, F.height + 0.02, F.position[2]);
    f.rotation.set(-Math.PI / 2, 0, 0);
    f.rotateZ((i - 1.5) * 0.06);
    scene.add(f);
  });
}

/** 국화 한 송이 (줄기 +z 방향, 꽃은 -z 방향으로 누운 상태 기준 그룹 반환) */
export function makeChrysanthemum(flowerTex) {
  const g = new THREE.Group();
  // 그룹 로컬: 꽃이 +y 끝, 줄기는 -y 쪽
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.42, 6), M.stem);
  stem.position.y = -0.21;
  g.add(stem);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshLambertMaterial({ color: 0xf4f2ec }));
  head.scale.set(1, 0.55, 1);
  head.position.y = 0.01;
  g.add(head);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.06, 14),
    new THREE.MeshLambertMaterial({ map: flowerTex, alphaTest: 0.5, side: THREE.DoubleSide }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  g.add(disc);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), M.stem);
  leaf.scale.set(1.4, 0.2, 0.6);
  leaf.position.set(0.02, -0.16, 0);
  g.add(leaf);
  return g;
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

// ---------------------------------------------------------------- 상주 (단순한 형태, 얼굴 없음)
function buildMourner(scene) {
  const S = LAYOUT.mourner;
  const root = new THREE.Group();
  root.position.copy(v3(S.position));
  root.rotation.y = S.facingY;
  scene.add(root);

  // 다리
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.78, 4, 8), M.suit);
    leg.position.set(s * 0.09, 0.45, 0);
    root.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.24), M.black);
    shoe.position.set(s * 0.09, 0.03, 0.04);
    root.add(shoe);
  }

  // 허리 회전축 (절할 때 이 축이 숙여짐)
  const hip = new THREE.Group();
  hip.position.y = 0.9;
  root.add(hip);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 4, 12), M.suit);
  torso.scale.set(1.12, 1, 0.66);
  torso.position.y = 0.33;
  hip.add(torso);
  // 셔츠 + 넥타이 (V존)
  const shirt = new THREE.Mesh(new THREE.CircleGeometry(0.07, 3), M.shirt);
  shirt.rotation.z = -Math.PI / 2; // 아래를 향한 삼각형 = V존
  shirt.position.set(0, 0.56, 0.115);
  shirt.scale.set(1.5, 0.9, 1);
  hip.add(shirt);
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.01), M.black);
  tie.position.set(0, 0.5, 0.122);
  hip.add(tie);

  // 목 + 머리 (매끈한 구, 얼굴 표현 없음)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), M.head);
  neck.position.y = 0.68;
  hip.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), M.head);
  head.scale.set(0.92, 1.12, 1);
  head.position.y = 0.82;
  hip.add(head);
  // 짧은 머리 (윗부분을 덮는 어두운 반구)
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.104, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hair);
  hair.scale.copy(head.scale);
  hair.position.copy(head.position);
  hair.rotation.x = -0.25;
  hip.add(hair);

  // 팔: 몸 앞으로 모은 공수 자세
  const armBand = new THREE.MeshLambertMaterial({ color: 0xdedbd4 });
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.22, 0.56, 0);
    arm.rotation.set(-0.38, 0, -s * 0.3); // 손이 배 앞에서 모이도록 안쪽으로
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.46, 4, 8), M.suit);
    upper.position.y = -0.27;
    arm.add(upper);
    if (s === -1) {
      // 상주 완장 (왼팔, 흰 줄 두 개)
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 12), armBand);
      const band2 = band.clone();
      band.position.y = -0.14;
      band2.position.y = -0.17;
      arm.add(band, band2);
    }
    hip.add(arm);
  }
  // 모은 손
  const hands = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.head);
  hands.scale.set(1.2, 0.8, 0.8);
  hands.position.set(0, 0.08, 0.17);
  hip.add(hands);

  return { root, hip };
}
