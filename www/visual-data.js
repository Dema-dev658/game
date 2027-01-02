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
  pixel: { art: 1.25, min: 2 }
};
