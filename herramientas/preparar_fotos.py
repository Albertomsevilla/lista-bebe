"""Convierte fotos descargadas en cuadrados de 600x600 con fondo blanco para img/.
Uso:  python herramientas/preparar_fotos.py CARPETA_ORIGEN img hoja_contacto.jpg
Cada archivo de CARPETA_ORIGEN (sin extensión, p. ej. «cambiador») se guarda como img/cambiador.jpg.
hoja_contacto.jpg es una miniatura de todas para revisarlas de un vistazo.
Requiere Pillow.
"""
import sys, os
from PIL import Image
src, dst, sheet = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(dst, exist_ok=True)
names = sorted(os.listdir(src))
thumbs = []
for n in names:
    im = Image.open(os.path.join(src, n)).convert("RGB")
    im.thumbnail((560, 560), Image.LANCZOS)
    canvas = Image.new("RGB", (600, 600), (255, 255, 255))
    canvas.paste(im, ((600 - im.width) // 2, (600 - im.height) // 2))
    out = os.path.join(dst, n + ".jpg")
    canvas.save(out, "JPEG", quality=80, optimize=True, progressive=True)
    thumbs.append(canvas.resize((200, 200)))
    print(n, os.path.getsize(out))
cols = 5
rows = (len(thumbs) + cols - 1) // cols
cs = Image.new("RGB", (cols * 200, rows * 200), (230, 230, 230))
for i, t in enumerate(thumbs):
    cs.paste(t, ((i % cols) * 200, (i // cols) * 200))
cs.save(sheet)
print(names)
