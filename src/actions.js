// 카메라(3인칭·측면·1인칭)와 조문 연출 (걸어가기 · 분향 · 헌화 · 절 · 맞절)
import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { tween, wait, ease } from './tween.js';
import { makeIncenseStick, makeChrysanthemum } from './scene.js';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const CAMC = LAYOUT.camera;
const D2R = THREE.MathUtils.degToRad;

// 카메라가 벽 밖으로 나가지 않도록 구역별 x 한계
function clampToRooms(p) {
  const H = LAYOUT.hall;
  const C = LAYOUT.corridor;
  const L = LAYOUT.lobby;
  let lim = L.width / 2 - 0.3;
  if (p.z < H.zFront) lim = H.width / 2 - 0.25;
  else if (p.z < C.zTo) lim = C.width / 2 - 0.2;
  p.x = THREE.MathUtils.clamp(p.x, -lim, lim);
  p.z = THREE.MathUtils.clamp(p.z, H.zBack + 0.3, L.zTo - 0.2);
  p.y = Math.min(p.y, (p.z < H.zFront ? H.height : p.z < C.zTo ? C.height : L.height) - 0.15);
  return p;
}

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.mode = 'fixed'; // fixed | follow | side | close
    this.subject = null; // Person
    this.look = { yaw: 0, pitch: 0 }; // 손가락으로 끌어 둘러보기 (도)
    this._dp = new THREE.Vector3();
    this._dt = new THREE.Vector3();
  }

  set(pos, target) {
    this.mode = 'fixed';
    this.pos.copy(pos);
    this.target.copy(target);
  }

  /** 사람을 따라다니는 모드로 (부드럽게 넘어감) */
  follow(person, mode = 'follow', opts = null) {
    this.subject = person;
    this.mode = mode;
    this.opts = opts; // 이번 연출에서만 바꿀 값 (예: 측면 시점의 lookAhead)
  }

  /** 지금 모드에서 카메라가 있어야 할 자리 */
  desired(mode, outPos, outTarget) {
    const root = this.subject.root;
    const th = root.rotation.y;
    const f = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
    const r = new THREE.Vector3(Math.cos(th), 0, -Math.sin(th)); // 사람 기준 왼쪽
    const p = root.position;
    if (mode === 'side') {
      const S = { ...CAMC.side, ...(this.opts || {}) };
      outPos.copy(p).addScaledVector(r, S.flip ? S.right : -S.right).addScaledVector(f, S.forward).setY(S.up);
      outTarget.copy(p).addScaledVector(f, S.lookAhead).setY(S.lookUp);
    } else {
      const F = { ...(mode === 'close' ? CAMC.close : CAMC.follow), ...(this.opts || {}) };
      outPos.copy(p).addScaledVector(f, -F.back).setY(F.up);
      if (F.right) outPos.addScaledVector(r, -F.right);
      outTarget.copy(p).addScaledVector(f, F.ahead).setY(F.lookUp);
    }
    clampToRooms(outPos);
  }

  /** 고정 카메라를 ms 동안 옮김 (1인칭 연출 등) */
  moveTo(pos, target, ms, easing = ease.inOut) {
    this.mode = 'fixed';
    const p0 = this.pos.clone();
    const t0 = this.target.clone();
    return tween(ms, (e) => {
      this.pos.lerpVectors(p0, pos, e);
      this.target.lerpVectors(t0, target, e);
    }, easing);
  }

  /** 둘러보기 각도를 0으로 천천히 되돌림 */
  resetLook(ms = 700) {
    const y0 = this.look.yaw;
    const p0 = this.look.pitch;
    if (!y0 && !p0) return Promise.resolve();
    return tween(ms, (e) => {
      this.look.yaw = y0 * (1 - e);
      this.look.pitch = p0 * (1 - e);
    });
  }

  drag(dxPx, dyPx) {
    const L = CAMC.look;
    this.look.yaw = THREE.MathUtils.clamp(this.look.yaw - dxPx * 0.25, -L.yaw, L.yaw);
    this.look.pitch = THREE.MathUtils.clamp(this.look.pitch + dyPx * 0.18, -L.pitchDown, L.pitchUp);
  }

  update(dt) {
    if (this.mode !== 'fixed' && this.subject) {
      this.desired(this.mode, this._dp, this._dt);
      const k = 1 - Math.exp(-dt * 3.2);
      this.pos.lerp(this._dp, k);
      this.target.lerp(this._dt, k);
    }
    // 둘러보기: 카메라 자리는 그대로, 바라보는 방향만 돌림
    const dir = this.target.clone().sub(this.pos);
    if (this.look.yaw || this.look.pitch) {
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), D2R(this.look.yaw));
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      dir.applyAxisAngle(right, D2R(this.look.pitch));
    }
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.pos.clone().add(dir));
  }
}

