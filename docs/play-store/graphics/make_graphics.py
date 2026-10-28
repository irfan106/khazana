# Regenerate: python docs/play-store/graphics/make_graphics.py . docs/play-store/graphics
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
root, out = sys.argv[1], sys.argv[2]
fonts = root + '/node_modules/@expo-google-fonts/manrope/'
icon = Image.open(root + '/assets/icon.png').convert('RGBA')

# 512x512 store icon (Play adds the rounded mask itself).
icon.resize((512, 512), Image.LANCZOS).convert('RGB').save(out + '/icon-512.png', optimize=True)

# 1024x500 feature graphic: icon art on the left, name and promise on the right.
bg = icon.getpixel((8, 8))[:3]
W, H = 1024, 500
fg = Image.new('RGB', (W, H), bg)
glow = Image.new('L', (W, H), 0)
ImageDraw.Draw(glow).ellipse((60, 40, 480, 460), fill=70)
glow = glow.filter(ImageFilter.GaussianBlur(90))
fg = Image.composite(Image.new('RGB', (W, H), (52, 64, 92)), fg, glow)
art = icon.resize((440, 440), Image.LANCZOS)
mask = Image.new('L', art.size, 0)
ImageDraw.Draw(mask).ellipse((10, 10, 430, 430), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(40))
fg.paste(art, (50, 30), mask)
d = ImageDraw.Draw(fg)
title = ImageFont.truetype(fonts + '800ExtraBold/Manrope_800ExtraBold.ttf', 88)
line = ImageFont.truetype(fonts + '500Medium/Manrope_500Medium.ttf', 32)
small = ImageFont.truetype(fonts + '600SemiBold/Manrope_600SemiBold.ttf', 20)
x = 505
d.text((x, 130), 'Vaultlet', font=title, fill=(242, 244, 248))
d.text((x, 245), 'Cards, IDs and passwords', font=line, fill=(196, 204, 220))
d.text((x, 287), 'encrypted on your phone.', font=line, fill=(196, 204, 220))
pill = 'NO INTERNET · NO ACCOUNT · NO ADS'
d.rounded_rectangle((x, 354, x + d.textlength(pill, font=small) + 36, 394), radius=20, fill=(30, 36, 50))
d.text((x + 18, 362), pill, font=small, fill=(157, 180, 224))
fg.save(out + '/feature-graphic-1024x500.png', optimize=True)
