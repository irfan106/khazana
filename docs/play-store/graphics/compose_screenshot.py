# python docs/play-store/graphics/compose_screenshot.py . raw.png out.png "Line one" "line two" accent
# Raw captures come from the dev build's "Add store screenshot data" vault (made-up data only).
# compose.py <root> <shot.png> <out.png> <line1> <line2> [accent_word] [tilt_deg]
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
root, shot, out, l1, l2 = sys.argv[1:6]
accent = sys.argv[6] if len(sys.argv) > 6 else ''
tilt = float(sys.argv[7]) if len(sys.argv) > 7 else 0.0
F = root + '/node_modules/@expo-google-fonts/manrope/'
W, H = 1080, 1920
BG = (12, 11, 14)

# Background: near-black with a soft blue glow behind the phone.
bg = Image.new('RGB', (W, H), BG)
glow = Image.new('L', (W, H), 0)
ImageDraw.Draw(glow).ellipse((90, 620, 990, 1700), fill=110)
glow = glow.filter(ImageFilter.GaussianBlur(160))
bg = Image.composite(Image.new('RGB', (W, H), (40, 56, 92)), bg, glow)

# Screenshot: replace the real status bar with a clean one.
sc = Image.open(shot).convert('RGB')
sw, sh = sc.size
d = ImageDraw.Draw(sc)
bar = 130
d.rectangle((0, 0, sw, bar), fill=sc.getpixel((10, bar + 20)))
d.text((70, 38), '9:41', font=ImageFont.truetype(F + '600SemiBold/Manrope_600SemiBold.ttf', 52), fill=(240, 240, 244))
bx = sw - 150
d.rounded_rectangle((bx, 50, bx + 70, 86), radius=9, outline=(240, 240, 244), width=4)
d.rectangle((bx + 8, 58, bx + 62, 78), fill=(240, 240, 244))
d.rectangle((bx + 74, 61, bx + 80, 75), fill=(240, 240, 244))
for i, hgt in enumerate((14, 22, 30, 38)):
    x = bx - 90 + i * 16
    d.rectangle((x, 86 - hgt, x + 9, 86), fill=(240, 240, 244))

# Phone frame drawn here (generic, no real device art).
screen_h = 1380
screen_w = round(screen_h * sw / sh)
sc = sc.resize((screen_w, screen_h), Image.LANCZOS)
bez, r = 16, 58
pw, ph = screen_w + 2 * bez, screen_h + 2 * bez
phone = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
pd = ImageDraw.Draw(phone)
pd.rounded_rectangle((0, 0, pw - 1, ph - 1), radius=r + bez, fill=(34, 37, 45, 255))
pd.rounded_rectangle((3, 3, pw - 4, ph - 4), radius=r + bez - 3, fill=(8, 8, 10, 255))
mask = Image.new('L', sc.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, screen_w - 1, screen_h - 1), radius=r, fill=255)
phone.paste(sc, (bez, bez), mask)
cam = pw // 2
pd.ellipse((cam - 11, bez + 22, cam + 11, bez + 44), fill=(8, 8, 10, 255))
if tilt:
    phone = phone.rotate(tilt, resample=Image.BICUBIC, expand=True)

# Shadow + place.
px, py = (W - phone.width) // 2, 1920 - phone.height - 70
shadow = Image.new('L', (W, H), 0)
shadow.paste(phone.getchannel('A').point(lambda a: 150 if a else 0), (px + 10, py + 30))
shadow = shadow.filter(ImageFilter.GaussianBlur(40))
bg = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), bg, shadow)
bg.paste(phone, (px, py), phone)

# Headline.
d = ImageDraw.Draw(bg)
size = 72
while True:
    font = ImageFont.truetype(F + '800ExtraBold/Manrope_800ExtraBold.ttf', size)
    if max(d.textlength(t, font=font) for t in (l1, l2)) <= 960 or size <= 52:
        break
    size -= 2
y = 150
for line in (l1, l2):
    words = line.split(' ')
    total = d.textlength(line, font=font)
    x = (W - total) / 2
    for i, w in enumerate(words):
        t = w + (' ' if i < len(words) - 1 else '')
        d.text((x, y), t, font=font, fill=(157, 180, 224) if accent and w.strip('.,') == accent else (244, 245, 248))
        x += d.textlength(t, font=font)
    y += 92
bg.save(out, optimize=True)
