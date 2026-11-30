// 실내 공간: 로비(양옆 라운지) → 복도(근조화환) → 빈소 껍데기(벽·바닥·천장)
// 모든 위치·크기는 layout.js 에서 읽습니다. 형태는 Three.js 기본 도형 + 캔버스 텍스처로 직접 만듦.
import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import * as TX from './textures.js';
import { formatDateTime } from './funeral.js';

const M = {
  black: new THREE.MeshLambertMaterial({ color: 0x111111 }),
  wallHall: new THREE.MeshLambertMaterial({ color: 0x8f8a82 }),
  ceiling: new THREE.MeshLambertMaterial({ color: 0x3a3733, emissive: 0x141210 }),
  ceilingLight: new THREE.MeshLambertMaterial({ color: 0x4a4640, emissive: 0x1a1814 }),
  lamp: new THREE.MeshBasicMaterial({ color: 0xfff0d8 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.4, metalness: 0.3 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.45, metalness: 0.6 }),
  tableTop: new THREE.MeshStandardMaterial({ color: 0x3b2b20, roughness: 0.5 }),
  chair: new THREE.MeshLambertMaterial({ color: 0x2a2522 }),
  cushion: new THREE.MeshLambertMaterial({ color: 0x4a4038 }),
  planter: new THREE.MeshLambertMaterial({ color: 0x24211f }),
  plant: new THREE.MeshLambertMaterial({ color: 0x2f4a2a }),
  leafDark: new THREE.MeshLambertMaterial({ color: 0x223b20 }),
  stand: new THREE.MeshLambertMaterial({ color: 0x3a3a38 }),
  baseboard: new THREE.MeshLambertMaterial({ color: 0x1b1a19 }),
};

const plane = (w, h, mat) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);

/** 수평 바닥/천장 판 (x0~x1, z0~z1) */
function slab(group, x0, x1, z0, z1, y, mat, down = false) {
  const m = plane(x1 - x0, z1 - z0, mat);
  m.rotation.x = down ? Math.PI / 2 : -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  group.add(m);
  return m;
}

/** z방향 벽 (x 고정, z0~z1), 안쪽(facing: +1이면 +x 쪽)을 바라봄 */
function wallX(group, x, z0, z1, h, mat, facing) {
  const m = plane(z1 - z0, h, mat);
  m.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
  m.position.set(x, h / 2, (z0 + z1) / 2);
  group.add(m);
  return m;
}

/** x방향 벽 (z 고정, x0~x1), facing: +1이면 +z 쪽을 바라봄 */
function wallZ(group, z, x0, x1, h, mat, facing, y0 = 0) {
  const m = plane(x1 - x0, h, mat);
  if (facing < 0) m.rotation.y = Math.PI;
  m.position.set((x0 + x1) / 2, y0 + h / 2, z);
  group.add(m);
  return m;
}

function texMat(tex, extra = {}) {
  return new THREE.MeshLambertMaterial({ map: tex, ...extra });
}

export function buildSpace(scene, { flowerTex, funeral, portraitSrc }) {
  const g = new THREE.Group();
  g.name = 'space';
  scene.add(g);
  buildHallShell(g);
  buildCorridor(g);
  buildLobby(g);
  buildLounges(g);
  buildWreaths(g, flowerTex);
  buildEntrance(g, funeral, portraitSrc);
  return { group: g };
}