export class Ceremony {
  constructor({ scene, rig, world }) {
    this.scene = scene;
    this.rig = rig;
    this.world = world;
    this.guest = null; // 내 아바타 (Person)
    this.chief = null; // 상주 (Person)
    this.viewMode = 'follow'; // 사용자가 고른 시점 (follow | side)
    this.added = [];
    this.addedSmoke = [];
  }

  setView(mode) {
    this.viewMode = mode;
    if (this.rig.mode !== 'fixed') this.rig.follow(this.guest, mode);
  }

  /** 시작: 로비에 서 있는 아바타 뒤로 카메라 */
  placeAtStart() {
    const G = LAYOUT.guest;
    const g = this.guest;
    g.root.position.set(G.start[0], 0, G.start[1]);
    g.root.rotation.y = Math.PI; // 빈소(-z) 쪽을 바라봄
    g.play('idle', 0);
    this.rig.follow(g, this.viewMode);
    this.rig.desired(this.viewMode, this.rig.pos, this.rig.target);
  }

  /** 점들을 따라 걷기 (자동) */
  async walkPath(points, speed = LAYOUT.guest.speed) {
    const g = this.guest;
    const pts = [new THREE.Vector3(g.root.position.x, 0, g.root.position.z), ...points.map(([x, z]) => new THREE.Vector3(x, 0, z))];
    const segs = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const len = pts[i].distanceTo(pts[i - 1]);
      if (len < 0.01) continue;
      segs.push({ a: pts[i - 1], b: pts[i], len, from: total });
      total += len;
    }
    if (!total) return;
    g.play('walk', 0.35);
    // 걷기 동작 속도를 이동 속도에 맞춤
    g.actions.walk.timeScale = speed / (g.info.sex === 'f' ? 1.0 : 1.05);
    const cur = new THREE.Vector3();
    await tween((total / speed) * 1000, (e) => {
      const d = e * total;
      const s = segs.find((x) => d <= x.from + x.len) || segs[segs.length - 1];
      cur.lerpVectors(s.a, s.b, (d - s.from) / s.len);
      g.root.position.copy(cur);
      const want = Math.atan2(s.b.x - s.a.x, s.b.z - s.a.z);
      g.root.rotation.y = lerpAngle(g.root.rotation.y, want, 0.15);
    }, ease.linear);
    g.play('idle', 0.5);
  }

  /** 제자리에서 방향 돌기 */
  turnTo(person, yaw, ms = 900) {
    const y0 = person.root.rotation.y;
    const dy = shortAngle(yaw - y0);
    return tween(ms, (e) => (person.root.rotation.y = y0 + dy * e), ease.inOut);
  }

  // 조문객: 로비 → 복도 → 빈소 조문 자리까지 걸어감
  async walkIn() {
    await this.walkPath(LAYOUT.guest.path);
    await this.turnTo(this.guest, Math.PI, 500);
  }

  // [분향] 손에서 향이 나타나 향로로
  async incense() {
    await this.rig.resetLook();
    this.rig.follow(this.guest, 'close');
    const g = this.guest;
    const top = this.world.incense.censerTop;
    const stick = makeIncenseStick(this.world.glowTex);
    const s = stick.group;
    this.scene.add(s);
    this.added.push(s);
    const lean = tween(1200, (e) => (g.bow.waist = 0.28 * e), ease.sine);
    const start = g.handWorld(new THREE.Vector3());
    start.y += 0.05;
    const end = new THREE.Vector3(top.x + 0.004, top.y + 0.02, top.z + 0.012);
    s.position.copy(start);
    s.rotation.set(-0.9, 0, -0.25);
    s.scale.setScalar(0.001);
    await tween(400, (e) => s.scale.setScalar(Math.max(0.001, e)));
    await tween(1800, (e) => {
      s.position.lerpVectors(start, end, e);
      s.position.y += Math.sin(e * Math.PI) * 0.12;
      s.rotation.x = -0.9 * (1 - e);
      s.rotation.z = -0.25 * (1 - e);
    });
    await lean;
    const y0 = s.position.y;
    await tween(450, (e) => (s.position.y = y0 - 0.035 * e));
    s.updateMatrixWorld(true);
    this.addedSmoke.push(this.world.smoke.addSource(stick.tipWorld()));
    await tween(1000, (e) => (g.bow.waist = 0.28 * (1 - e)), ease.sine);
    await wait(900);
    this.rig.follow(g, this.viewMode);
  }

  // [헌화] 국화 한 송이를 헌화대에 올림 (꽃은 영정 쪽으로)
  async flower() {
    await this.rig.resetLook();
    this.rig.follow(this.guest, 'close');
    const g = this.guest;
    const F = LAYOUT.flowerTable;
    const f = makeChrysanthemum();
    this.scene.add(f);
    this.added.push(f);
    const lean = tween(1200, (e) => (g.bow.waist = 0.3 * e), ease.sine);
    const start = g.handWorld(new THREE.Vector3());
    start.y += 0.15;
    const end = new THREE.Vector3(F.position[0] + 0.02, F.height + 0.02, F.position[2]);
    f.position.copy(start);
    f.rotation.set(-0.35, 0, 0);
    f.scale.setScalar(0.001);
    await tween(400, (e) => f.scale.setScalar(Math.max(0.001, e)));
    await tween(2100, (e) => {
      f.position.lerpVectors(start, end, e);
      f.position.y += Math.sin(e * Math.PI) * 0.25;
      f.rotation.x = THREE.MathUtils.lerp(-0.35, -Math.PI / 2, e);
    });
    await lean;
    await tween(1000, (e) => (g.bow.waist = 0.3 * (1 - e)), ease.sine);
    await wait(900);
    this.rig.follow(g, this.viewMode);
  }

  /** 측면에서 목례가 잘 보이도록 (몸을 비스듬히 보는 자리) */
  bowView(target) {
    this.rig.follow(target, 'side', { lookAhead: 1.1, right: 2.2, forward: -1.3, up: 1.7, flip: true }); // 상주 반대쪽 비스듬한 뒤에서 (영정과 함께)
  }

  // [절하기] 목례(기본) 또는 큰절(1인칭 시점)
  async bow(kind = 'mokrye') {
    await this.rig.resetLook();
    if (kind === 'keunjeol') {
      await this.firstPersonBows(2, 'portrait');
      return;
    }
    this.bowView(this.guest);
    await wait(1300);
    await this.guest.bowOnce({ depth: 1 });
    await wait(500);
    this.rig.follow(this.guest, this.viewMode);
  }

  // [상주와 맞절] 서로 마주 보고 절 → 인사말
  async mutualBow(kind, showCaption) {
    await this.rig.resetLook();
    const g = this.guest;
    const c = this.chief;
    const toChief = Math.atan2(c.root.position.x - g.root.position.x, c.root.position.z - g.root.position.z);
    const toGuest = Math.atan2(g.root.position.x - c.root.position.x, g.root.position.z - c.root.position.z);
    this.rig.follow(g, 'follow');
    await Promise.all([this.turnTo(g, toChief, 1200), this.turnTo(c, toGuest, 1200)]);
    await wait(500);
    if (kind === 'keunjeol') {
      // 1인칭으로 바꿔 상주를 보며 시선을 숙임, 상주는 깊이 목례
      const chiefBow = wait(600).then(() => c.bowOnce({ depth: 1.15, downMs: 1800, holdMs: 900, upMs: 1700 }));
      await this.firstPersonBows(1, 'chief');
      await chiefBow;
    } else {
      // 측면에서 두 사람이 함께 보이도록
      this.rig.follow(g, 'side', { lookAhead: 0.85, right: 3.0 });
      await wait(1200);
      await Promise.all([g.bowOnce({ depth: 0.9 }), wait(250).then(() => c.bowOnce({ depth: 1 }))]);
    }
    this.rig.follow(g, this.viewMode);
    await wait(400);
    await showCaption(0);
    await showCaption(1);
  }

  /**
   * 1인칭 큰절: 시점을 내 눈높이로 옮긴 뒤 시선이 바닥까지 숙여졌다 올라옴.
   * (몸 전체의 큰절 동작은 다음 단계에서 실제 사람 동작으로 만들 예정)
   */
  async firstPersonBows(times, lookAt) {
    const g = this.guest;
    const eye = g.eyeWorld(new THREE.Vector3());
    const yaw = g.root.rotation.y;
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    eye.addScaledVector(fwd, 0.12);
    const look = lookAt === 'chief' ? this.chief.eyeWorld(new THREE.Vector3()).setY(1.45) : v3(LAYOUT.portrait.position);
    await this.rig.moveTo(eye, look, 1200);
    g.setVisible(false);
    await wait(300);
    for (let i = 0; i < times; i++) {
      const pDown = eye.clone().addScaledVector(fwd, 0.3);
      pDown.y = 0.6;
      const tDown = eye.clone().addScaledVector(fwd, 1.4);
      tDown.y = 0;
      await this.rig.moveTo(pDown, tDown, 1600, ease.sine);
      await wait(700);
      await this.rig.moveTo(eye, look, 1600, ease.sine);
      if (i < times - 1) await wait(500);
    }
    await wait(300);
    g.setVisible(true);
    this.rig.follow(g, this.viewMode);
    await wait(800);
  }

  reset() {
    this.added.forEach((o) => this.scene.remove(o));
    this.added = [];
    this.addedSmoke.forEach((s) => this.world.smoke.removeSource(s));
    this.addedSmoke = [];
    if (this.chief) {
      this.chief.root.rotation.y = LAYOUT.chief.facingY;
      this.chief.bow.waist = this.chief.bow.neck = 0;
    }
    if (this.guest) {
      this.guest.bow.waist = this.guest.bow.neck = 0;
      this.guest.setVisible(true);
    }
  }
}

function shortAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
function lerpAngle(a, b, t) {
  return a + shortAngle(b - a) * t;
}
