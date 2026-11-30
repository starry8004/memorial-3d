// =====================================================================
//  공간 배치 설정 — 위치·크기는 모두 이 파일에서만 바꿉니다. (단위: m)
//  좌표: x = 좌우, y = 높이, z = 앞뒤 (로비가 +z, 영정이 -z 쪽)
//
//    로비(라운지 양옆)  z 11.5 ~ 19
//         │
//    복도(근조화환)     z 3.5 ~ 11.5
//         │
//    빈소(제단·영정)    z -6 ~ 3.5
// =====================================================================

export const LAYOUT = {
  // ---------------------------------------------------------------- 공간
  hall: { width: 8, zBack: -6, zFront: 3.5, height: 3.3, door: 2.2 },
  corridor: { width: 3.6, zFrom: 3.5, zTo: 11.5, height: 3.0 },
  lobby: { width: 16, zFrom: 11.5, zTo: 19, height: 3.4 },
  // 로비 양옆 라운지 (x 범위), 칸막이 위치
  lounge: { xInner: 3.2, xOuter: 8, zFrom: 12.2, zTo: 18.4 },

  // ---------------------------------------------------------------- 빈소 안
  altar: {
    position: [0, 0, -4.0],
    tiers: [
      { width: 5.0, height: 0.45, depth: 0.35 },
      { width: 4.4, height: 0.85, depth: 0.35 },
      { width: 3.8, height: 1.25, depth: 0.35 },
      { width: 3.2, height: 1.65, depth: 0.35 },
    ],
    backdrop: { width: 3.4, bottom: 1.65, top: 2.95, z: -5.42 },
    flowerSize: 0.15,
  },
  portrait: { position: [0, 2.3, -5.3], width: 0.72, height: 0.94 },
  tablet: { position: [0, 1.25, -4.85] },
  flowerTable: { position: [0, 0, -3.4], width: 2.0, depth: 0.45, height: 0.86 },
  incenseTable: { position: [0, 0, -2.55], width: 1.2, depth: 0.55, height: 0.7 },

  // 상주 자리 (영정 오른쪽, 조문객 쪽을 비스듬히 바라봄)
  chief: { position: [1.75, 0, -1.7], facingY: -1.2 },

  // ---------------------------------------------------------------- 복도·입구
  wreaths: { perSide: 5, zFrom: 5.3, step: 1.4, x: 1.45 },
  hallSign: { y: 2.72 }, // 빈소 입구 위 표지
  board: { position: [-1.3, 1.25, 4.2], rotY: 0.5 }, // 입구 옆 디지털 부고 안내판 (세움 간판)
  seatHeight: 0.46, // 라운지 의자 높이

  // ---------------------------------------------------------------- 조문객 동선
  guest: {
    start: [0, 14.8], // 로비에서 시작 (x, z)
    path: [
      [0, 11.5],
      [0, 3.5],
      [0, -1.5], // 분향대 앞 (조문 자리)
    ],
    speed: 1.2, // m/s (걷기 동작 속도와 맞춤)
    spot: [0, -1.5], // 조문 자리
    companions: [[-0.8, 0.6], [0.8, 0.6], [0, 1.2]], // (일행용 예비)
  },

  // 라운지에 앉아 있는 조문객 (x, z, 바라보는 방향)
  // (의자 = 테이블 x ± 0.78, z ± 0.35)
  loungeGuests: [
    { at: [-5.02, 14.05], facingY: -Math.PI / 2 },
    { at: [-6.58, 14.75], facingY: Math.PI / 2 },
    { at: [5.02, 16.05], facingY: Math.PI / 2 },
    { at: [6.58, 16.75], facingY: -Math.PI / 2 },
  ],
  loungeTables: [[-5.8, 14.4], [-5.8, 16.6], [5.8, 14.2], [5.8, 16.4]],

  // ---------------------------------------------------------------- 카메라
  camera: {
    minHorizontalFov: 50, // 세로 화면에서도 좌우가 잘리지 않게
    minFov: 46,
    maxFov: 74,
    // 3인칭: 아바타 뒤 (back m 뒤, up m 위) 에서 앞쪽 ahead m 지점을 봄
    follow: { back: 2.7, up: 2.05, ahead: 3.2, lookUp: 1.25 },
    // 분향·헌화할 때: 어깨 너머로 가까이
    close: { back: 1.5, up: 2.15, ahead: 1.5, lookUp: 0.7, right: 0.7 },
    // 측면 시점
    side: { right: 2.9, up: 1.55, forward: 0.7, lookAhead: 1.0, lookUp: 1.1 },
    // 시작 장면 (로비를 크게 보여 줌)
    intro: { pos: [0, 2.6, 19.2], target: [0, 1.4, 10] },
    // 손가락으로 끌어 둘러보기 한계 (도)
    look: { yaw: 70, pitchUp: 20, pitchDown: 12 },
  },
};