// ---------------------------------------------------------------- 빈소 껍데기
function buildHallShell(g) {
  const H = LAYOUT.hall;
  const hw = H.width / 2;
  const floorMat = new THREE.MeshStandardMaterial({ map: TX.floorTexture(), roughness: 0.55 });
  floorMat.map.repeat.set(6, 7);
  slab(g, -hw, hw, H.zBack, H.zFront, 0, floorMat);
  slab(g, -hw, hw, H.zBack, H.zFront, H.height, M.ceiling, true);

  const wallTex = TX.wallTexture();
  const backMat = texMat(wallTex, { color: 0x8f8a82 });
  wallZ(g, H.zBack, -hw, hw, H.height, backMat, 1);
  const sideTex = wallTex.clone();
  sideTex.repeat.set(14, 1);
  sideTex.needsUpdate = true;
  const sideMat = texMat(sideTex, { color: 0x8f8a82 });
  const depth = H.zFront - H.zBack;
  wallX(g, -hw, H.zBack, H.zFront, H.height, sideMat, 1);
  wallX(g, hw, H.zBack, H.zFront, H.height, sideMat, -1);
  // 앞벽 (문 양옆 + 문 위) — 빈소 안쪽 면
  const d = H.door / 2;
  wallZ(g, H.zFront, -hw, -d, H.height, sideMat, -1);
  wallZ(g, H.zFront, d, hw, H.height, sideMat, -1);
  wallZ(g, H.zFront, -d, d, H.height - 2.35, sideMat, -1, 2.35);

  // 천장 매립등
  const dlGeo = new THREE.CircleGeometry(0.06, 20);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x5a4a36, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const glowGeo = new THREE.CircleGeometry(0.16, 24);
  for (const x of [-2.2, 0, 2.2]) {
    for (let z = H.zBack + 1.5; z < H.zFront; z += 2.2) {
      for (const [geo, mat, y] of [[glowGeo, glowMat, 0.003], [dlGeo, M.lamp, 0.005]]) {
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = Math.PI / 2;
        m.position.set(x, H.height - y, z);
        g.add(m);
      }
    }
  }

  // 제단 뒤 검은 휘장
  const curtainGeo = new THREE.PlaneGeometry(5.6, H.height, 120, 1);
  const pos = curtainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 9) * 0.04);
  curtainGeo.computeVertexNormals();
  const curtain = new THREE.Mesh(curtainGeo, new THREE.MeshLambertMaterial({ color: 0x151515 }));
  curtain.position.set(0, H.height / 2, H.zBack + 0.12);
  g.add(curtain);

  // 제단 뒤 벽 위쪽 간접조명 (반투명 판)
  const wash = plane(H.width - 0.4, 1.6, new THREE.MeshBasicMaterial({ map: gradientTex(), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  wash.position.set(0, H.height - 0.8, H.zBack + 0.16);
  g.add(wash);
  const cove = plane(H.width - 0.4, 0.05, new THREE.MeshBasicMaterial({ color: 0xc9a77a }));
  cove.position.set(0, H.height - 0.03, H.zBack + 0.17);
  g.add(cove);

  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, depth), M.baseboard);
    b.position.set(s * hw - s * 0.02, 0.06, (H.zBack + H.zFront) / 2);
    g.add(b);
  }
}

