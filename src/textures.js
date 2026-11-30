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

// 정면에서 본 국화 한 송이 (흰 꽃잎이 겹겹이)
export function chrysanthemumTexture() {
  return canvasTexture(256, 256, (g, w) => {
    const cx = w / 2;
    g.clearRect(0, 0, w, w);
    const layers = [
      { n: 26, len: 118, wid: 15, shade: 214 },
      { n: 22, len: 96, wid: 14, shade: 228 },
      { n: 18, len: 72, wid: 13, shade: 238 },
      { n: 14, len: 48, wid: 11, shade: 246 },
      { n: 10, len: 28, wid: 9, shade: 250 },
    ];
    layers.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) {
        const a = (i / L.n) * Math.PI * 2 + li * 0.37;
        g.save();
        g.translate(cx, cx);
        g.rotate(a);
        const grd = g.createLinearGradient(0, 0, L.len, 0);
        grd.addColorStop(0, `rgb(${L.shade - 40},${L.shade - 36},${L.shade - 50})`);
        grd.addColorStop(0.5, `rgb(${L.shade},${L.shade},${L.shade - 6})`);
        grd.addColorStop(1, `rgb(${L.shade - 10},${L.shade - 10},${L.shade - 14})`);
        g.fillStyle = grd;
        g.strokeStyle = 'rgba(90,90,80,0.35)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(L.len / 2, 0, L.len / 2, L.wid / 2, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }
    });
    const c = g.createRadialGradient(cx, cx, 0, cx, cx, 16);
    c.addColorStop(0, '#d9d6a8');
    c.addColorStop(1, 'rgba(230,228,200,0)');
    g.fillStyle = c;
    g.beginPath();
    g.arc(cx, cx, 16, 0, Math.PI * 2);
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
