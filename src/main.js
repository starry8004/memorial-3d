import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { CONTENT } from './content.js';
import { createScene } from './scene.js';
import { CameraRig, Ceremony } from './actions.js';
import { tickTweens, wait } from './tween.js';

// ------------------------------------------------------------ 렌더러
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 40);
const world = createScene(renderer);
const rig = new CameraRig(camera);
const ceremony = new Ceremony({ scene: world.scene, rig, world });
rig.set(LAYOUT.cameras.entrance);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 세로 화면에서도 좌우가 충분히 보이도록 세로 화각 자동 계산
  const C = LAYOUT.camera;
  const needV = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(C.minHorizontalFov) / 2) / camera.aspect));
  camera.fov = THREE.MathUtils.clamp(needV, C.minFov, C.maxFov);
  camera.updateProjectionMatrix();
  world.smoke.setViewport(h * renderer.getPixelRatio(), camera.fov);
}
window.addEventListener('resize', resize);
resize();

// ------------------------------------------------------------ 렌더 루프
const clock = new THREE.Clock();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  tickTweens(now);
  world.smoke.update(dt, t);
  for (const f of world.flames) {
    const k = 1 + Math.sin(t * 13 + f.seed) * 0.06 + Math.sin(t * 7.3 + f.seed * 2) * 0.05;
    f.flame.scale.set(1, k, 1);
    f.glow.material.opacity = 0.65 + (k - 1) * 2;
  }
  renderer.render(world.scene, camera);
});

// ------------------------------------------------------------ UI
const $ = (id) => document.getElementById(id);
const screens = { start: $('start'), ceremony: $('ceremony'), finish: $('finish') };
const btnEnter = $('btn-enter');
const btnStep = $('btn-step');
const hint = $('hint');
const progress = document.querySelector('.progress');
const caption = $('caption');

// 문구 채우기 (content.js 한 곳에서 관리)
document.querySelectorAll('[data-text]').forEach((el) => {
  const val = el.dataset.text.split('.').reduce((o, k) => o?.[k], CONTENT);
  if (typeof val === 'string') el.textContent = val;
});
const A = CONTENT.account;
document.querySelector('.account__bank').textContent = A.bank;
document.querySelector('.account__number').textContent = A.number;
document.querySelector('.account__holder').textContent = `예금주 ${A.holder}`;
document.querySelector('.account__note').textContent = A.note;
progress.innerHTML = CONTENT.steps.map((s) => `<li>${s.button.replace('하기', '')}</li>`).join('');

function show(name) {
  for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
}

let stepIndex = 0;
let busy = false;
const runners = {
  incense: () => ceremony.incense(),
  flower: () => ceremony.flower(),
  bow: () => ceremony.bow(),
  mutual: () => ceremony.mutualBow(showCaption),
};

function renderStep() {
  const s = CONTENT.steps[stepIndex];
  [...progress.children].forEach((li, i) => {
    li.className = i < stepIndex ? 'is-done' : i === stepIndex ? 'is-current' : '';
  });
  hint.textContent = s.hint;
  btnStep.textContent = s.button;
  btnStep.disabled = false;
  btnStep.classList.add('is-waiting');
}

async function showCaption(i) {
  const c = CONTENT.captions[i];
  caption.querySelector('.caption__who').textContent = c.who;
  caption.querySelector('.caption__text').textContent = c.text;
  caption.hidden = false;
  caption.style.animation = 'none';
  void caption.offsetWidth; // 페이드 애니메이션 재시작
  caption.style.animation = '';
  await wait(2800);
  caption.hidden = true;
  await wait(250);
}

btnStep.addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  const s = CONTENT.steps[stepIndex];
  btnStep.disabled = true;
  btnStep.classList.remove('is-waiting');
  btnStep.textContent = '…';
  hint.textContent = s.doing;
  await runners[s.id]();
  busy = false;
  stepIndex++;
  if (stepIndex < CONTENT.steps.length) renderStep();
  else finish();
});

btnEnter.addEventListener('click', async () => {
  btnEnter.disabled = true;
  screens.start.classList.add('is-leaving');
  const entering = ceremony.enter();
  await wait(900);
  show('ceremony');
  screens.start.classList.remove('is-leaving');
  stepIndex = 0;
  progress.style.visibility = 'hidden';
  hint.textContent = '빈소로 들어가고 있습니다';
  btnStep.textContent = '…';
  btnStep.disabled = true;
  await entering;
  progress.style.visibility = '';
  renderStep();
});

function finish() {
  show('finish');
  $('guestbook').hidden = false;
  $('guestbook-done').hidden = true;
  $('guestbook').reset();
}

$('guestbook').addEventListener('submit', (e) => {
  e.preventDefault(); // 시안: 저장하지 않음
  $('guestbook').hidden = true;
  $('guestbook-done').hidden = false;
});

$('btn-copy').addEventListener('click', async () => {
  const text = `${A.bank} ${A.number}`;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast('계좌번호를 복사했습니다 (가상 계좌)');
});

$('btn-restart').addEventListener('click', () => {
  ceremony.reset();
  show('start');
  btnEnter.disabled = false;
});

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2000);
}

// 첫 프레임이 그려진 뒤 버튼 활성화
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    btnEnter.disabled = false;
    btnEnter.textContent = '조문하기';
  }),
);

// 점검용: 주소 끝에 ?view=front 처럼 붙이면 해당 카메라 지점으로 바로 이동
const view = new URLSearchParams(location.search).get('view');
if (view && LAYOUT.cameras[view]) {
  show('ceremony');
  rig.set(LAYOUT.cameras[view]);
  stepIndex = 0;
  renderStep();
}
