# 다온 대륙 지도 그림 만들기 (2026-12-26 다시 지음)
#   python3 -I tools/build-map.py .   →  assets/map/world.webp (세로 1500×2750) · world_s.webp (작은 것)
#
# 선생님이 준 전체 지도(tools/src/world-ref.webp)에서 읽은 것:
#   · 대륙은 '세로로 긴 한 장'이고, 맨 아래 3월 시작 마을에서 금빛 이음길이 굽이굽이 올라가 맨 위 2월 이음의 문에서 끝난다.
#   · 아래는 봄 들판·숲, 가운데는 강과 바다, 그 위는 단풍, 위쪽은 눈과 밤하늘 — 올라갈수록 계절이 흐른다.
#   · 마을은 따로 떨어진 섬이 아니라 땅에 이어 붙어 있다.
# 그래서 그 그림을 그대로 깔지 않고, 월별 배경 12장을 같은 순서·같은 자리(왼쪽·오른쪽 갈지자)에 놓아 서로 녹아들게 이어 붙인다.
# 글씨·길·등불은 그림에 굽지 않는다(지도 화면과 오프닝이 그 위에 그려서 켜고 끌 수 있게). 자리는 stages/index.js 의 x·y 를 읽는다.
import sys, math, random, re
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
ROOT = sys.argv[1]
W, H = 1500, 2750
rnd = random.Random(26)

# 1) 바탕: 위는 밤하늘, 아래로 갈수록 보랏빛 → 청록 → 봄 들판. 전체 지도 그림의 색을 크게 번지게 섞어 바다·단풍·눈 자리의 빛깔을 물려받는다
src = Image.open(ROOT + '/tools/src/world-ref.webp').convert('RGB')
core = src.crop((30, 150, 834, 1120)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(70))
core = np.asarray(ImageEnhance.Color(core).enhance(1.25)).astype(np.float32)
yy = np.linspace(0, 1, H)[:, None, None]
stops = [(0, (14, 18, 48)), (0.18, (38, 34, 86)), (0.42, (62, 52, 96)), (0.62, (40, 84, 104)), (0.82, (46, 96, 78)), (1, (40, 82, 60))]
base = np.zeros((H, 1, 3), np.float32)
for (a, ca), (b, cb) in zip(stops, stops[1:]):
    m = (yy >= a) & (yy <= b); t = np.clip((yy - a) / (b - a), 0, 1)
    base = np.where(m, np.array(ca, np.float32) + (np.array(cb, np.float32) - np.array(ca, np.float32)) * t, base)
canvas = Image.fromarray(np.clip(base * 0.6 + core * 0.4, 0, 255).astype(np.uint8))

# 2) 마을 그림: 달마다 (그림에서 가운데로 둘 곳 fx·fy, 잘라 낼 너비 비율, 지도에 놓는 너비)
idx = open(ROOT + '/stages/index.js', encoding='utf-8').read()
POS = {int(m): (float(x), float(y)) for m, x, y in re.findall(r"month: (\d+), x: ([\d.]+), y: ([\d.]+)", idx)}
CROP = {3: (0.50, 0.56, 0.86, 820), 4: (0.50, 0.58, 0.84, 820), 5: (0.40, 0.60, 0.84, 800), 6: (0.46, 0.56, 0.86, 800),
        7: (0.58, 0.52, 0.84, 800), 8: (0.58, 0.56, 0.84, 800), 9: (0.46, 0.66, 0.80, 800), 10: (0.50, 0.54, 0.86, 800),
        11: (0.46, 0.56, 0.84, 800), 12: (0.50, 0.56, 0.86, 800), 1: (0.48, 0.54, 0.86, 800), 2: (0.48, 0.50, 0.90, 960)}
def blob(w, h, seed, feather):
    r = random.Random(seed); n = 540; ph = [r.random() * 6.28 for _ in range(4)]; am = [0.05, 0.04, 0.03, 0.02]; pts = []
    for i in range(n):
        t = i / n * 2 * math.pi; rad = 0.84 + sum(am[j] * math.sin((j + 2) * t + ph[j]) for j in range(4))
        ct, sn = math.cos(t), math.sin(t); e = 2.4
        rr = rad / ((abs(ct) ** e + abs(sn) ** e) ** (1 / e))
        pts.append((w / 2 + ct * rr * w / 2 * 0.9, h / 2 + sn * rr * h / 2 * 0.9))
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon(pts, fill=255)
    return m.filter(ImageFilter.GaussianBlur(feather))
# 위쪽(먼 곳)부터 놓아 아래 마을이 살짝 덮게 — 가까운 곳이 앞에 온다
for m in sorted(POS, key=lambda k: POS[k][1]):
    fx, fy, cw, ow = CROP[m]; x, y = POS[m]
    im = Image.open(ROOT + '/assets/bg/m%02d.webp' % m).convert('RGB'); w, h = im.size
    bw = int(w * cw); bh = int(bw * 0.60)
    x0 = int(min(max(fx * w - bw / 2, 0), w - bw)); y0 = int(min(max(fy * h - bh / 2, 0), h - bh))
    oh = int(ow * 0.60); im = im.crop((x0, y0, x0 + bw, y0 + bh)).resize((ow, oh), Image.LANCZOS)
    canvas.paste(im, (int(x * W - ow / 2), int(y * H - oh / 2)), blob(ow, oh, m * 31 + 7, 46))

# 3) 한 장으로 묶기: 별(위쪽), 마을 사이 옅은 안개, 가장자리 어둡게
d = ImageDraw.Draw(canvas, 'RGBA')
for i in range(420):
    x, y = rnd.random() * W, rnd.random() ** 2.2 * H * 0.2; r = rnd.choice([1, 1, 1.4, 1.8, 2.6]); al = int(90 + rnd.random() * 165)
    d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 246, 220, al))
mist = Image.new('RGBA', (W, H), (0, 0, 0, 0)); md = ImageDraw.Draw(mist)
for i in range(60):
    cy = (0.2 + rnd.random() * 0.8) * H; cx = rnd.random() * W
    rw, rh = 120 + rnd.random() * 200, 50 + rnd.random() * 70
    md.ellipse((cx - rw, cy - rh, cx + rw, cy + rh), fill=(232, 226, 250, int(14 + rnd.random() * 22)))
canvas = Image.alpha_composite(canvas.convert('RGBA'), mist.filter(ImageFilter.GaussianBlur(34))).convert('RGB')
a = np.asarray(canvas).astype(np.float32)
xx = np.linspace(-1, 1, W)[None, :, None]; yv = np.linspace(-1, 1, H)[:, None, None]
a *= 1 - 0.30 * np.clip(np.abs(xx) ** 3.2 * 0.9 + np.abs(yv) ** 6 * 0.6, 0, 1)
out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
out.save(ROOT + '/assets/map/world.webp', quality=80, method=6)
out.resize((750, 1375), Image.LANCZOS).save(ROOT + '/assets/map/world_s.webp', quality=76, method=6)
print('ok')
