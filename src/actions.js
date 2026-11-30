// 카메라 이동과 조문 연출 (분향 · 헌화 · 절 · 맞절)
import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { tween, wait, ease } from './tween.js';
import { makeIncenseStick, makeChrysanthemum } from './scene.js';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const CAM = LAYOUT.cameras;

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.target = new THREE.Vector3();
  }
  set(station) {
    this.pos.copy(v3(station.pos));
    this.target.copy(v3(station.target));
    this.apply();
  }
  apply() {
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.target);
  }
  moveTo(pos, target, ms, easing = ease.inOut) {
    const p0 = this.pos.clone();
    const t0 = this.target.clone();
    return tween(ms, (e) => {
      this.pos.lerpVectors(p0, pos, e);
      this.target.lerpVectors(t0, target, e);
      this.apply();
    }, easing);
  }
  go(station, ms) {
    return this.moveTo(v3(station.pos), v3(station.target), ms);
  }
}

export class Ceremony {
  constructor({ scene, rig, world }) {
    this.scene = scene;
    this.rig = rig;
    this.world = world; // createScene() 결과
    this.added = []; // 연출로 추가한 물체 (처음으로 돌아갈 때 제거)
    this.addedSmoke = [];
  }

  // 입장: 입구 → 영정 앞
  async enter() {
    this.rig.set(CAM.entrance);
    await this.rig.go(CAM.front, 3200);
  }

  // [분향] 향을 향로에 꽂고 연기가 오른다
  async incense() {
    await this.rig.go(CAM.incense, 1400);
    const top = this.world.incense.censerTop;
    const stick = makeIncenseStick(this.world.glowTex);
    const g = stick.group;
    this.scene.add(g);
    this.added.push(g);

    // 조문객 손 위치(화면 아래 앞쪽)에서 비스듬히 나타나 향로로
    const start = new THREE.Vector3(top.x + 0.12, top.y + 0.3, top.z + 0.55);
    const end = new THREE.Vector3(top.x + 0.004, top.y + 0.02, top.z + 0.012);
    g.position.copy(start);
    g.rotation.set(-0.9, 0, -0.25);
    g.scale.setScalar(0.001);
    await tween(400, (e) => g.scale.setScalar(Math.max(0.001, e)));
    await tween(1700, (e) => {
      g.position.lerpVectors(start, end, e);
      g.position.y += Math.sin(e * Math.PI) * 0.08; // 살짝 들어 올렸다 내림
      g.rotation.x = -0.9 * (1 - e);
      g.rotation.z = -0.25 * (1 - e);
    });
    // 꽂기
    const y0 = g.position.y;
    await tween(450, (e) => (g.position.y = y0 - 0.035 * e));
    g.updateMatrixWorld(true);
    this.addedSmoke.push(this.world.smoke.addSource(stick.tipWorld()));
    await wait(1500);
    await this.rig.go(CAM.front, 1200);
  }

  // [헌화] 국화 한 송이를 헌화대에 올린다 (꽃은 영정 쪽으로)
  async flower() {
    await this.rig.go(CAM.flower, 1400);
    const F = LAYOUT.flowerTable;
    const f = makeChrysanthemum(this.world.flowerTex);
    this.scene.add(f);
    this.added.push(f);

    const start = new THREE.Vector3(F.position[0] + 0.1, F.height + 0.45, F.position[2] + 0.75);
    const end = new THREE.Vector3(F.position[0] + 0.02, F.height + 0.02, F.position[2]);
    f.position.copy(start);
    f.rotation.set(-0.35, 0, 0); // 들고 있는 자세 (꽃이 위)
    f.scale.setScalar(0.001);
    await tween(400, (e) => f.scale.setScalar(Math.max(0.001, e)));
    await tween(2000, (e) => {
      f.position.lerpVectors(start, end, e);
      f.position.y += Math.sin(e * Math.PI) * 0.06;
      f.rotation.x = THREE.MathUtils.lerp(-0.35, -Math.PI / 2, e); // 눕히기 (꽃이 영정 쪽)
    });
    await wait(1200);
    await this.rig.go(CAM.front, 1200);
  }

  // 카메라로 표현하는 큰절 1회 (시선이 바닥으로 내려갔다 올라옴)
  async bowOnce({ depth = 1, downMs = 1500, holdMs = 700, upMs = 1500 } = {}) {
    const p0 = this.rig.pos.clone();
    const t0 = this.rig.target.clone();
    const fwd = t0.clone().sub(p0).setY(0).normalize();
    const pDown = p0.clone().add(fwd.clone().multiplyScalar(0.25 * depth));
    pDown.y = THREE.MathUtils.lerp(p0.y, 0.6, depth);
    const tDown = p0.clone().add(fwd.clone().multiplyScalar(1.4));
    tDown.y = THREE.MathUtils.lerp(t0.y, 0.0, depth);
    await this.rig.moveTo(pDown, tDown, downMs, ease.sine);
    await wait(holdMs);
    await this.rig.moveTo(p0, t0, upMs, ease.sine);
  }

  // [절하기] 고인께 두 번
  async bow() {
    await this.rig.go(CAM.bow, 1200);
    await wait(300);
    await this.bowOnce();
    await wait(500);
    await this.bowOnce();
    await wait(400);
  }

  // [상주와 맞절] 상주 쪽으로 돌고 함께 절한 뒤 인사말
  async mutualBow(showCaption) {
    await this.rig.go(CAM.mourner, 1800);
    await wait(300);
    const hip = this.world.mourner.hip;
    // 조문객(카메라)은 얕게 숙여 상주가 보이도록, 상주는 깊게 숙임
    const camBow = this.bowOnceShallow();
    await tween(1500, (e) => (hip.rotation.x = 1.15 * e), ease.sine);
    await wait(700);
    await tween(1500, (e) => (hip.rotation.x = 1.15 * (1 - e)), ease.sine);
    await camBow;
    await wait(300);
    await showCaption(0);
    await showCaption(1);
  }

  async bowOnceShallow() {
    const p0 = this.rig.pos.clone();
    const t0 = this.rig.target.clone();
    const pDown = p0.clone();
    pDown.y = 1.2;
    const tDown = t0.clone();
    tDown.y = 0.55;
    await this.rig.moveTo(pDown, tDown, 1500, ease.sine);
    await wait(700);
    await this.rig.moveTo(p0, t0, 1500, ease.sine);
  }

  // 처음 상태로 되돌리기
  reset() {
    this.added.forEach((o) => this.scene.remove(o));
    this.added = [];
    this.addedSmoke.forEach((s) => this.world.smoke.removeSource(s));
    this.addedSmoke = [];
    this.world.mourner.hip.rotation.x = 0;
    this.rig.set(CAM.entrance);
  }
}
