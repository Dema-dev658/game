// 생성된 Android 프로젝트의 기본 Capacitor 아이콘을 게임 아이콘으로 바꾼다.
// 가장 큰 밀도(xxxhdpi)만 두면 나머지 화면은 Android 가 줄여서 쓴다.
const fs = require('fs');
const path = require('path');

const res = path.resolve('android/app/src/main/res');
const names = ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png', 'ic_launcher_background.png'];
for (const dir of fs.readdirSync(res).filter((d) => /^mipmap-\w*dpi$/.test(d))) {
  for (const name of names) fs.rmSync(path.join(res, dir, name), { force: true });
}
const put = (from, to) => fs.copyFileSync(path.join(__dirname, from), path.join(res, 'mipmap-xxxhdpi', to));
put('icon-legacy.png', 'ic_launcher.png');
put('icon-legacy.png', 'ic_launcher_round.png');
put('icon-foreground.png', 'ic_launcher_foreground.png');
put('icon-background.png', 'ic_launcher_background.png');

const xml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  const file = path.join(res, 'mipmap-anydpi-v26', name);
  if (!fs.existsSync(file)) throw new Error(`Android 아이콘 파일이 없음: ${file}`);
  fs.writeFileSync(file, xml);
}
console.log('Android 아이콘 적용');
