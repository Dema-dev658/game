// 2D ARCADE FIGHT — Firebase project settings
// 이 값들은 앱에 공개되어도 되는 클라이언트 식별자입니다. 데이터 보호는 firestore.rules 가 담당합니다.
// apiKey 와 projectId 가 비어 있으면 계정 기능은 숨겨지고 게임은 게스트로 동작합니다.
window.CLOUD_CONFIG = {
  apiKey: "AIzaSyA0JrmOvGKdrOTkLu9cresnlgGNHTPoLoc",
  projectId: "arcade-fight-2d",
  // 스토어 심사용 아이디. 이메일 형식이 아니라서 로그인할 때 실제 계정의 이메일로 바꿔 보낸다.
  // 비밀번호는 다른 계정과 똑같이 서버가 확인한다. 비밀번호는 여기에 적지 말 것 (공개 저장소).
  loginAliases: { "test.@2dgames": "c2dmadstudio+test@gmail.com" }
};
