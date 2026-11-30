// 사람(조문객·상주) 3D 모델
// 모델·동작 출처: Microsoft Rocketbox Avatar Library (MIT License) — README 참고
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tween, ease } from './tween.js';

const BASE = import.meta.env.BASE_URL + 'models/';

// 선택 가능한 조문객 4종 + 상주 (모두 검정 상복으로 텍스처 수정)
export const PEOPLE = {
  m: { file: 'guest_m.glb', sex: 'm', height: 1.74, label: '남성 조문객' },
  f: { file: 'guest_f.glb', sex: 'f', height: 1.63, label: '여성 조문객' },
  m_mid: { file: 'guest_m_mid.glb', sex: 'm', height: 1.71, label: '중년 남성' },
  f_mid: { file: 'guest_f_mid.glb', sex: 'f', height: 1.6, label: '중년 여성' },
  chief: { file: 'chief.glb', sex: 'm', height: 1.73, label: '상주' },
};

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const load = (file) => {
  if (!cache.has(file)) cache.set(file, loader.loadAsync(BASE + file));
  return cache.get(file);
};

let clipsPromise;
function loadClips() {
  clipsPromise ||= load('anims.glb').then((g) => Object.fromEntries(g.animations.map((c) => [c.name, c])));
  return clipsPromise;
}

/** 필요한 모델을 미리 받아 둠 */
export function preload(ids) {
  return Promise.all([loadClips(), ...ids.map((id) => load(PEOPLE[id].file))]);
}

const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _axis = new THREE.Vector3();

export class Person {
  /** @returns {Promise<Person>} */
  static async create(id) {
    const [clips, gltf] = await Promise.all([loadClips(), load(PEOPLE[id].file)]);
    return new Person(id, SkeletonUtils.clone(gltf.scene), clips);
  }

