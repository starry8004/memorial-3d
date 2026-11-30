// 캔버스로 직접 그리는 텍스처 (외부 이미지 없음)
import * as THREE from 'three';

function canvasTexture(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  return tex;
}

// 정면에서 본 국화 한 송이 — 가늘고 끝이 뾰족한 꽃잎이 여러 겹 (공 모양이 아니라 꽃잎이 보이도록)
export function chrysanthemumTexture() {
  return canvasTexture(256, 256, (g, w) => {
    const cx = w / 2;
    g.clearRect(0, 0, w, w);
    const layers = [
      { n: 34, len: 122, wid: 9, shade: 205 },
      { n: 30, len: 104, wid: 9, shade: 218 },
      { n: 26, len: 84, wid: 8.5, shade: 230 },
      { n: 22, len: 64, wid: 8, shade: 240 },
      { n: 16, len: 44, wid: 7, shade: 247 },
      { n: 10, len: 26, wid: 6, shade: 250 },
    ];
    layers.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) {
        const a = (i / L.n) * Math.PI * 2 + li * 0.41 + (Math.random() - 0.5) * 0.08;
        const len = L.len * (0.9 + Math.random() * 0.12);
        g.save();
        g.translate(cx, cx);
        g.rotate(a);
        const grd = g.createLinearGradient(0, 0, len, 0);
        grd.addColorStop(0, `rgb(${L.shade - 60},${L.shade - 52},${L.shade - 70})`);
        grd.addColorStop(0.45, `rgb(${L.shade},${L.shade},${L.shade - 4})`);
        grd.addColorStop(1, `rgb(${L.shade - 8},${L.shade - 8},${L.shade - 12})`);
        g.fillStyle = grd;
        g.strokeStyle = 'rgba(70,70,60,0.45)';
        g.lineWidth = 1;
        // 끝이 살짝 갈라진 가는 꽃잎
        const h = L.wid / 2;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(len * 0.5, -h * 1.2, len * 0.96, -h * 0.5);
        g.lineTo(len * 0.9, 0);
        g.lineTo(len * 0.96, h * 0.5);
        g.quadraticCurveTo(len * 0.5, h * 1.2, 0, 0);
        g.fill();
        g.stroke();
        // 꽃잎 가운데 결
        g.strokeStyle = 'rgba(120,120,105,0.25)';
        g.beginPath();
        g.moveTo(len * 0.15, 0);
        g.lineTo(len * 0.85, 0);
        g.stroke();
        g.restore();
      }
    });
    const c = g.createRadialGradient(cx, cx, 0, cx, cx, 18);
    c.addColorStop(0, '#c9c78a');
    c.addColorStop(1, 'rgba(230,228,200,0)');
    g.fillStyle = c;
    g.beginPath();
    g.arc(cx, cx, 18, 0, Math.PI * 2);
    g.fill();
  });
}

// 짙은 석재 바닥 타일
export function floorTexture() {
  return canvasTexture(
    512,
    512,
    (g, w) => {
      g.fillStyle = '#3b3936';
      g.fillRect(0, 0, w, w);
      // 잔잔한 얼룩
      for (let i = 0; i < 900; i++) {
        const v = 50 + Math.random() * 14;
        g.fillStyle = `rgba(${v},${v - 2},${v - 4},0.25)`;
        g.fillRect(Math.random() * w, Math.random() * w, 2 + Math.random() * 6, 2 + Math.random() * 6);
      }
      g.strokeStyle = 'rgba(15,15,14,0.8)';
      g.lineWidth = 3;
      g.strokeRect(0, 0, w, w);
    },
    { repeat: [6, 9] },
  );
}

// 세로 결이 있는 벽 패널
export function wallTexture() {
  return canvasTexture(
    256,
    256,
    (g, w) => {
      g.fillStyle = '#d8d2c6';
      g.fillRect(0, 0, w, w);
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.fillRect(x, 0, 2, w);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + 2, 0, 1, w);
      }
    },
    { repeat: [6, 1] },
  );
}

// 위패 (세로 글씨)
export function tabletTexture(chars) {
  return canvasTexture(128, 448, (g, w, h) => {
    g.fillStyle = '#1a1310';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b89a5a';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#d8c48f';
    g.font = '600 48px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const step = (h - 60) / chars.length;
    chars.forEach((ch, i) => g.fillText(ch, w / 2, 32 + step * (i + 0.5)));
  });
}

