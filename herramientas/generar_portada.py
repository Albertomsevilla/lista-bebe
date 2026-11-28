"""Genera portada.jpg (1200x630), la imagen de vista previa de WhatsApp.
Uso (desde la carpeta lista-bebe):  python herramientas/generar_portada.py portada.jpg
Requiere Pillow (pip install pillow). Los textos están al final del archivo (d.text...).
"""
import math, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

S = 2  # supersampling
W, H = 1200 * S, 630 * S
img = Image.new("RGB", (W, H))
px = img.load()
# radial-ish gradient: #3a4f86 top-right -> #24345e
c1, c2 = (58, 79, 134), (36, 52, 94)
cx, cy = W * 0.8, 0
maxd = math.hypot(W, H) * 0.75
for y in range(H):
    for x in range(0, W):
        t = min(1, math.hypot(x - cx, y - cy) / maxd)
        px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
d = ImageDraw.Draw(img)

random.seed(7)
for _ in range(70):
    x, y = random.randint(0, W), random.randint(0, int(H * 0.85))
    if 60 * S < x < 930 * S and 130 * S < y < 470 * S: continue
    r = random.choice([2, 3, 3, 4, 5]) * S / 2 * 1.4
    a = random.randint(110, 240)
    d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 233, 168))

# Hills at bottom
bg = (244, 246, 251)
pts = []
for i in range(0, 1201):
    x = i * S
    y = H - (40 + 18 * math.sin(i / 1200 * math.pi * 2.2 + 0.6)) * S
    pts.append((x, y))
pts += [(W, H), (0, H)]
d.polygon(pts, fill=(232, 238, 251))

# Mobile (right side)
line = (201, 211, 239)
mx = 1065 * S
d.line([(mx, 0), (mx, 95 * S)], fill=line, width=3 * S)
d.arc([mx - 115 * S, 95 * S, mx + 115 * S, 175 * S], 200, 340, fill=line, width=5 * S)
# hanging strings
def string(x, y0, y1): d.line([(x, y0), (x, y1)], fill=line, width=2 * S)
# moon
string(mx - 96 * S, 120 * S, 250 * S)
R = 38 * S; mcx, mcy = mx - 96 * S, 290 * S
moon = Image.new("L", (W, H), 0); md = ImageDraw.Draw(moon)
md.ellipse([mcx - R, mcy - R, mcx + R, mcy + R], fill=255)
md.ellipse([mcx - R + 26 * S, mcy - R - 14 * S, mcx + R + 26 * S, mcy + R - 14 * S], fill=0)
img.paste((255, 233, 168), (0, 0), moon)
# star
string(mx, 97 * S, 300 * S)
scx, scy, ro, ri = mx, 345 * S, 50 * S, 22 * S
star = []
for k in range(10):
    ang = -math.pi / 2 + k * math.pi / 5
    r = ro if k % 2 == 0 else ri
    star.append((scx + r * math.cos(ang), scy + r * math.sin(ang)))
d.polygon(star, fill=(244, 198, 211))
# cloud
string(mx + 96 * S, 120 * S, 215 * S)
ccx, ccy = mx + 96 * S, 255 * S
cloud = (191, 230, 220)
d.ellipse([ccx - 62 * S, ccy - 10 * S, ccx + 2 * S, ccy + 50 * S], fill=cloud)
d.ellipse([ccx - 35 * S, ccy - 40 * S, ccx + 35 * S, ccy + 30 * S], fill=cloud)
d.ellipse([ccx - 2 * S, ccy - 15 * S, ccx + 60 * S, ccy + 47 * S], fill=cloud)
d.rounded_rectangle([ccx - 50 * S, ccy + 10 * S, ccx + 48 * S, ccy + 50 * S], radius=20 * S, fill=cloud)

# Text
F = "C:/Windows/Fonts/"
def font(name, size):
    for n in name:
        try: return ImageFont.truetype(F + n, size * S)
        except OSError: pass
    return ImageFont.load_default()
f_eye = font(["segoeuib.ttf"], 30)
f_title = font(["seguibl.ttf", "segoeuib.ttf"], 96)
f_sub = font(["segoeui.ttf"], 40)
x0 = 80 * S
d.text((x0, 150 * S), "LIAM YA VIENE EN CAMINO", font=f_eye, fill=(255, 233, 168))
d.text((x0, 190 * S), "La lista de Liam", font=f_title, fill=(255, 255, 255))
d.text((x0, 330 * S), "Elige un regalo y resérvalo con tu nombre,", font=f_sub, fill=(217, 224, 245))
d.text((x0, 383 * S), "para que nadie lo repita", font=f_sub, fill=(217, 224, 245))

out = img.resize((1200, 630), Image.LANCZOS)
out.save(sys.argv[1], "JPEG", quality=88, optimize=True, progressive=True)
print("ok")
