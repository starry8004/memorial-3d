import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { CONTENT } from './content.js';
import { createScene } from './scene.js';
import { CameraRig, Ceremony } from './actions.js';
import { tickTweens, wait } from './tween.js';
import { Person, PEOPLE, preload, addArmband } from './people.js';
import { SAMPLE, readFuneralFromLocation, loadLocalPhoto, formatDateTime, placeText } from './funeral.js';

// ------------------------------------------------------------ 장례 정보 (조문 링크 또는 예시)
const fromLink = readFuneralFromLocation();
const F = fromLink || SAMPLE;
// 영정 사진: 사진을 고른 그 기기에서만 보임 (시안). 그 외에는 기본 실루엣
const localPhoto = loadLocalPhoto(F.photoId);
// 예시(링크 없음)에서는 AI로 만든 가상 인물 영정, 조문 링크에서 사진이 없으면 실루엣
const SAMPLE_PORTRAIT = './sample-portrait.jpg';
const photoSrc = localPhoto || (fromLink ? './portrait.svg' : SAMPLE_PORTRAIT);
const isSamplePortrait = photoSrc === SAMPLE_PORTRAIT;
const tabletText = fromLink ? ['故', ...F.name.replace(/\s/g, '').slice(0, 6), '靈', '位'] : CONTENT.sampleTabletText;

// ------------------------------------------------------------ 렌더러
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
const world = createScene(renderer, { portraitUrl: photoSrc, tabletText, funeral: F, aiPortrait: isSamplePortrait });
const rig = new CameraRig(camera);
const ceremony = new Ceremony({ scene: world.scene, rig, world });
const I = LAYOUT.camera.intro;
rig.set(new THREE.Vector3(...I.pos), new THREE.Vector3(...I.target));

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

// ------------------------------------------------------------ 사람들
const people = []; // 매 프레임 동작 갱신
let chief = null;
let guest = null;
const lounge = [];

async function setupChief() {
  chief = await Person.create('chief');
  addArmband(chief);
  const C = LAYOUT.chief;
  chief.root.position.set(C.position[0], 0, C.position[2]);
  chief.root.rotation.y = C.facingY;
  chief.desync();
  world.scene.add(chief.root);
  people.push(chief);
  ceremony.chief = chief;
}

/** 라운지에 앉은 조문객 (내가 고른 모습과 겹치지 않게) */
async function setupLounge(exclude) {
  lounge.splice(0).forEach((p) => {
    world.scene.remove(p.root);
    people.splice(people.indexOf(p), 1);
  });
  const ids = ['m', 'f_mid', 'm_mid', 'f'].filter((id) => id !== exclude);
  while (ids.length < LAYOUT.loungeGuests.length) ids.push(ids[ids.length % 3]);
  await Promise.all(
    LAYOUT.loungeGuests.map(async (spot, i) => {
      const p = await Person.create(ids[i]);
      p.play('sit', 0);
      p.desync();
      p.root.position.set(spot.at[0], 0, spot.at[1]);
      p.root.rotation.y = spot.facingY;
      world.scene.add(p.root);
      people.push(p);
      lounge.push(p);
    }),
  );
}

async function setupGuest(id) {
  if (guest) {
    world.scene.remove(guest.root);
    people.splice(people.indexOf(guest), 1);
  }
  guest = await Person.create(id);
  world.scene.add(guest.root);
  people.push(guest);
  ceremony.guest = guest;
}

// ------------------------------------------------------------ 렌더 루프
const clock = new THREE.Clock();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  tickTweens(now);
  for (const p of people) p.update(dt);
  rig.update(dt);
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
const btnAlt = $('btn-alt');
const btnView = $('btn-view');
const btnBgm = $('btn-bgm');
const hint = $('hint');
const progress = document.querySelector('.progress');
const caption = $('caption');

document.querySelectorAll('[data-text]').forEach((el) => {
  const val = el.dataset.text.split('.').reduce((o, k) => o?.[k], CONTENT);
  if (typeof val === 'string') el.textContent = val;
});

// 장례 정보 채우기 (링크에서 온 값은 항상 textContent로만 넣음)
document.title = `고(故) ${F.name}님 온라인 조문 (시안)`;
$('start-title').textContent = `고(故) ${F.name}님`;
$('start-photo').src = photoSrc;
$('ai-note').hidden = !isSamplePortrait;
fillRows($('start-info'), [
  ['빈소', placeText(F)],
  ['발인', formatDateTime(F.departure)],
  ['상주', F.chief],
], 'dl');
$('link-create').hidden = !!fromLink; // 조문객에게는 개설 링크를 보이지 않음
document.documentElement.classList.remove('has-link');

