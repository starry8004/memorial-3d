// 개설 화면 — 장례 정보 입력 → 조문 링크 생성 → 공유
import {
  SAMPLE, buildMemorialUrl, formatDateTime, placeText,
  newPhotoId, savePhotoLocally,
} from './funeral.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const accountFields = $('account-fields');
const photoPreview = $('photo-preview');
const DEFAULT_PHOTO = photoPreview.getAttribute('src');
let photoId = '';
let lastUrl = '';
let lastText = '';

// 조문 화면 주소 = 이 페이지와 같은 폴더의 index.html
const MEMORIAL_BASE = new URL('./', window.location.href).href;

function syncAccount() {
  accountFields.classList.toggle('is-off', !form.showAccount.checked);
}
form.showAccount.addEventListener('change', syncAccount);
syncAccount();

$('btn-sample').addEventListener('click', () => {
  for (const [k, v] of Object.entries(SAMPLE)) {
    const el = form.elements[k];
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = v;
  }
  syncAccount();
});

// ---------------------------------------------------------------- 영정 사진 (이 기기에서만)
$('photo-input').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  photoId = photoId || newPhotoId();
  try {
    photoPreview.src = await savePhotoLocally(file, photoId);
    $('photo-clear').hidden = false;
  } catch {
    toast('사진을 불러오지 못했습니다');
    photoId = '';
  }
  e.target.value = '';
});
$('photo-clear').addEventListener('click', () => {
  photoId = '';
  photoPreview.src = DEFAULT_PHOTO;
  $('photo-clear').hidden = true;
});

// ---------------------------------------------------------------- 링크 만들기
function readForm() {
  const f = {};
  for (const k of Object.keys(SAMPLE)) {
    const el = form.elements[k];
    if (!el) continue;
    f[k] = el.type === 'checkbox' ? el.checked : el.value.trim();
  }
  f.photoId = photoId;
  return f;
}

function shareMessage(f) {
  const lines = [`고(故) ${f.name}님께서 별세하셨기에 삼가 알려드립니다.`, ''];
  const place = placeText(f);
  if (place) lines.push(`빈소: ${place}`);
  if (f.encoffin) lines.push(`입관: ${formatDateTime(f.encoffin)}`);
  if (f.departure) lines.push(`발인: ${formatDateTime(f.departure)}`);
  if (f.burial) lines.push(`장지: ${f.burial}`);
  if (f.chief) lines.push(`상주: ${f.chief}`);
  lines.push('', '직접 오시기 어려운 분은 아래 링크로 온라인 조문을 하실 수 있습니다.');
  return lines.join('\n');
}

form.addEventListener('input', () => ($('form-error').hidden = true));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = readForm();
  const err = $('form-error');
  if (!f.name) {
    err.textContent = '고인 성함을 입력해 주세요.';
    err.hidden = false;
    form.elements.name.focus();
    return;
  }
  if (f.showAccount && !f.account) {
    err.textContent = '계좌를 공개하려면 계좌번호를 입력해 주세요.';
    err.hidden = false;
    form.account.focus();
    return;
  }
  err.hidden = true;

  lastUrl = buildMemorialUrl(f, MEMORIAL_BASE);
  lastText = shareMessage(f);
  $('share-text').textContent = lastText;
  $('link-text').textContent = lastUrl;
  $('btn-preview').href = lastUrl;
  form.hidden = true;
  $('result').hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

$('btn-edit').addEventListener('click', () => {
  $('result').hidden = true;
  form.hidden = false;
});

$('btn-share').addEventListener('click', async () => {
  if (navigator.share) {
    try {
      await navigator.share({ title: '온라인 조문 안내', text: lastText, url: lastUrl });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  await copy(`${lastText}\n${lastUrl}`);
  toast('안내문과 링크를 복사했습니다. 카카오톡에 붙여 넣어 주세요');
});

$('btn-copy-link').addEventListener('click', async () => {
  await copy(lastUrl);
  toast('링크를 복사했습니다');
});

async function copy(text) {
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
}

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2400);
}
