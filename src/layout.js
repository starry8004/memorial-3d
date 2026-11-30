// =====================================================================
//  빈소 공간 배치 설정 — 배치를 바꿀 때는 이 파일만 수정하면 됩니다.
//
//  좌표계 (단위: 미터)
//    x : 오른쪽이 + (조문객이 영정을 바라볼 때 기준)
//    y : 위쪽이 +  (바닥 = 0)
//    z : 조문객 쪽(입구)이 +, 제단 쪽이 -
// =====================================================================

export const EYE = 1.55; // 서 있는 조문객의 눈높이

export const LAYOUT = {
  // 방 크기
  room: { width: 8, depth: 12, height: 3.3, centerZ: 0 },

  // 정면 제단 (계단식 국화 제단). position = 맨 아래 단의 앞면 가운데 바닥
  altar: {
    position: [0, 0, -4.0],
    tiers: [
      // 아래 단부터. width=폭, height=단 윗면 높이, depth=단 깊이
      { width: 5.0, height: 0.45, depth: 0.35 },
      { width: 4.4, height: 0.85, depth: 0.35 },
      { width: 3.8, height: 1.25, depth: 0.35 },
      { width: 3.2, height: 1.65, depth: 0.35 },
    ],
    // 영정 뒤 국화 벽 (영정 자리는 비워 둠)
    backdrop: { width: 3.4, bottom: 1.65, top: 2.95, z: -5.42 },
    flowerSize: 0.15, // 국화 한 송이 지름
  },

  // 영정 사진 (액자 가운데 기준)
  portrait: { position: [0, 2.3, -5.3], width: 0.72, height: 0.94 },

  // 위패 (밑면 기준, 영정 아래 단 위)
  tablet: { position: [0, 1.25, -4.85] },

  // 헌화대 (제단 바로 앞의 흰 천 상 — 분향대보다 높아 뒤에서도 보임)
  flowerTable: { position: [0, 0, -3.4], width: 2.0, depth: 0.45, height: 0.86 },

  // 분향대 (향로·촛대가 놓인 상)
  incenseTable: { position: [0, 0, -2.55], width: 1.2, depth: 0.55, height: 0.7 },

  // 상주 (발 위치, facingY = 바라보는 방향 회전값(라디안))
  mourner: { position: [1.55, 0, -2.0], facingY: -0.84 },

  // 카메라 지점: pos = 눈 위치, target = 바라보는 점
  cameras: {
    entrance: { pos: [0, EYE, 5.2], target: [0, 1.9, -5.3] },
    front: { pos: [0, EYE, 0.4], target: [0, 1.7, -5.3] },
    incense: { pos: [0, 1.45, -1.05], target: [0, 0.72, -2.55] },
    flower: { pos: [0, 1.6, -1.75], target: [0, 0.86, -3.4] },
    bow: { pos: [0, EYE, -0.6], target: [0, 1.8, -5.3] },
    mourner: { pos: [-0.5, EYE, 0.3], target: [1.55, 1.1, -2.0] },
  },

  // 카메라 화각: 세로 화면에서도 좌우가 최소 이만큼(도) 보이게 자동 조정
  camera: { minHorizontalFov: 44, minFov: 50, maxFov: 78 },
};