function gradientTex() {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 128;
  const x = c.getContext('2d');
  const grd = x.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, 'rgba(255,214,160,0.9)');
  grd.addColorStop(1, 'rgba(255,214,160,0)');
  x.fillStyle = grd;
  x.fillRect(0, 0, 8, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- 복도
function buildCorridor(g) {
  const C = LAYOUT.corridor;
  const H = LAYOUT.hall;
  const hw = C.width / 2;
  const len = C.zTo - C.zFrom;
  const floorMat = new THREE.MeshStandardMaterial({ map: TX.stoneTexture([2, 4]), roughness: 0.35 });
  slab(g, -hw, hw, C.zFrom, C.zTo, 0, floorMat);
  // 가운데 검은 러너 카펫
  const runner = slab(g, -0.6, 0.6, C.zFrom + 0.1, C.zTo, 0.004, new THREE.MeshLambertMaterial({ map: TX.carpetTexture([1, 6]), color: 0x555050 }));
  runner.renderOrder = 1;
  slab(g, -hw, hw, C.zFrom, C.zTo, C.height, M.ceiling, true);

  const wallMat = texMat(TX.woodPanelTexture([len / 1.5, 1]), { color: 0xb8a690 });
  wallX(g, -hw, C.zFrom, C.zTo, C.height, wallMat, 1);
  wallX(g, hw, C.zFrom, C.zTo, C.height, wallMat, -1);
  // 빈소 앞벽(복도 쪽 면): 문 양옆 + 문 위
  const frontMat = new THREE.MeshLambertMaterial({ color: 0x2b2724 });
  const d = H.door / 2;
  wallZ(g, H.zFront + 0.001, -hw, -d, C.height, frontMat, 1);
  wallZ(g, H.zFront + 0.001, d, hw, C.height, frontMat, 1);
  wallZ(g, H.zFront + 0.001, -d, d, C.height - 2.35, frontMat, 1, 2.35);
  // 문틀
  const jamb = new THREE.BoxGeometry(0.08, 2.35, 0.14);
  for (const s of [-1, 1]) {
    const j = new THREE.Mesh(jamb, M.frame);
    j.position.set(s * (d + 0.04), 1.175, H.zFront);
    g.add(j);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(H.door + 0.16, 0.08, 0.14), M.frame);
  head.position.set(0, 2.39, H.zFront);
  g.add(head);

  // 천장 줄조명
  const strip = slab(g, -0.12, 0.12, C.zFrom + 0.6, C.zTo - 0.4, C.height - 0.005, new THREE.MeshBasicMaterial({ color: 0xffe9cc }), true);
  strip.renderOrder = 1;
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, len), M.baseboard);
    b.position.set(s * (hw - 0.015), 0.06, (C.zFrom + C.zTo) / 2);
    g.add(b);
  }
}

// ---------------------------------------------------------------- 로비
function buildLobby(g) {
  const L = LAYOUT.lobby;
  const C = LAYOUT.corridor;
  const hw = L.width / 2;
  const floorMat = new THREE.MeshStandardMaterial({ map: TX.stoneTexture([6, 3]), roughness: 0.3 });
  slab(g, -hw, hw, L.zFrom, L.zTo, 0, floorMat);
  slab(g, -hw, hw, L.zFrom, L.zTo, L.height, M.ceiling, true);

  const wallMat = texMat(TX.woodPanelTexture([4, 1]), { color: 0xc4b39c });
  const plainMat = new THREE.MeshLambertMaterial({ color: 0x9c958a });
  // 안쪽 벽(복도 입구가 있는 벽)
  wallZ(g, L.zFrom, -hw, -C.width / 2, L.height, wallMat, 1);
  wallZ(g, L.zFrom, C.width / 2, hw, L.height, wallMat, 1);
  wallZ(g, L.zFrom, -C.width / 2, C.width / 2, L.height - C.height, wallMat, 1, C.height);
  wallX(g, -hw, L.zFrom, L.zTo, L.height, plainMat, 1);
  wallX(g, hw, L.zFrom, L.zTo, L.height, plainMat, -1);
  wallZ(g, L.zTo, -hw, hw, L.height, plainMat, -1);

  // 복도 입구 위 안내 글 (빈소 방향)
  const guide = plane(1.6, 0.32, new THREE.MeshBasicMaterial({ map: TX.signTexture('빈 소', '조문 순서대로 입장해 주십시오'), toneMapped: false, color: 0xbbbbbb }));
  guide.position.set(0, C.height + 0.22, L.zFrom + 0.01);
  g.add(guide);

  // 천장 사각 조명판
  const panelGeo = new THREE.PlaneGeometry(1.2, 1.2);
  for (const x of [-5.5, -2, 2, 5.5]) {
    for (const z of [13.5, 16.8]) {
      const p = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: 0xf3e4cc }));
      p.rotation.x = Math.PI / 2;
      p.position.set(x, L.height - 0.005, z);
      g.add(p);
    }
  }
  // 가운데 큰 화분 두 개
  for (const s of [-1, 1]) plantPot(g, s * 2.2, L.zFrom + 0.6, 1.1);
}