// 촛불 · 향불의 부드러운 빛 번짐
export function glowTexture() {
  return canvasTexture(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,230,180,1)');
    r.addColorStop(0.25, 'rgba(255,190,110,0.55)');
    r.addColorStop(1, 'rgba(255,160,80,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
}

// 밝은 대리석 바닥 (로비·복도)
export function stoneTexture(repeat = [4, 4]) {
  return canvasTexture(
    512,
    512,
    (g, w) => {
      g.fillStyle = '#8d877d';
      g.fillRect(0, 0, w, w);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '60,55,50'},0.07)`;
        g.lineWidth = 1 + Math.random() * 2;
        g.beginPath();
        let x = Math.random() * w, y = Math.random() * w;
        g.moveTo(x, y);
        for (let k = 0; k < 6; k++) g.lineTo((x += (Math.random() - 0.4) * 80), (y += (Math.random() - 0.5) * 60));
        g.stroke();
      }
      g.strokeStyle = 'rgba(40,38,35,0.55)';
      g.lineWidth = 2;
      g.strokeRect(0, 0, w, w);
    },
    { repeat },
  );
}

// 라운지 카펫
export function carpetTexture(repeat = [3, 3]) {
  return canvasTexture(
    256,
    256,
    (g, w) => {
      g.fillStyle = '#3a3532';
      g.fillRect(0, 0, w, w);
      for (let i = 0; i < 3000; i++) {
        const v = 48 + Math.random() * 20;
        g.fillStyle = `rgba(${v},${v - 5},${v - 8},0.5)`;
        g.fillRect(Math.random() * w, Math.random() * w, 1.5, 1.5);
      }
    },
    { repeat },
  );
}

// 나무 벽 패널 (가로 결)
export function woodPanelTexture(repeat = [4, 1]) {
  return canvasTexture(
    256,
    256,
    (g, w) => {
      g.fillStyle = '#6b5643';
      g.fillRect(0, 0, w, w);
      for (let y = 0; y < w; y += 2) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? '30,20,12' : '140,110,80'},${0.05 + Math.random() * 0.08})`;
        g.fillRect(0, y, w, 2);
      }
      g.fillStyle = 'rgba(20,14,10,0.6)';
      g.fillRect(0, 0, 3, w);
    },
    { repeat },
  );
}

/** 근조화환 리본 한 쌍 (왼쪽: 추모 문구, 오른쪽: 보낸 곳) — 세로 글씨 */
export function ribbonTexture(left, right) {
  return canvasTexture(256, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const draw = (x, text) => {
      g.fillStyle = '#f4f1ea';
      g.fillRect(x, 0, 96, h);
      g.fillStyle = 'rgba(0,0,0,0.08)';
      g.fillRect(x + 90, 0, 6, h);
      g.fillStyle = '#1c1c1c';
      g.font = '600 52px serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const chars = [...text.replace(/\s/g, '')];
      const step = Math.min(70, (h - 80) / chars.length);
      chars.forEach((ch, i) => g.fillText(ch, x + 48, 60 + step * (i + 0.5)));
    };
    draw(8, left);
    draw(152, right);
  });
}

/** 빈소 입구 위 표지 */
export function signTexture(title, sub) {
  return canvasTexture(1024, 256, (g, w, h) => {
    g.fillStyle = '#121110';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a744a';
    g.lineWidth = 6;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#e2cf9c';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '600 92px serif';
    g.fillText(title, w / 2, h * 0.42);
    g.fillStyle = '#b8ab8c';
    g.font = '400 44px sans-serif';
    g.fillText(sub, w / 2, h * 0.78);
  });
}

/**
 * 디지털 부고 안내판 (세로 화면). rows: [[항목, 값], ...]
 * photo: 영정 이미지(로딩되면 다시 그림)
 */
export function boardTexture({ title, rows, photo }) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 900;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (img) => {
    const g = c.getContext('2d');
    const w = c.width;
    const grd = g.createLinearGradient(0, 0, 0, c.height);
    grd.addColorStop(0, '#1d1c1b');
    grd.addColorStop(1, '#0d0d0c');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, c.height);
    g.fillStyle = '#c9b88e';
    g.font = '500 30px sans-serif';
    g.textAlign = 'center';
    g.fillText('부  고', w / 2, 58);
    g.fillStyle = 'rgba(201,184,142,0.5)';
    g.fillRect(60, 80, w - 120, 2);
    // 영정
    const pw = 210, ph = 273, px = (w - pw) / 2, py = 110;
    g.fillStyle = '#000';
    g.fillRect(px - 8, py - 8, pw + 16, ph + 16);
    if (img) g.drawImage(img, px, py, pw, ph);
    else {
      g.fillStyle = '#555';
      g.fillRect(px, py, pw, ph);
    }
    g.fillStyle = '#f1ece0';
    g.font = '600 46px serif';
    g.fillText(title, w / 2, py + ph + 78);
    g.textAlign = 'left';
    let y = py + ph + 140;
    for (const [k, v] of rows) {
      g.fillStyle = '#9d968a';
      g.font = '400 28px sans-serif';
      g.fillText(k, 56, y);
      g.fillStyle = '#ece7dc';
      g.font = '500 28px sans-serif';
      g.fillText(String(v).slice(0, 18), 150, y);
      y += 52;
    }
    tex.needsUpdate = true;
  };
  draw(null);
  if (photo) {
    const img = new Image();
    img.onload = () => draw(img);
    img.src = photo;
  }
  return tex;
}
