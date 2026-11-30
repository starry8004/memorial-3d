// =====================================================================
//  장례 정보 — 개설 화면에서 입력 → 조문 링크(#d=...)에 담김 → 조문 화면에서 읽음
//  · 서버·DB 없음. 정보는 링크의 # 뒷부분에만 있어 서버로 전송되지 않습니다.
//  · 영정 사진은 링크에 담지 않고, 고른 기기(localStorage)에서만 미리 볼 수 있습니다.
//  ※ 공개 저장소: 아래 기본값은 가상 데이터입니다.
// =====================================================================

/** 링크가 없을 때 보여 줄 가상 예시 */
export const SAMPLE = {
  name: '홍길동',
  hall: '가상장례식장',
  room: '특1호실',
  encoffin: '2026-12-02T14:00',
  departure: '2026-12-03T07:00',
  burial: '가상추모공원',
  chief: '홍OO',
  greeting: '바쁘신 가운데 멀리서나마 마음을 전해 주셔서 깊이 감사드립니다.',
  bank: '가상은행',
  account: '000-0000-0000-00',
  holder: '홍OO',
  showAccount: true,
  photoId: '',
};

// 링크를 짧게 하기 위한 키 축약
const KEYS = {
  name: 'n', hall: 'h', room: 'r', encoffin: 'e', departure: 'd', burial: 'p', chief: 'c',
  greeting: 'm', bank: 'b', account: 'k', holder: 'o', showAccount: 's', photoId: 'i',
};

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeFuneral(f) {
  const o = { v: 1 };
  for (const [k, short] of Object.entries(KEYS)) {
    const val = f[k];
    if (k === 'showAccount') o[short] = val ? 1 : 0;
    else if (val) o[short] = String(val).trim();
  }
  return toBase64Url(JSON.stringify(o));
}

export function decodeFuneral(code) {
  const o = JSON.parse(fromBase64Url(code));
  const f = {};
  for (const [k, short] of Object.entries(KEYS)) {
    if (k === 'showAccount') f[k] = o[short] === 1;
    else f[k] = typeof o[short] === 'string' ? o[short].slice(0, 300) : '';
  }
  return f;
}

/** 현재 주소의 #d=... 를 읽음. 없거나 깨졌으면 null */
export function readFuneralFromLocation(loc = window.location) {
  const m = /[#&]d=([A-Za-z0-9_-]+)/.exec(loc.hash);
  if (!m) return null;
  try {
    const f = decodeFuneral(m[1]);
    return f.name ? f : null;
  } catch {
    return null;
  }
}

/** 조문 링크 (조문 화면 index.html 기준) */
export function buildMemorialUrl(f, base) {
  return `${base}#d=${encodeFuneral(f)}`;
}

// ---------------------------------------------------------------- 표시용
export function formatDateTime(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  const w = '일월화수목금토'[d.getDay()];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일(${w}) ${hh}:${mm}`;
}

export function placeText(f) {
  return [f.hall, f.room].filter(Boolean).join(' ');
}

// ---------------------------------------------------------------- 영정 사진 (이 기기에서만)
const PHOTO_PREFIX = 'memorial-photo:';

export function newPhotoId() {
  return Math.random().toString(36).slice(2, 10);
}

/** 고른 사진을 영정 비율(600×780)로 잘라 줄인 뒤 이 기기에만 저장. dataURL 반환 */
export async function savePhotoLocally(file, photoId) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const W = 600;
    const H = 780;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    // 가운데 기준으로 영정 비율에 맞춰 자르기 (얼굴이 보통 위쪽이라 약간 위로)
    const scale = Math.max(W / img.width, H / img.height);
    const sw = W / scale;
    const sh = H / scale;
    const sx = (img.width - sw) / 2;
    const sy = Math.max(0, (img.height - sh) * 0.35);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    const dataUrl = c.toDataURL('image/jpeg', 0.85);
    try {
      localStorage.setItem(PHOTO_PREFIX + photoId, dataUrl);
    } catch {
      /* 저장 공간 부족 등 — 미리보기만 하고 넘어감 */
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function loadLocalPhoto(photoId) {
  if (!photoId) return null;
  try {
    return localStorage.getItem(PHOTO_PREFIX + photoId);
  } catch {
    return null;
  }
}
