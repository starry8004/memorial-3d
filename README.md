# 온라인 조문관 — 3D 빈소 시안

장례식장에 직접 가지 못하는 조문객이 링크 하나로 들어와 분향·헌화·절·상주 맞절까지 할 수 있는 서비스의 **시안(데모)** 입니다.
모든 데이터는 가상입니다 (고인 "홍길동", 회색 실루엣 영정, 가상 계좌).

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
| `src/content.js` | 화면 문구, 단계 이름, 자막, 가상 계좌 |
| `src/scene.js` | 빈소 3D 구성 (방·조명·제단·영정·상·상주) |
| `src/actions.js` | 카메라 이동과 조문 연출 (입장·분향·헌화·절·맞절) |
| `src/smoke.js` | 향 연기 입자 |
| `src/textures.js` | 캔버스로 직접 그리는 텍스처 (국화·바닥·벽·위패) |
| `src/main.js` | 렌더러, 화면 흐름, 버튼 |
| `public/portrait.svg` | 가상 영정 (회색 실루엣) |

점검용: 주소 뒤에 `?view=front` (또는 `entrance`, `incense`, `flower`, `bow`, `mourner`)를 붙이면 해당 카메라 지점에서 바로 볼 수 있습니다.

## 사용한 외부 자원

- [three.js](https://threejs.org/) — MIT License
- [Vite](https://vite.dev/) — MIT License (빌드 도구)

외부 3D 모델·이미지·폰트는 쓰지 않았습니다. 모든 형태는 Three.js 기본 도형으로, 텍스처는 코드(캔버스)로 직접 만들었습니다.

## 범위에서 제외 (시안)

회원가입, 데이터베이스(방명록은 저장하지 않음), 다중 접속, 조문객 아바타, AI, 결제, 관리자 화면.
