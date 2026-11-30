"""Rocketbox 텍스처 전처리 (원본 TGA → 1024 PNG, 정장을 검정 상복으로)

사용법: python tools/prep_textures.py <원본 폴더>
  <원본 폴더>/<아바타 이름>/ 안에 Rocketbox의 .fbx 와 Textures/*.tga 를 넣어 둔다.
  결과는 같은 폴더에 *.png 로 저장된다. (원본·결과 이미지는 저장소에 커밋하지 않는다)

출처: Microsoft Rocketbox Avatar Library (MIT License)
"""
import sys
import glob
import os
import numpy as np
from PIL import Image

SIZE = 1024


def clean_mask(m, k=7):
    """점처럼 튄 판정을 정리: 닫기(구멍 메우기) 후 열기(작은 점 제거)."""
    from PIL import ImageFilter
    im = Image.fromarray((m * 255).astype(np.uint8))
    im = im.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))
    im = im.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k))
    return np.array(im) > 127


def to_mourning(rgb, tie_box=None):
    """피부·흰 셔츠는 두고, 나머지(정장 천)는 채도를 빼고 어둡게 → 검정 상복."""
    a = rgb.astype(np.float32) / 255.0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1)
    mn = a.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # 피부: 붉은~주황 계열(r>g>b), 채도 적당, 밝기 있음
    skin = (r > g) & (g > b) & (sat > 0.3) & (sat < 0.75) & (mx > 0.42) & ((r - b) > 0.15)
    skin = clean_mask(skin)
    # 흰 셔츠·은색 부분: 밝고 채도 낮음
    shirt = (mx > 0.5) & (sat < 0.16)
    keep = skin | shirt
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    # 천의 질감(명암)은 살리되 전체를 짙은 먹색으로
    dark = np.clip(0.035 + lum * 0.42, 0, 1)
    out = a.copy()
    cloth = ~keep
    for c in range(3):
        out[..., c] = np.where(cloth, dark, a[..., c])
    if tie_box:
        h, w = lum.shape
        x0, y0, x1, y1 = [int(v) for v in (tie_box[0] * w, tie_box[1] * h, tie_box[2] * w, tie_box[3] * h)]
        sub = lum[y0:y1, x0:x1]
        sk = skin[y0:y1, x0:x1]
        d = np.clip(0.03 + sub * 0.3, 0, 1)
        for c in range(3):
            out[y0:y1, x0:x1, c] = np.where(sk, out[y0:y1, x0:x1, c], d)
    return (np.clip(out, 0, 1) * 255).astype(np.uint8)


# 남성 정장 텍스처의 넥타이 위치 (UV 비율) → 검정 넥타이
TIE_MALE = (0.36, 0.84, 0.6, 1.0)


def main(root):
    for folder in sorted(glob.glob(os.path.join(root, '*'))):
        if not os.path.isdir(folder):
            continue
        name = os.path.basename(folder)
        male = '_Male_' in name
        for tga in glob.glob(os.path.join(folder, '*.tga')):
            base = os.path.splitext(os.path.basename(tga))[0]
            im = Image.open(tga)
            kind = base.split('_', 1)[1]
            size = 512 if kind == 'opacity_color' else SIZE
            if kind == 'body_color':
                rgb = np.array(im.convert('RGB').resize((SIZE, SIZE), Image.LANCZOS))
                im = Image.fromarray(to_mourning(rgb, TIE_MALE if male else None))
            else:
                im = im.convert('RGBA' if im.mode == 'RGBA' else 'RGB').resize((size, size), Image.LANCZOS)
            im.save(os.path.join(folder, base + '.png'))
            print(name, base, im.size)


if __name__ == '__main__':
    main(sys.argv[1])