// 상단 정보 띠
$('band-photo').src = photoSrc;
$('band-name').textContent = `故 ${F.name} 님`;
$('band-place').textContent = placeText(F);
fillRows($('band-rows'), [
  ['입관', formatDateTime(F.encoffin)],
  ['발인', formatDateTime(F.departure)],
  ['장지', F.burial],
  ['상주', F.chief],
], 'span');

function fillRows(el, rows, kind) {
  el.innerHTML = '';
  for (const [k, v] of rows.filter(([, x]) => x)) {
    if (kind === 'dl') {
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      row.append(dt, dd);
      el.append(row);
    } else {
      const s = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = k;
      s.append(b, document.createTextNode(v));
      el.append(s);
    }
  }
}

$('greeting-card').hidden = !F.greeting;
$('greeting-text').textContent = F.greeting;
$('greeting-from').textContent = F.chief ? `상주 ${F.chief} 올림` : '';
$('account-card').hidden = !F.showAccount || !F.account;
document.querySelector('.account__bank').textContent = F.bank;
document.querySelector('.account__number').textContent = F.account;
document.querySelector('.account__holder').textContent = F.holder ? `예금주 ${F.holder}` : '';
document.querySelector('.account__note').textContent = fromLink ? '' : CONTENT.accountNoteSample;
progress.innerHTML = CONTENT.steps.map((s) => `<li>${s.id === 'bow' ? '절' : s.button.replace('하기', '')}</li>`).join('');

function show(name) {
  for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
  document.body.classList.toggle('in-ceremony', name === 'ceremony');
}

// ---------- 아바타 고르기
let picked = 'm';
document.querySelectorAll('.pick__item').forEach((b) => {
  b.addEventListener('click', () => {
    picked = b.dataset.id;
    document.querySelectorAll('.pick__item').forEach((x) => {
      x.classList.toggle('is-on', x === b);
      x.setAttribute('aria-checked', String(x === b));
    });
  });
});

/** 선택 버튼에 넣을 작은 전신 그림 (모델을 직접 렌더링) */
async function makeThumbs() {
  const w = 120, h = 160;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xfff3e6, 0x222222, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6);
  dl.position.set(1, 2, 3);
  sc.add(dl);
  const cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 20);
  cam.position.set(0.45, 1.05, 4.2);
  cam.lookAt(0, 0.86, 0);
  for (const id of ['m', 'f', 'm_mid', 'f_mid']) {
    const p = await Person.create(id);
    p.update(0.5);
    p.root.rotation.y = 0.25;
    sc.add(p.root);
    r.render(sc, cam);
    const url = r.domElement.toDataURL('image/png');
    sc.remove(p.root);
    const img = document.querySelector(`.pick__item[data-id="${id}"] .pick__img`);
    if (img) img.style.backgroundImage = `url(${url})`;
  }
  r.dispose();
  r.forceContextLoss();
}

// ---------- 시점 / 배경음악 / 둘러보기
btnView.textContent = CONTENT.view.side;
btnView.addEventListener('click', () => {
  const side = ceremony.viewMode !== 'side';
  ceremony.setView(side ? 'side' : 'follow');
  btnView.textContent = side ? CONTENT.view.back : CONTENT.view.side;
});

const bgm = $('bgm');
btnBgm.textContent = CONTENT.bgmLabel.off;
btnBgm.addEventListener('click', async () => {
  if (!CONTENT.bgm.src) return toast(CONTENT.bgmLabel.empty);
  if (bgm.paused) {
    if (!bgm.src) bgm.src = CONTENT.bgm.src;
    try {
      await bgm.play();
    } catch {
      return;
    }
  } else bgm.pause();
  btnBgm.setAttribute('aria-pressed', String(!bgm.paused));
  btnBgm.textContent = bgm.paused ? CONTENT.bgmLabel.off : CONTENT.bgmLabel.on;
});

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (screens.ceremony.hidden) return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  rig.drag(e.clientX - drag.x, e.clientY - drag.y);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
const endDrag = () => (drag = null);
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.style.touchAction = 'none';

