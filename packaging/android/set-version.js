// 생성된 Android 프로젝트에 package.json 의 버전을 넣는다.
// versionCode 가 전보다 작으면 덮어 설치가 안 되므로 버전에서 계산한다. 3.1.2 -> 30102
const fs = require('fs');
const path = require('path');

function versionCode(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m || +m[2] > 99 || +m[3] > 99) throw new Error(`쓸 수 없는 버전: ${version}`);
  return +m[1] * 10000 + +m[2] * 100 + +m[3];
}

function applyVersion(gradle, version) {
  const code = versionCode(version);
  if (!/versionCode \d+/.test(gradle) || !/versionName "[^"]*"/.test(gradle)) {
    throw new Error('build.gradle 에서 versionCode, versionName 을 찾지 못함');
  }
  return gradle
    .replace(/versionCode \d+/, `versionCode ${code}`)
    .replace(/versionName "[^"]*"/, `versionName "${version}"`);
}

module.exports = { versionCode, applyVersion };

if (require.main === module) {
  const file = path.resolve('android/app/build.gradle');
  const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  fs.writeFileSync(file, applyVersion(fs.readFileSync(file, 'utf8'), version));
  console.log(`Android ${version} (versionCode ${versionCode(version)})`);
}
