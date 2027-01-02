# 화면 글꼴 만들기: python3 packaging/fonts.py (fonttools, brotli 필요)
# 한국어는 KS X 1001 전체, 일본어는 JIS 1수준, 중국어는 GB2312 1급에 코드 속 글자를 더해 줄인다.
import glob, os, subprocess, urllib.request
from fontTools.ttLib import TTFont
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = R + "/www/assets/fonts/"; T = "/tmp/fonts-src/"; os.makedirs(T, exist_ok=True)
G = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
used = set("".join(open(f, encoding="utf8").read() for f in glob.glob(R + "/www/*.js") + [R + "/www/index.html"]))
def table(enc, rows):
    s = set()
    for a in rows:
        for b in range(0xA1, 0xFF):
            try: s.add(bytes([a, b]).decode(enc))
            except UnicodeDecodeError: pass
    return s
base = {chr(c) for c in range(0x20, 0x17F)} | set("–—‘’“”…·•★☆▶◀▼▲→←×✕♥")
ko = base | used | table("euc_kr", range(0xB0, 0xC9))
ja = base | used | table("euc_jp", list(range(0xA1, 0xA9)) + list(range(0xB0, 0xD0)))
zh = base | used | table("gb2312", list(range(0xA1, 0xAA)) + list(range(0xB0, 0xD8)))
JOBS = [  # 이름, 원본, 굵기(가변 글꼴), 글자
    ("title-ko", "hahmlet/Hahmlet%5Bwght%5D.ttf", 700, ko), ("body-ko", "ibmplexsanskr/IBMPlexSansKR-Medium.ttf", None, ko), ("bold-ko", "ibmplexsanskr/IBMPlexSansKR-Bold.ttf", None, ko),
    ("title-ja", "shipporimincho/ShipporiMincho-Bold.ttf", None, ja), ("body-ja", "ibmplexsansjp/IBMPlexSansJP-Medium.ttf", None, ja),
    ("title-zh", "notoserifsc/NotoSerifSC%5Bwght%5D.ttf", 700, zh), ("body-zh", "notosanssc/NotoSansSC%5Bwght%5D.ttf", 500, zh)]
for name, url, wght, chars in JOBS:
    src = T + name + ".ttf"
    if not os.path.exists(src): urllib.request.urlretrieve(G + url, src)
    if wght:
        cut = T + name + "-w.ttf"
        if not os.path.exists(cut): subprocess.run(["fonttools", "varLib.instancer", src, f"wght={wght}", "-o", cut], check=True)
        src = cut
    open(T + name + ".txt", "w").write("".join(sorted(chars)))
    subprocess.run(["pyftsubset", src, f"--text-file={T}{name}.txt", "--flavor=woff2", f"--output-file={OUT}{name}.woff2"], check=True)
    font = TTFont(OUT + name + ".woff2")  # 줄인 글꼴에는 원래 이름(Plex 등)을 쓸 수 없다 (OFL 예약 이름)
    for n in font["name"].names:
        if n.nameID in (1, 3, 4, 6, 16, 18): n.string = "ArcadeFight-" + name
    font.save(OUT + name + ".woff2")
    print(name, os.path.getsize(OUT + name + ".woff2"))
