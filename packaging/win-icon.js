// Windows 실행 파일에 게임 아이콘을 넣는다.
// signAndEditExecutable 이 꺼져 있어 electron-builder 는 기본 Electron 아이콘을 그대로 둔다.
const fs = require('fs');
const path = require('path');
const ResEdit = require('resedit');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'win32') return;
  const exe = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, '../build/icon.ico')));
  const pe = ResEdit.NtExecutable.from(fs.readFileSync(exe));
  const res = ResEdit.NtExecutableResource.from(pe);
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  if (!groups.length) throw new Error(`아이콘 자리를 찾지 못함: ${exe}`);
  for (const group of groups) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, ico.icons.map((i) => i.data));
  }
  res.outputResource(pe);
  fs.writeFileSync(exe, Buffer.from(pe.generate()));
};
