// 2D ARCADE FIGHT — 전투 화면의 그래픽 수치 (연출 전용, 판정과 데미지에는 관여하지 않는다)
window.VISUAL = {
  // 배경과 바닥의 톤. brightness 밝기, saturation 채도, tint 색조를 섞는 비율(밝기는 바꾸지 않는다). 스테이지 이름을 적으면 그 값만 바뀐다
  background: {
    brightness: 0.82, saturation: 0.85, tintColor: "#17142F", tint: 0.22,
    stages: {
      EclipseDojo: { brightness: 0.92, tint: 0.12 }, // 이미 어두워서 더 낮추면 어두운 파이터가 묻힌다
      SkyTemple: { brightness: 0.74 }                // 가장 밝은 배경
    }
  },
  // 발밑 그림자. body 기본 자세의 몸 너비, width 그 배율, height 두께, y 바닥선 아래로 내린 거리(픽셀). 높이 fade만큼 뜨면 작고 옅어진다
  shadow: { color: "#090914", body: 95, width: 0.85, height: 12, y: 7, alpha: 0.50, airAlpha: 0.18, airScale: 0.42, fade: 220 },
  // 이펙트의 픽셀 크기(화면 픽셀, 항상 정수). art는 캐릭터 도트 하나의 크기라서 화면이 커지면 함께 커진다
  pixel: { art: 1.25, min: 2 },
  // 타격 불꽃. colors 가운데부터 바깥 순서, size 반지름, life 초, chips 파편 개수. 파편은 drag로 느려지고 gravity로 떨어진다
  hit: {
    colors: ["#FFFFFF", "#FFD84A", "#FF8A24", "#E83232"],
    light: { size: 38, life: 0.14, chips: 8 }, heavy: { size: 58, life: 0.18, chips: 14 }, crit: { size: 76, life: 0.20, chips: 14 }, ko: { size: 120, life: 0.30, chips: 24 },
    chip: { speed: [180, 620], size: [4, 10], life: [0.16, 0.30], drag: 5, gravity: 900, element: 0.3 } // element 파이터 속성 색을 쓰는 파편의 비율
  },
  // 가드: 막은 쪽 앞으로 퍼지는 반원 충격파. colors 가운데, 안쪽, 바깥
  guard: { colors: ["#FFFFFF", "#72E7FF", "#258DFF"], radius: [26, 66], life: 0.22, echo: 0.05, chips: 8 },
  // 카운터: dim 배경을 어둡게 하는 시간(초)과 진하기, flash 섬광 프레임, ring 충격파 반지름과 굵기
  counter: { colors: ["#FFFFFF", "#FF8A24", "#E83232"], dim: 0.18, dimAlpha: 0.55, flash: 3, radius: [22, 128], width: 18, life: 0.26, echo: 0.07 },
  // 빔: aura 바깥 오라, band 에너지 띠, core 흰 중심의 굵기(픽셀). pulse 굵기 변화 비율, hz 1초에 변하는 횟수, muzzle 총구 섬광 시간(초)
  beam: {
    aura: 52, band: 32, core: 14, pulse: 0.20, hz: 10, muzzle: 0.16, streams: 10, sparks: 12,
    blue: { aura: "#258DFF", band: "#72E7FF" }, orange: "#FF8A24" // 색이 흰 파이터는 푸른 빔, 나머지는 주황 오라에 자기 색 띠
  },
  maxParticles: 260,
  // SUPER ART 배너: 화면 위쪽 띠. bottom 아래 끝(화면 높이 비율), gap 체력 바와의 간격, min 최소 높이(픽셀), tilt 기울기
  banner: { bottom: 0.25, gap: 6, min: 38, tilt: 0.03, seconds: 0.85 },
  // 데미지 숫자. jitter 흩어지는 거리, rise 떠오르는 거리, life 초, shrink 끝 크기, fade 마지막에 사라지는 구간의 비율, size 글자 배율(보통, 큰 것)
  popup: { jitterX: 28, jitterY: 12, rise: 40, life: 0.70, shrink: 0.85, fade: 0.35, size: [2, 3], outline: "#120D18" },
  // 카메라 줌. near보다 가까우면 max, far보다 멀면 min. deadzone 이만큼 거리가 변해야 움직인다. margin 파이터와 화면 끝의 간격, floor 좁은 화면에서만 쓰는 최소값
  camera: { min: 0.90, max: 1.12, shortMax: 1.06, near: 180, far: 560, deadzone: 24, smooth: 0.10, margin: 70, floor: 0.50 }
};