// ---------- 조문 단계
let stepIndex = 0;
let busy = false;
const runners = {
  incense: () => ceremony.incense(),
  flower: () => ceremony.flower(),
  bow: (kind) => ceremony.bow(kind),
  mutual: (kind) => ceremony.mutualBow(kind, showCaption),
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
  btnAlt.hidden = !s.alt;
  if (s.alt) {
    btnAlt.textContent = s.alt.button;
    btnAlt.disabled = false;
  }
}

async function runStep(kind) {
  if (busy) return;
  busy = true;
  const s = CONTENT.steps[stepIndex];
  btnStep.disabled = true;
  btnAlt.disabled = true;
  btnStep.classList.remove('is-waiting');
  btnStep.textContent = '…';
  btnAlt.hidden = true;
  hint.textContent = kind === 'keunjeol' && s.alt ? s.alt.doing : s.doing;
  await runners[s.id](kind);
  busy = false;
  stepIndex++;
  if (stepIndex < CONTENT.steps.length) renderStep();
  else finish();
}
btnStep.addEventListener('click', () => runStep('mokrye'));
btnAlt.addEventListener('click', () => runStep('keunjeol'));

async function showCaption(i) {
  const c = CONTENT.captions[i];
  caption.querySelector('.caption__who').textContent = c.who;
  caption.querySelector('.caption__text').textContent = c.text;
  caption.hidden = false;
  caption.style.animation = 'none';
  void caption.offsetWidth;
  caption.style.animation = '';
  await wait(2800);
  caption.hidden = true;
  await wait(250);
}

btnEnter.addEventListener('click', async () => {
  btnEnter.disabled = true;
  btnEnter.textContent = '빈소로 안내합니다…';
  await Promise.all([setupGuest(picked), setupLounge(picked)]);
  ceremony.reset();
  ceremony.placeAtStart();
  screens.start.classList.add('is-leaving');
  await wait(900);
  show('ceremony');
  screens.start.classList.remove('is-leaving');
  stepIndex = 0;
  progress.style.visibility = 'hidden';
  btnAlt.hidden = true;
  hint.textContent = CONTENT.walking;
  btnStep.textContent = '…';
  btnStep.disabled = true;
  if (!sessionStorage.getItem('drag-hint')) {
    toast(CONTENT.dragHint, 3500);
    sessionStorage.setItem('drag-hint', '1');
  }
  await wait(400);
  await ceremony.walkIn();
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
  const text = `${F.bank} ${F.account}`.trim();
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
  toast('계좌번호를 복사했습니다');
});

$('btn-restart').addEventListener('click', () => {
  ceremony.reset();
  rig.set(new THREE.Vector3(...I.pos), new THREE.Vector3(...I.target));
  show('start');
  btnEnter.disabled = false;
  btnEnter.textContent = '조문 시작하기';
});

let toastTimer;
function toast(msg, ms = 2000) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}

// ------------------------------------------------------------ 준비: 모델을 받은 뒤 버튼 활성화
(async () => {
  try {
    await preload(Object.keys(PEOPLE));
    await setupChief();
    await makeThumbs();
  } catch (e) {
    console.error(e);
  }
  btnEnter.disabled = false;
  btnEnter.textContent = '조문 시작하기';
  window.__ready = true;
  devView();
})();

// 점검용: ?view=hall | corridor | lobby | lounge  (해당 지점을 바로 보기)
function devView() {
  const v = new URLSearchParams(location.search).get('view');
  const spots = {
    hall: [[0, 1.7, 1.8], [0, 1.4, -5]],
    corridor: [[0.3, 1.7, 11], [0, 1.4, 3]],
    lobby: [[0, 2.4, 18.6], [0, 1.2, 12]],
    lounge: [[-1.5, 1.8, 17.5], [-6, 0.8, 14.5]],
    entrance: [[0.6, 1.7, 8], [-0.6, 1.6, 3.5]],
  };
  if (spots[v]) {
    rig.set(new THREE.Vector3(...spots[v][0]), new THREE.Vector3(...spots[v][1]));
    screens.start.hidden = true;
    (async () => {
      await Promise.all([setupGuest(picked), setupLounge(picked)]);
      ceremony.placeAtStart();
      rig.set(new THREE.Vector3(...spots[v][0]), new THREE.Vector3(...spots[v][1]));
      window.__viewReady = true;
    })();
  }
}
