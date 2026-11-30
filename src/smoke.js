// 가는 향 연기 — 작은 반투명 입자들이 천천히 흔들리며 올라갑니다.
import * as THREE from 'three';

const MAX = 240;
const LIFE = 4.2; // 초
const RATE = 9; // 초당 입자 수 (향 1개당)

export class Smoke {
  constructor(renderer) {
    this.renderer = renderer;
    this.sources = []; // { pos: Vector3, acc }
    this.p = Array.from({ length: MAX }, () => ({ alive: false, age: 0, x: 0, y: 0, z: 0, ox: 0, oz: 0, seed: 0 }));

    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3);
    this.alpha = new Float32Array(MAX);
    this.size = new Float32Array(MAX);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float aAlpha; attribute float aSize;
        uniform float uScale; varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uScale / -mv.z;
          vAlpha = aAlpha;
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(0.86, 0.86, 0.84), a * vAlpha);
        }`,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
  }

  addSource(pos) {
    const s = { pos: pos.clone(), acc: Math.random() };
    this.sources.push(s);
    return s;
  }

  removeSource(s) {
    this.sources = this.sources.filter((x) => x !== s);
  }

  /** 카메라 화각·화면 높이에 맞춰 입자 크기 보정 */
  setViewport(heightPx, fovDeg) {
    this.material.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
  }

  update(dt, t) {
    for (const s of this.sources) {
      s.acc += dt * RATE;
      while (s.acc >= 1) {
        s.acc -= 1;
        const p = this.p.find((q) => !q.alive);
        if (!p) break;
        Object.assign(p, { alive: true, age: 0, x: s.pos.x, y: s.pos.y, z: s.pos.z, ox: s.pos.x, oz: s.pos.z, seed: Math.random() * 100 });
      }
    }
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i];
      if (p.alive) {
        p.age += dt;
        if (p.age > LIFE) p.alive = false;
      }
      if (!p.alive) {
        this.alpha[i] = 0;
        continue;
      }
      const k = p.age / LIFE;
      p.y += dt * (0.11 + k * 0.05);
      const sway = k * k * 0.09;
      this.pos[i * 3] = p.ox + Math.sin(t * 0.9 + p.y * 7 + p.seed * 0.02) * sway;
      this.pos[i * 3 + 1] = p.y;
      this.pos[i * 3 + 2] = p.oz + Math.cos(t * 0.7 + p.y * 5) * sway * 0.6;
      this.alpha[i] = Math.min(1, p.age * 3) * (1 - k) * 0.28;
      this.size[i] = 0.012 + k * 0.07;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
  }

  clearParticles() {
    this.p.forEach((p) => (p.alive = false));
  }
}