function plantPot(g, x, z, h = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.45, 16), M.planter);
  pot.position.set(x, 0.225, z);
  g.add(pot);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), M.plant);
  leaves.scale.set(0.8, h, 0.8);
  leaves.position.set(x, 0.45 + 0.4 * h, z);
  g.add(leaves);
}

// ---------------------------------------------------------------- 라운지 (접객실)
function buildLounges(g) {
  const R = LAYOUT.lounge;
  const L = LAYOUT.lobby;
  const carpet = new THREE.MeshLambertMaterial({ map: TX.carpetTexture([3, 4]) });
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -R.xOuter : R.xInner;
    const x1 = s < 0 ? -R.xInner : R.xOuter;
    const c = slab(g, x0, x1, R.zFrom, R.zTo, 0.005, carpet);
    c.renderOrder = 1;
    // 낮은 칸막이 (화분 상자) — 로비 쪽 일부만 막고 앞쪽은 열어 둠
    const zA = R.zFrom + 2.2;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, R.zTo - zA), M.planter);
    box.position.set(s * R.xInner, 0.225, (zA + R.zTo) / 2);
    g.add(box);
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, R.zTo - zA - 0.1), M.leafDark);
    hedge.position.set(s * R.xInner, 0.57, (zA + R.zTo) / 2);
    g.add(hedge);
    // 벽 쪽 그림 액자 대신 은은한 벽등
    for (const z of [13.6, 16.8]) {
      const lamp = plane(0.14, 0.34, new THREE.MeshBasicMaterial({ color: 0xd9b27a }));
      lamp.position.set(s * (L.width / 2 - 0.01), 1.9, z);
      lamp.rotation.y = -s * Math.PI / 2;
      g.add(lamp);
    }
  }
  // 테이블 + 의자 (사람이 앉는 의자는 people 배치와 같은 좌표)
  const seatH = LAYOUT.seatHeight ?? 0.46;
  for (const [x, z] of LAYOUT.loungeTables) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 1.3), M.tableTop);
    top.position.set(x, 0.72, z);
    g.add(top);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.68, 0.06), M.metal);
    leg.position.set(x, 0.34, z);
    g.add(leg);
    // 상 위 작은 소품 (물컵·접시)
    for (const dz of [-0.35, 0.35]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.09, 12), new THREE.MeshLambertMaterial({ color: 0xdedad2 }));
      cup.position.set(x + (dz > 0 ? 0.2 : -0.2), 0.785, z + dz);
      g.add(cup);
    }
    for (const sx of [-1, 1]) {
      for (const dz of [-0.35, 0.35]) chair(g, x + sx * 0.78, z + dz, sx > 0 ? -Math.PI / 2 : Math.PI / 2, seatH);
    }
  }
}

function chair(g, x, z, rotY, seatH) {
  const c = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.44), M.cushion);
  seat.position.y = seatH - 0.04;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.06), M.chair);
  back.position.set(0, seatH + 0.25, -0.22);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.4, seatH - 0.08, 0.38), M.chair);
  legs.position.y = (seatH - 0.08) / 2;
  c.add(seat, back, legs);
  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  g.add(c);
}

// ---------------------------------------------------------------- 근조화환 (복도 양옆)
const WREATH_SENDERS = [
  '가상상사 임직원 일동',
  '예시건설 대표이사',
  '시안대학교 동문회',
  '한마음 산악회 일동',
  '가상초등학교 동창회',
];

