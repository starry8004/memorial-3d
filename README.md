# 온라인 조문관 — 3D 빈소 시안

장례식장에 직접 가지 못하는 조문객이 링크 하나로 들어와 로비 → 복도 → 빈소로 걸어가 분향·헌화·절·상주 맞절까지 할 수 있는 서비스의 **시안(데모)** 입니다.
모든 데이터는 가상입니다 (고인 "홍길동", 가상 계좌). 예시 영정(`public/sample-portrait.jpg`)은 **Google Gemini로 생성한 가상 인물 이미지**로 실존 인물이 아니며, 화면에도 "AI로 만든 가상 인물"이라고 표시합니다. 조문 링크에서 사진을 고르지 않으면 회색 실루엣(`public/portrait.svg`)이 나옵니다.

## 화면 구성

| 주소 | 누가 | 내용 |
|---|---|---|
| `create.html` (개설 화면) | 장례식장 직원 · 상주 | 고인·영정 사진·빈소·일정·상주 인사말·계좌(공개 여부) 입력 → 조문 링크 생성 → 카카오톡 등으로 공유 |
| `index.html#d=…` (조문 화면) | 조문객 | 모습 고르기(4종) → 아바타가 로비·복도를 지나 빈소까지 자동으로 걸어감 → 분향·헌화·절(목례/큰절)·맞절 → 방명록·조의금 안내 |
| `index.html` (링크 없이) | 시연용 | 가상 예시(홍길동) |

- 장례 정보는 서버·DB 없이 **링크의 `#` 뒷부분**에 담깁니다(서버로 전송되지 않음). 링크를 받은 사람은 누구나 내용을 볼 수 있습니다.
- 영정 사진은 시안 단계라 **사진을 고른 기기에서만** 보입니다(브라우저 저장소). 다른 기기에서는 기본 실루엣이 보입니다. 사진은 저장소에 커밋하지 않습니다(`.gitignore`로 이미지 파일 차단).

## 실행

```bash
npm install
npm run dev      # 개발 서버 (같은 와이파이의 휴대폰에서도 접속 가능)
npm run build    # dist/ 생성
```

`main`에 push하면 GitHub Actions가 자동으로 GitHub Pages에 배포합니다.

## 구조

| 파일 | 역할 |
|---|---|
| `src/layout.js` | **공간 배치 설정 (영정·제단·분향대·헌화대·상주 위치, 카메라 지점).** 배치는 이 파일만 고치면 됩니다. |
| `src/content.js` | 화면 문구, 단계 이름, 자막 |
| `src/funeral.js` | 장례 정보 ↔ 조문 링크 변환, 영정 사진(기기 내 저장), 가상 예시 데이터 |
| `create.html`, `src/create.js` | 개설 화면 |
| `src/space.js` | 로비·라운지·복도(근조화환)·빈소 벽, 입구 표지, 디지털 부고 안내판 |
| `src/scene.js` | 제단·영정·위패·헌화대·분향대, 조명, 국화 |
| `src/people.js` | 사람 모델(조문객 4종·상주·라운지 조문객), 걷기·서기·앉기 동작, 목례(허리·목 나눠 숙이기) |
| `src/actions.js` | 3인칭·측면·1인칭 카메라, 손가락으로 끌어 둘러보기, 조문 연출 |
| `src/smoke.js` | 향 연기 입자 |
| `src/textures.js` | 캔버스로 직접 그리는 텍스처 (국화·바닥·벽·위패) |
| `src/main.js` | 렌더러, 화면 흐름, 버튼 |
| `public/portrait.svg` | 가상 영정 (회색 실루엣) |
| `public/models/*.glb` | 사람 모델·동작 (아래 출처, meshopt + webp 압축) |
| `tools/` | 모델 변환 도구 (개발용, 배포에 포함되지 않음) |

점검용: 주소 뒤에 `?view=lobby` (또는 `corridor`, `entrance`, `hall`, `lounge`)를 붙이면 해당 지점을 바로 볼 수 있습니다.

## 사용한 외부 자원

- [three.js](https://threejs.org/) — MIT License
- [Vite](https://vite.dev/) — MIT License (빌드 도구)

- **사람 모델·동작: [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) — MIT License** (Copyright (c) 2020 Microsoft, 전문: `public/models/LICENSE-Microsoft-Rocketbox.txt`)
  - 모델: `Business_Male_02` → `guest_m.glb`(남성), `Business_Female_04` → `guest_f.glb`(여성), `Business_Male_03` → `guest_m_mid.glb`(중년 남성), `Business_Female_03` → `guest_f_mid.glb`(중년 여성), `Business_Male_01` → `chief.glb`(상주)
  - 동작: `m/f_walk_slow_01`(걷기), `m/f_idle_neutral_01`(서기), `m/f_sit_chair_breathe_01`(앉기) → `anims.glb`
  - 수정 사항: 정장·넥타이를 검정 상복으로 텍스처 색 변경, 텍스처 1024px로 축소, glTF 변환 후 meshopt·webp 압축, 상주 완장 추가. 목례는 코드로 뼈를 돌려 만듦(원본에 없음).
- 변환 도구: [gltf-transform](https://gltf-transform.dev/) (MIT, 개발용)

사람 모델 외의 3D 형태(공간·제단·화환·가구 등)는 모두 Three.js 기본 도형으로, 텍스처는 코드(캔버스)로 직접 만들었습니다. 다른 서비스의 코드·모델·이미지·음원은 쓰지 않았습니다.

### 배경음악

저작권이 자유로운(CC0 등) 음원만 쓰기로 했고, 아직 확인된 음원이 없어 **비워 두었습니다**(버튼을 누르면 "준비 중" 안내). 넣을 때는 `src/content.js`의 `bgm.src`에 파일 경로를, 여기에 출처·라이선스를 적습니다.

### 모델 다시 만들기 (개발용)

1. Rocketbox 저장소에서 위 모델의 `Export/*.fbx`와 `Textures/*.tga`, 동작 `*.max.fbx`를 받아 한 폴더에 둡니다 (원본은 커밋하지 않음).
2. `python tools/prep_textures.py <폴더>` — 텍스처 축소 + 상복 색으로 변경
3. `npm run dev` 후 `tools/convert.html`에서 `convertAvatar` / `convertAnims`로 GLB 생성
4. `npx gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024`

## 범위에서 제외 (시안)

회원가입, 데이터베이스(방명록은 저장하지 않음), 다중 접속, 자유 걷기(손가락으로 끌어 둘러보기만 가능), 몸 전체 큰절 동작(다음 단계: 실제 사람 동작 촬영), AI, 결제, 관리자 화면.
