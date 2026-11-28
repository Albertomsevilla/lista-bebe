"""Genera los iconos de la luna en iconos/ (favicon-32, apple-touch-icon, icon-192, icon-512, maskable).
Uso (desde la carpeta lista-bebe):  python herramientas/generar_iconos.py iconos
Requiere Pillow. favicon.svg está hecho a mano y no lo genera este script.
"""
import sys, os, math
from PIL import Image, ImageDraw
out = sys.argv[1]
def icon(size, maskable=False):
    S = 4; W = size * S
    im = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable:
        d.rectangle([0, 0, W, W], fill=(36, 52, 94))
    else:
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=int(W * 0.22), fill=(36, 52, 94))
    # luna creciente
    R = W * (0.28 if maskable else 0.32); cx, cy = W * 0.47, W * 0.52
    moon = Image.new("L", (W, W), 0); md = ImageDraw.Draw(moon)
    md.ellipse([cx - R, cy - R, cx + R, cy + R], fill=255)
    o = R * 0.62
    md.ellipse([cx - R + o, cy - R - o * 0.45, cx + R + o, cy + R - o * 0.45], fill=0)
    im.paste((255, 233, 168, 255), (0, 0), moon)
    # estrellitas
    def star(x, y, r, col):
        pts = []
        for k in range(10):
            a = -math.pi / 2 + k * math.pi / 5
            rr = r if k % 2 == 0 else r * 0.45
            pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
        d.polygon(pts, fill=col)
    k = 0.85 if maskable else 1
    star(W * (0.5 + 0.22 * k), W * (0.5 - 0.22 * k), W * 0.085, (244, 198, 211, 255))
    star(W * (0.5 + 0.17 * k), W * (0.5 + 0.13 * k), W * 0.05, (191, 230, 220, 255))
    return im.resize((size, size), Image.LANCZOS)
icon(180).save(os.path.join(out, "apple-touch-icon.png"))
icon(32).save(os.path.join(out, "favicon-32.png"))
icon(192).save(os.path.join(out, "icon-192.png"))
icon(512).save(os.path.join(out, "icon-512.png"))
icon(512, maskable=True).save(os.path.join(out, "icon-maskable-512.png"))
print("ok")
