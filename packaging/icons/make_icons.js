// 게임 로고로 모든 플랫폼의 아이콘을 만든다. 로고 모양을 바꿨을 때만 다시 돌린다.
//   node packaging/icons/make_icons.js   (playwright 필요)
// 작은 크기(64px 이하)는 "2D ARCADE" 글자가 뭉개지므로 FIGHT 만 크게 쓴다.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const file = (p, type) => `data:${type};base64,${fs.readFileSync(path.join(root, p)).toString('base64')}`;
const font = file('www/assets/fonts/Galmuri11-Bold.woff2', 'font/woff2');

// part: full(배경+로고), bg(배경만), logo(로고만, 투명). logoWidth: 아이콘 폭 대비 로고 폭
function html({ part = 'full', small = false, logoWidth = 0.92 }) {
  // 작은 크기에서는 글자가 묻히지 않게 빛을 어둡게 한다
  const ring = small
    ? 'radial-gradient(circle at 50% 42%, #0e0b1a 0 40%, #d8501f 43%, #7a1c2b 50%, #2a1020 68%, #1a0d18 82%)'
    : 'radial-gradient(circle at 50% 38%, #0e0b1a 0 27%, #ffd27a 28%, #f5761f 31%, #a3252f 40%, #4a1426 58%, #1a0d18 82%)';
  return `<style>
    @font-face { font-family: G; src: url(${font}); }
    * { margin: 0; } body { width: 1024px; height: 1024px; overflow: hidden; position: relative; font-family: G; }
    #bg { position: absolute; inset: 0; background: #1a0d18; overflow: hidden; ${part === 'logo' ? 'display:none' : ''} }
    #bg i { position: absolute; inset: 0; background: ${ring}; }
    #logo { position: absolute; left: 50%; top: 50%; display: flex; flex-direction: column; align-items: center; line-height: 1; white-space: nowrap; ${part === 'bg' ? 'display:none' : ''} }
    .top { background: #E8344E; color: #FFF4DC; font-size: 58px; padding: .2em .49em .3em .65em; letter-spacing: .16em; ${small ? 'display:none' : ''} }
    .main { font-size: 250px; padding-left: .09em; background: linear-gradient(#FFF4C8 0 38%, #FFC038 38% 62%, #F07E1E 62% 82%, #C42C3C 82%); -webkit-background-clip: text; color: transparent; }
    #logo { filter: drop-shadow(0 10px 0 #0e0b1a) drop-shadow(0 0 ${small ? 14 : 8}px #0e0b1a); }
  </style><div id="bg"><i></i></div><div id="logo"><span class="top">2D ARCADE</span><span class="main">FIGHT</span></div>
  <script>document.fonts.ready.then(() => {
    const l = document.getElementById('logo'); const s = 1024 * ${logoWidth} / (l.offsetWidth || 1);
    l.style.transform = 'translate(-50%,-50%) ${small ? '' : 'rotate(-3deg)'} scale(' + s + ',' + s * ${small ? 1.45 : 1.2} + ')'; window.ready = true; });</script>`;
}

const jobs = [
  ['build/icon.png', 1024, {}],                                   // macOS, iOS
  ['packaging/msix/Assets/Square150x150Logo.png', 150, {}],
  ['packaging/msix/Assets/StoreLogo.png', 50, { small: true, logoWidth: 0.98 }],
  ['packaging/msix/Assets/Square44x44Logo.png', 44, { small: true, logoWidth: 0.98 }],
  ['packaging/android/icon-legacy.png', 192, {}],                 // Android 7 이하
  ['packaging/android/icon-background.png', 432, { part: 'bg' }], // 적응형 아이콘 108dp
  ['packaging/android/icon-foreground.png', 432, { part: 'logo', logoWidth: 0.56 }]
];
// Windows 실행 파일용 build/icon.ico 에 함께 넣는 크기
const SMALL = { small: true, logoWidth: 0.98 };
const icoSizes = [[16, SMALL], [24, SMALL], [32, SMALL], [48, SMALL], [64, {}], [128, {}], [256, {}]];

function makeIco(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + i * 16;
    head[at] = head[at + 1] = size % 256;
    head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8); head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.png)]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  async function render(size, opts) {
    await page.setContent(html(opts));
    await page.waitForFunction('window.ready');
    const shot = await page.screenshot({ omitBackground: opts.part === 'logo' });
    if (size === 1024) return shot; // iOS 아이콘에는 투명 채널이 없어야 한다
    const url = await page.evaluate(async ([b, size]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode();
      const bmp = await createImageBitmap(img, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
      const c = document.createElement('canvas'); c.width = c.height = size;
      c.getContext('2d').drawImage(bmp, 0, 0); return c.toDataURL('image/png');
    }, [shot.toString('base64'), size]);
    return Buffer.from(url.split(',')[1], 'base64');
  }
  for (const [out, size, opts] of jobs) fs.writeFileSync(path.join(root, out), await render(size, opts));
  const images = [];
  for (const [size, opts] of icoSizes) images.push({ size, png: await render(size, opts) });
  fs.writeFileSync(path.join(root, 'build/icon.ico'), makeIco(images));
  await browser.close();
})();
