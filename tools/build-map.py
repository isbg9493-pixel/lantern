# 새 세계 지도 재료 만들기: 선생님이 준 전체 지도(색감·바탕)와 월별 배경 12장(마을 섬)을 재료로 가로 지도를 다시 짠다.
import sys, math, random
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
ROOT = sys.argv[1]
W, H = 1600, 1000
# 1) 바탕: 밤하늘(위) → 깊은 청록 들판(아래) 바탕에, 전체 지도 그림의 색을 크게 번지게 얹고, 마을 자리마다 그 마을 그림의 빛깔을 은은하게 깐다
import re
src = Image.open(ROOT + '/tools/src/world-ref.webp').convert('RGB')
core = src.crop((40, 190, 824, 1110)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(60))
core = np.asarray(ImageEnhance.Color(core).enhance(1.3)).astype(np.float32)
yy = np.linspace(0, 1, H)[:, None, None]; xx = np.linspace(0, 1, W)[None, :, None]
top, mid, bot = np.array([22, 26, 64], np.float32), np.array([52, 44, 104], np.float32), np.array([30, 74, 86], np.float32)
base = np.where(yy < 0.5, top + (mid - top) * (yy / 0.5), mid + (bot - mid) * ((yy - 0.5) / 0.5)) + xx * 0
a = base * 0.62 + core * 0.38
idx = open(ROOT + '/stages/index.js', encoding='utf-8').read()
halo = np.zeros((H, W, 3), np.float32); wsum = np.zeros((H, W, 1), np.float32)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
for m, x, y in re.findall(r"month: (\d+), x: ([\d.]+), y: ([\d.]+)", idx):
    im = Image.open(ROOT + '/assets/bg/m%02d_s.webp' % int(m)).convert('RGB'); col = np.asarray(im).reshape(-1, 3).mean(0)
    col = col / max(col.max(), 1) * 150                          # 빛깔만 남기고 밝기는 고르게
    g = np.exp(-(((X - float(x) * W) / 210) ** 2 + ((Y - float(y) * H) / 150) ** 2))[:, :, None]
    halo += g * col; wsum += g
k = np.clip(wsum, 0, 1) * 0.5
a = a * (1 - k) + (halo / np.maximum(wsum, 1e-3)) * k
vig = 1 - 0.38 * (((xx - 0.5) * 2) ** 2 * 0.6 + ((yy - 0.5) * 2) ** 2 * 0.4)   # 가장자리 어둡게
bg = Image.fromarray(np.clip(a * vig, 0, 255).astype(np.uint8))
d = ImageDraw.Draw(bg, 'RGBA'); rnd = random.Random(12)
for i in range(260):                                           # 별
    x, y = rnd.random() * W, rnd.random() ** 1.6 * H * 0.7; r = rnd.choice([1, 1, 1, 1.5, 2.2]); al = int(70 + rnd.random() * 170 * (1 - y / (H * 0.7)))
    d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 244, 214, al))
bg.save(ROOT + '/assets/map/sea.webp', quality=80, method=6)
# 2) 마을 섬 12개: 월별 배경 가운데를 잘라 가장자리가 구름처럼 풀리는 덩어리로
IW, IH = 440, 338
def blob_mask(seed):
    r = random.Random(seed); n = 720; pts = []
    ph = [r.random() * 6.28 for _ in range(4)]; am = [0.05, 0.035, 0.025, 0.015]
    for i in range(n):
        t = i / n * 2 * math.pi; rad = 0.86 + sum(am[j] * math.sin((j + 2) * t + ph[j]) for j in range(4))
        ct, stn = math.cos(t), math.sin(t); e = 2.6                 # 둥근 네모(슈퍼타원)
        rr = rad / ((abs(ct) ** e + abs(stn) ** e) ** (1 / e))
        pts.append((IW / 2 + ct * rr * IW / 2 * 0.93, IH / 2 + stn * rr * IH / 2 * 0.93))
    m = Image.new('L', (IW, IH), 0); ImageDraw.Draw(m).polygon(pts, fill=255)
    return m.filter(ImageFilter.GaussianBlur(9))
FOCUS = {3: 0.5, 4: 0.48, 5: 0.42, 6: 0.42, 7: 0.56, 8: 0.6, 9: 0.55, 10: 0.5, 11: 0.42, 12: 0.5, 1: 0.52, 2: 0.56}   # 그림에서 가운데로 둘 곳(가로 0~1)
for m in range(1, 13):
    im = Image.open(ROOT + '/assets/bg/m%02d.webp' % m).convert('RGB'); w, h = im.size
    cw = int(h * IW / IH); x0 = int(min(max(FOCUS[m] * w - cw / 2, 0), w - cw))
    im = im.crop((x0, 0, x0 + cw, h)).resize((IW, IH), Image.LANCZOS)
    im.putalpha(blob_mask(m * 31 + 5))
    im.save(ROOT + '/assets/map/i%02d.webp' % m, quality=82, method=6)
print('ok')
