// Rocketbox FBX → GLB 변환 (브라우저에서 실행, tools/convert.mjs 가 구동)
// 원본: Microsoft Rocketbox Avatar Library (MIT License)
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

const log = (...a) => (document.getElementById('log').textContent += '\n' + a.join(' '));

function loader(texDir) {
  const m = new THREE.LoadingManager();
  if (texDir) {
    m.setURLModifier((url) => {
      if (/\.tga$/i.test(url)) {
        const base = url.split(/[\\/]/).pop().replace(/\.tga$/i, '.png');
        return texDir + base;
      }
      return url;
    });
  }
  return new FBXLoader(m);
}

async function loadFBX(url, texDir) {
  const obj = await loader(texDir).loadAsync(url);
  await new Promise((r) => setTimeout(r, 300));
  return obj;
}

function describe(obj) {
  const out = { meshes: [], bones: 0, box: null };
  obj.traverse((o) => {
    if (o.isBone) out.bones++;
    if (o.isMesh) {
      const mats = [].concat(o.material).map((m) => ({
        name: m.name, type: m.type,
        map: m.map?.image?.src?.split('/').pop() || m.map?.name,
        normal: m.normalMap?.image?.src?.split('/').pop(),
        alpha: m.alphaMap?.image?.src?.split('/').pop(),
        transparent: m.transparent, opacity: m.opacity,
      }));
      out.meshes.push({ name: o.name, skinned: o.isSkinnedMesh, tris: o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3, groups: o.geometry.groups.length, mats });
    }
  });
  out.box = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()).toArray();
  out.anims = obj.animations.map((c) => ({ name: c.name, dur: c.duration, tracks: c.tracks.length, sample: c.tracks.slice(0, 4).map((t) => t.name) }));
  return out;
}

window.probe = async (url, texDir) => describe(await loadFBX(url, texDir));

function imageToCanvas(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  return c;
}

// 머리카락·속눈썹: alphaMap(투명도)을 색 텍스처 알파 채널로 합침 (glTF에는 alphaMap이 없음)
function mergeAlpha(mat) {
  if (!mat.alphaMap || !mat.map) return;
  // Rocketbox 머리카락 텍스처는 이미 알파 채널을 갖고 있음 → alphaMap만 떼고 alphaTest
  if (mat.alphaMap.image === mat.map.image || mat.alphaMap.image?.src === mat.map.image?.src) {
    mat.alphaMap = null;
    mat.transparent = false;
    mat.alphaTest = 0.35;
    return;
  }
  const col = imageToCanvas(mat.map.image);
  const al = document.createElement('canvas');
  al.width = col.width; al.height = col.height;
  al.getContext('2d').drawImage(mat.alphaMap.image, 0, 0, col.width, col.height);
  const cd = col.getContext('2d').getImageData(0, 0, col.width, col.height);
  const ad = al.getContext('2d').getImageData(0, 0, col.width, col.height).data;
  for (let i = 0; i < cd.data.length; i += 4) cd.data[i + 3] = ad[i];
  col.getContext('2d').putImageData(cd, 0, 0);
  const t = new THREE.CanvasTexture(col);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = mat.map.flipY;
  t.wrapS = mat.map.wrapS; t.wrapT = mat.map.wrapT;
  mat.map = t;
  mat.alphaMap = null;
  mat.transparent = false;
  mat.alphaTest = 0.4;
}

function toStandard(m) {
  const s = new THREE.MeshStandardMaterial({
    name: m.name, map: m.map, normalMap: m.normalMap || null,
    alphaTest: m.alphaTest || 0, transparent: false, side: m.alphaTest ? THREE.DoubleSide : THREE.FrontSide,
    roughness: 0.85, metalness: 0,
  });
  return s;
}

async function exportGLB(scene, animations = []) {
  const ex = new GLTFExporter();
  const buf = await ex.parseAsync(scene, { binary: true, animations, onlyVisible: true });
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

window.convertAvatar = async (url, texDir) => {
  const obj = await loadFBX(url, texDir);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const mats = [].concat(o.material).map((m) => {
      mergeAlpha(m);
      return toStandard(m);
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  });
  obj.animations = [];
  const info = describe(obj);
  return { info, glb: await exportGLB(obj) };
};

// 애니메이션: 회전 트랙만 남기고(골반 위치는 유지) 하나의 GLB에 모음 → 남녀 체형 모두에 적용 가능
window.convertAnims = async (list) => {
  let skeletonRoot = null;
  const clips = [];
  for (const { url, name } of list) {
    const obj = await loadFBX(url);
    const clip = obj.animations[0];
    clip.name = name;
    clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') || /Pelvis\.position$/.test(t.name));
    clips.push(clip);
    if (!skeletonRoot) skeletonRoot = obj;
    log(name, clip.duration.toFixed(2), clip.tracks.length);
  }
  skeletonRoot.traverse((o) => { if (o.isMesh) o.visible = false; });
  return { glb: await exportGLB(skeletonRoot, clips), names: clips.map((c) => [c.name, c.duration, c.tracks.length]) };
};
log('ready');
window.convertReady = true;