function buildWreaths(g, flowerTex) {
  const W = LAYOUT.wreaths;
  const spots = [];
  const items = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < W.perSide; i++) items.push({ x: s * W.x, z: W.zFrom + i * W.step, s, i });
  }
  const legGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.6, 6);
  const ringGeo = new THREE.CircleGeometry(0.5, 32);
  const ribbonGeo = new THREE.PlaneGeometry(0.4, 1.6);
  const ribbonMats = WREATH_SENDERS.map((who) => new THREE.MeshLambertMaterial({ map: TX.ribbonTexture('삼가 고인의 명복을 빕니다', who), transparent: true, alphaTest: 0.5 }));
  const cy = 1.45; // 꽃판 중심 높이
  items.forEach((it, n) => {
    const w = new THREE.Group();
    w.position.set(it.x, 0, it.z);
    w.rotation.y = -it.s * Math.PI / 2; // 복도 가운데를 바라봄
    g.add(w);
    // 세 다리 받침
    for (const [dx, dz, rz, rx] of [[-0.25, 0, 0.12, 0], [0.25, 0, -0.12, 0], [0, -0.3, 0, -0.16]]) {
      const l = new THREE.Mesh(legGeo, M.stand);
      l.position.set(dx, 0.8, dz);
      l.rotation.set(rx, 0, rz);
      w.add(l);
    }
    // 꽃판 뒤 초록 잎 판
    const back = new THREE.Mesh(ringGeo, M.leafDark);
    back.scale.setScalar(1.12);
    back.position.set(0, cy, -0.03);
    w.add(back);
    // 국화 위치 (동심원)
    for (let r = 0; r <= 4; r++) {
      const rad = r * 0.105;
      const cnt = r === 0 ? 1 : Math.round(rad * 2 * Math.PI / 0.09);
      for (let k = 0; k < cnt; k++) {
        const a = (k / cnt) * Math.PI * 2 + r * 0.3;
        spots.push({ w, x: Math.cos(a) * rad, y: cy + Math.sin(a) * rad, z: 0.01 + Math.random() * 0.02 });
      }
    }
    // 리본 (꽃판 아래로 늘어뜨림)
    const rib = new THREE.Mesh(ribbonGeo, ribbonMats[n % ribbonMats.length]);
    rib.position.set(0, cy - 0.55, 0.06);
    w.add(rib);
  });
  // 국화 전체를 인스턴스 하나로
  g.updateMatrixWorld(true);
  const geo = new THREE.CircleGeometry(0.5, 12);
  const mat = new THREE.MeshLambertMaterial({ map: flowerTex, alphaTest: 0.5, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m4 = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  spots.forEach((sp, i) => {
    const size = 0.12 * (0.9 + Math.random() * 0.25);
    local.compose(new THREE.Vector3(sp.x, sp.y, sp.z), q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6), new THREE.Vector3(size, size, size));
    m4.multiplyMatrices(sp.w.matrixWorld, local);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, col.setScalar(0.88 + Math.random() * 0.12));
  });
  g.add(mesh);
}

// ---------------------------------------------------------------- 빈소 입구 표지 + 디지털 부고 안내판
function buildEntrance(g, F, portraitSrc) {
  const H = LAYOUT.hall;
  const sign = plane(1.9, 0.48, new THREE.MeshBasicMaterial({ map: TX.signTexture(F.room || '빈소', `故 ${F.name} 님`), toneMapped: false, color: 0xd8d8d8 }));
  sign.position.set(0, LAYOUT.hallSign.y, H.zFront + 0.02);
  g.add(sign);

  const B = LAYOUT.board;
  const kiosk = new THREE.Group();
  kiosk.position.set(B.position[0], 0, B.position[2]);
  kiosk.rotation.y = B.rotY ?? 0;
  g.add(kiosk);
  const W = 0.62, Hh = 1.09;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, Hh + 0.08, 0.08), M.frame);
  body.position.y = B.position[1];
  const rows = [
    ['상주', F.chief],
    ['입관', formatDateTime(F.encoffin)],
    ['발인', formatDateTime(F.departure)],
    ['장지', F.burial],
  ].filter(([, v]) => v);
  const screen = plane(W, Hh, new THREE.MeshBasicMaterial({ map: TX.boardTexture({ title: `故 ${F.name} 님`, rows, photo: portraitSrc }), toneMapped: false }));
  screen.position.set(0, B.position[1], 0.041);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, B.position[1] - Hh / 2, 0.06), M.metal);
  post.position.y = (B.position[1] - Hh / 2) / 2;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.35), M.metal);
  foot.position.y = 0.015;
  kiosk.add(body, screen, post, foot);
}
