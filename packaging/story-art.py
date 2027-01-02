# 스토리 8장의 그림 만들기: python3 packaging/story-art.py (Pillow, numpy 필요)
# 황혼 마을 그림에서 일식 밤(MidnightStreetDark)과 첫 아침(MidnightStreetDawn)을, 기본 파이터 시트에서 그림자(shadowself)를 만든다.
import os
import numpy as np
from PIL import Image, ImageDraw
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + "/www/assets/"
src = np.asarray(Image.open(R + "stages/MidnightStreet.png").convert("RGB")).astype(float)
h, w, _ = src.shape
lum = src @ [0.3, 0.59, 0.11]
r, g, b = src[..., 0], src[..., 1], src[..., 2]
# 하늘: 위쪽 가운데에서 이어진 밝고 붉은 픽셀
ok = (r > 158) & (r > b + 48) & (np.arange(h)[:, None] < 214)
m = Image.fromarray((ok * 255).astype("uint8")).convert("L")
for x in range(450, 1250, 10):
    for y in (4, 60, 110):
        if m.getpixel((x, y)) == 255: ImageDraw.floodfill(m, (x, y), 128)
sky = np.asarray(m) == 128
yy = np.clip(np.arange(h)[:, None, None] / 190, 0, 1)
lit = (r > 200) & (g > 130) & ~sky  # 등불과 창문의 빛
mix = lambda a, c, k: a * (1 - k) + np.array(c, float) * k
def save(a, name):
    Image.fromarray(np.clip(a, 0, 255).astype("uint8")).quantize(200, dither=Image.Dither.NONE).save(R + f"stages/{name}.png", optimize=True)

# 첫 아침: 푸른 하늘과 금빛 햇살
ramp = np.array([88, 158, 214.]) * (1 - yy) + np.array([255, 226, 178.]) * yy
sun = (np.hypot(np.arange(w)[None, :] - 768, np.arange(h)[:, None] - 168) < 126) & sky
day = np.clip(src * [1.18, 1.34, 1.42] + [16, 22, 26], 0, 255)
day = np.where(sky[..., None], ramp * (0.84 + 0.3 * (lum / 190))[..., None], day)
day = np.where(sun[..., None], mix(day, [255, 250, 224], 0.85), day)
glow = np.exp(-np.hypot(np.arange(w)[None, :] - 768, np.arange(h)[:, None] - 168) / 300)[..., None]
save(mix(day, [255, 240, 200], 1) * glow * 0.3 + day * (1 - glow * 0.3), "MidnightStreetDawn")

# 일식 밤: 검은 해와 대부분 꺼진 등불
night = src * [0.34, 0.33, 0.56] + [4, 2, 14]
night = np.where(sky[..., None], np.array([20, 10, 38.]) * (1 - yy) + np.array([78, 34, 104.]) * yy + (lum[..., None] - 130) * 0.12, night)
night = np.where(lit[..., None] & (np.arange(w)[None, :, None] < 376) & (np.arange(h)[:, None, None] > 280), src * [0.9, 0.8, 0.7], night)
d = np.hypot(np.arange(w)[None, :] - 768, np.arange(h)[:, None] - 110)
rim = np.clip(1 - np.abs(d - 72) / 26, 0, 1)[..., None] ** 2 * sky[..., None]
night = night * (1 - rim) + np.array([214, 150, 255.]) * rim
night = np.where(((d < 70) & sky)[..., None], np.array([8, 4, 16.]), night)
save(night, "MidnightStreetDark")

# 그림자: 어둡게 물들이고, 밝은 곳만 보랏빛으로 남긴다
for a, c in [("sheet_default", "sheet_shadowself"), ("ext_default", "ext_shadowself")]:
    im = np.asarray(Image.open(R + f"fighters/{a}.png").convert("RGBA")).astype(float)
    l = (im[..., :3] @ [0.3, 0.59, 0.11] / 255)[..., None]
    out = np.array([22, 12, 40.]) * (1 - l) + np.array([150, 104, 226.]) * l ** 1.5
    Image.fromarray(np.dstack([np.clip(out, 0, 255), im[..., 3]]).astype("uint8")).quantize(64, method=Image.Quantize.FASTOCTREE).save(R + f"fighters/{c}.png", optimize=True)