  constructor(id, model, clips) {
    this.id = id;
    this.info = PEOPLE[id];
    this.root = new THREE.Group(); // 발 밑 중심, +z 방향을 바라봄
    this.root.name = 'person:' + id;
    this.model = model;
    model.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false; // 스키닝 때문에 경계가 틀어져 깜빡이는 것 방지
        const ms = [].concat(o.material);
        ms.forEach((m) => {
          m.envMapIntensity = 0.6;
          if (m.map) m.map.anisotropy = 4;
        });
      }
    });
    this.root.add(model);
    const find = (re) => {
      let b = null;
      model.traverse((o) => {
        if (!b && o.isBone && re.test(o.name)) b = o;
      });
      return b;
    };
    this.bones = {
      spine: find(/Spine$/),
      spine1: find(/Spine1$/),
      spine2: find(/Spine2$/),
      neck: find(/Neck$/),
      head: find(/Head$/),
      rHand: find(/R_Hand$/),
      lHand: find(/L_Hand$/),
      lUpperArm: find(/L_UpperArm$/),
      rUpperArm: find(/R_UpperArm$/),
      lForearm: find(/L_Forearm$/),
      rForearm: find(/R_Forearm$/),
      lFoot: find(/L_Foot$/),
      lThigh: find(/L_Thigh$/),
      rThigh: find(/R_Thigh$/),
    };
    // 키에 맞춰 크기 조정: 원본(cm)의 머리 뼈 높이 ≈ 키의 0.89 (발은 원점)
    model.updateMatrixWorld(true);
    const headY = this.bones.head.getWorldPosition(new THREE.Vector3()).y - this.root.getWorldPosition(new THREE.Vector3()).y;
    model.scale.multiplyScalar((this.info.height * 0.89) / headY);

    this.mixer = new THREE.AnimationMixer(model);
    const sx = this.info.sex;
    const pick = (n) => clips[`${sx}_${n}`] || clips[`m_${n}`];
    this.actions = {
      walk: this.mixer.clipAction(pick('walk_slow_01')),
      idle: this.mixer.clipAction(pick('idle_neutral_01')),
      sit: this.mixer.clipAction(pick('sit_chair_breathe_01')),
    };
    this.current = null;
    // 절: 허리(waist)와 목(neck)을 0~1로 따로 숙임
    this.bow = { waist: 0, neck: 0 };
    this.bowDeg = { waist: 42, neck: 18 };
    this._applied = [];
    this.armFollow = 1; // 절할 때 팔을 다리 쪽으로 붙이는 정도 (0 = 몸통 따라감)
    this.play('idle', 0);
  }

  play(name, fade = 0.4) {
    const next = this.actions[name];
    if (this.current === next) return;
    // 앉기 동작은 원본에서 몸 전체 높이(Bip01)가 빠져 있어 모델을 의자 높이로 내림
    this.model.position.y = name === 'sit' ? -0.31 : 0;
    next.reset().setEffectiveWeight(1).play();
    if (this.current && fade > 0) this.current.crossFadeTo(next, fade, false);
    else if (this.current) this.current.stop();
    this.current = next;
  }

  /** 동작 시작 위치를 랜덤하게 (여러 사람이 똑같이 움직이지 않도록) */
  desync() {
    if (this.current) this.current.time = Math.random() * this.current.getClip().duration;
  }

  update(dt) {
    if (dt <= 0) return;
    // 지난 프레임에 덧붙인 절 회전을 먼저 되돌림 (동작 값이 그대로면 mixer가 다시 쓰지 않아 누적되므로)
    for (let i = this._applied.length - 1; i >= 0; i--) {
      const [bone, q] = this._applied[i];
      bone.quaternion.premultiply(q.invert());
    }
    this._applied.length = 0;
    this.mixer.update(dt);
    if (this.bow.waist > 0 || this.bow.neck > 0) this.applyBow();
  }

  // 몸의 '오른쪽' 축을 기준으로 척추 마디마다 나눠 숙임 → 허리부터 자연스럽게 굽음
  applyBow() {
    const { spine, spine1, spine2, neck, head, lThigh, rThigh } = this.bones;
    const d = THREE.MathUtils.degToRad;
    const w = this.bow.waist * d(this.bowDeg.waist);
    const n = this.bow.neck * d(this.bowDeg.neck);
    // Biped 뼈대는 허벅지가 Spine 아래에 붙어 있어서, Spine을 숙인 만큼 허벅지는 되돌려 다리를 곧게 유지
    const parts = [
      [spine, w * 0.5],
      [lThigh, -w * 0.5],
      [rThigh, -w * 0.5],
      [spine1, w * 0.3],
      [spine2, w * 0.2],
      [neck, n * 0.5],
      [head, n * 0.5],
      // 팔: 몸통이 숙여진 만큼 되돌리고 조금 더 뒤로 → 팔이 다리에 붙어 손이 허벅지 앞을 따라 내려감
      [this.bones.lUpperArm, -w * (this.armK ?? 1.05) * this.armFollow],
      [this.bones.rUpperArm, -w * (this.armK ?? 1.05) * this.armFollow],
    ];
    this.root.updateMatrixWorld(true);
    _axis.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q)); // 몸 기준 오른쪽
    for (const [bone, angle] of parts) {
      if (!bone || !angle) continue;
      bone.parent.getWorldQuaternion(_pq);
      // 월드 축 → 부모 기준 축으로 변환 후 회전을 덧붙임
      const local = _axis.clone().applyQuaternion(_pq.clone().invert());
      const dq = new THREE.Quaternion().setFromAxisAngle(local, angle);
      bone.quaternion.premultiply(dq);
      this._applied.push([bone, dq]);
      bone.updateMatrixWorld(true);
    }
  }

  /**
   * 목례 한 번: 허리가 먼저 천천히 숙여지고 목이 조금 늦게 따라감.
   * depth: 1 = 기본 깊이 (허리 42°, 목 18°)
   */
  async bowOnce({ depth = 1, downMs = 1700, holdMs = 900, upMs = 1600 } = {}) {
    const b = this.bow;
    await Promise.all([
      tween(downMs, (e) => (b.waist = e * depth), ease.sine),
      tween(downMs + 300, (e) => (b.neck = Math.max(0, (e - 0.15) / 0.85) * depth), ease.sine),
    ]);
    await tween(holdMs, () => {});
    await Promise.all([
      tween(upMs, (e) => (b.neck = (1 - e) * depth), ease.sine),
      tween(upMs + 200, (e) => (b.waist = (1 - Math.max(0, (e - 0.1) / 0.9)) * depth), ease.sine),
    ]);
    b.waist = b.neck = 0;
  }

  /** 눈높이 (1인칭 전환용) */
  eyeWorld(target = new THREE.Vector3()) {
    const h = this.bones.head;
    if (h) {
      h.getWorldPosition(target);
      target.y += 0.06;
      return target;
    }
    return this.root.localToWorld(target.set(0, this.info.height - 0.1, 0));
  }

  handWorld(target = new THREE.Vector3()) {
    return (this.bones.rHand || this.root).getWorldPosition(target);
  }

  setVisible(v) {
    this.model.visible = v;
  }
}

/** 상주 완장 (왼팔에 흰 줄 두 개) */
export function addArmband(person) {
  const arm = person.bones.lUpperArm;
  if (!arm) return;
  const g = new THREE.Group();
  const black = new THREE.MeshLambertMaterial({ color: 0x0c0c0c });
  const white = new THREE.MeshLambertMaterial({ color: 0xe8e5de });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), black);
  band.scale.set(1, 1, 1);
  g.add(band);
  for (const y of [-0.22, 0.22]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(1.01, 1.01, 0.12, 16, 1, true), white);
    s.position.y = y;
    g.add(s);
  }
  arm.add(g);
  // 원본 단위(cm) 기준 뼈 공간에 맞춰 배치 — 위팔 중간쯤, 뼈 방향(x축)을 따라 감음
  g.rotation.z = Math.PI / 2;
  g.position.set(12, 0, 0);
  g.scale.set(5.2, 7, 5.2);
  person.armband = g;
}
