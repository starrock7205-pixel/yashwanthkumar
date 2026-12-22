#!/usr/bin/env python3
"""Generate the two baked plates for scenes 4 and 6."""
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
import math, random, os

random.seed(7205)
ANTON = '/tmp/fonts/Anton-Regular.ttf'
W, H = 1600, 900
ROOT = '/home/user/yashwanthkumar'


def noise_layer(w, h, sigma, blur=0):
    n = Image.effect_noise((w, h), sigma).convert('L')
    if blur:
        n = n.filter(ImageFilter.GaussianBlur(blur))
    return n


def add_glow(base, draw_fn, color, passes=(26, 14, 6, 2), alphas=(26, 40, 70, 150)):
    for rad, a in zip(passes, alphas):
        layer = Image.new('RGBA', base.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        draw_fn(d, tuple(color) + (a,))
        if rad:
            layer = layer.filter(ImageFilter.GaussianBlur(rad))
        base.alpha_composite(layer)


def room_plate():
    img = Image.new('RGBA', (W, H), (7, 5, 5, 255))
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(6 + 14 * t * t), int(4 + 8 * t * t),
                                       int(4 + 6 * t * t), 255))
    haze = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(haze)
    hd.rectangle([0, 380, W, 660], fill=(30, 16, 10, 60))
    img.alpha_composite(haze.filter(ImageFilter.GaussianBlur(80)))

    def ring_fn(dd, col):
        dd.ellipse([802 - 392, 34 - 148, 802 + 392, 34 + 148],
                   outline=col, width=5)
    add_glow(img, ring_fn, (255, 176, 110), passes=(34, 18, 8, 0),
             alphas=(30, 55, 95, 190))

    strips = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(strips)
    for i in range(9):
        x = 802 - 330 + i * 82
        y0 = 34 + 148 * math.sqrt(max(0.0, 1 - ((x - 802) / 392) ** 2)) - 6
        sd.line([(x, y0), (x, y0 + 26)], fill=(255, 190, 130, 90), width=3)
    img.alpha_composite(strips.filter(ImageFilter.GaussianBlur(3)))

    def outer_fn(dd, col):
        dd.ellipse([798 - 372, 735 - 80, 798 + 372, 735 + 80],
                   outline=col, width=4)
    def inner_fn(dd, col):
        dd.ellipse([798 - 240, 741 - 57, 798 + 240, 741 + 57],
                   outline=col, width=3)
    add_glow(img, outer_fn, (255, 170, 105), passes=(26, 12, 4, 0),
             alphas=(40, 70, 110, 200))
    add_glow(img, inner_fn, (255, 150, 90), passes=(20, 8, 3, 0),
             alphas=(30, 55, 90, 165))

    refl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    rd = ImageDraw.Draw(refl)
    for i in range(120):
        x = random.randrange(300, 1300)
        y0 = random.randrange(700, 880)
        ln = random.randrange(12, 70)
        a = random.randrange(6, 26)
        col = (255, 150, 95, a) if random.random() < 0.72 else (150, 130, 140, a)
        rd.line([(x, y0), (x, y0 + ln)], fill=col,
                width=random.choice((1, 1, 2)))
    img.alpha_composite(refl.filter(ImageFilter.GaussianBlur(2)))

    sheen = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sheen).ellipse([798 - 420, 660, 798 + 420, 900],
                                  fill=(70, 34, 18, 46))
    img.alpha_composite(sheen.filter(ImageFilter.GaussianBlur(60)))

    pool = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(pool).ellipse([798 - 260, 630 - 70, 798 + 260, 630 + 70],
                                 fill=(255, 120, 60, 34))
    img.alpha_composite(pool.filter(ImageFilter.GaussianBlur(50)))

    g = noise_layer(W, H, 22).point(lambda v: 118 + (v - 128) // 3)
    img = ImageChops.overlay(img.convert('RGB'), g.convert('RGB')).convert('RGBA')

    vig = Image.new('L', (W, H), 0)
    ImageDraw.Draw(vig).ellipse([-260, -160, W + 260, H + 160], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(160))
    img = Image.composite(img, Image.new('RGBA', (W, H), (0, 0, 0, 255)), vig)

    os.makedirs(f'{ROOT}/public/projects', exist_ok=True)
    img.convert('RGB').save(f'{ROOT}/public/projects/plate.jpg',
                            quality=84, optimize=True)
    print('room plate done')


def fin_plate():
    img = Image.new('RGBA', (W, H), (8, 2, 3, 255))
    for i in range(26):
        cx = random.randrange(-100, W + 100)
        cy = random.randrange(int(H * 0.15), H + 80)
        rx = random.randrange(180, 520)
        ry = random.randrange(90, 260)
        a = random.randrange(14, 40)
        layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse(
            [cx - rx, cy - ry, cx + rx, cy + ry],
            fill=random.choice(((120, 14, 12), (150, 22, 14),
                                (86, 10, 14), (60, 8, 12))) + (a,))
        img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(60)))

    hot = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(hot).ellipse([430, 620, 1170, 940], fill=(170, 30, 18, 60))
    img.alpha_composite(hot.filter(ImageFilter.GaussianBlur(90)))

    n = noise_layer(W, H, 60, blur=6).convert('L')
    billowA = n.point(lambda v: max(0, (v - 118)) * 2 // 3)
    tint = Image.new('RGBA', (W, H), (150, 26, 18, 255))
    tint.putalpha(billowA)
    img.alpha_composite(tint)

    probe = ImageFont.truetype(ANTON, 200)
    bbox = probe.getbbox('YASHWANTH')
    size = int(200 * 1500 / max(1, bbox[2] - bbox[0]))
    font = ImageFont.truetype(ANTON, size)
    bbox = font.getbbox('YASHWANTH')
    w = bbox[2] - bbox[0]
    h = bbox[3] - bbox[1]
    x = (W - w) // 2 - bbox[0]
    y = int(H * 0.46) - h // 2 - bbox[1]

    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).text((x, y), 'YASHWANTH', font=font,
                              fill=(190, 34, 26, 160))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(26)))

    word = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(word).text((x, y), 'YASHWANTH', font=font,
                              fill=(244, 236, 230, 255))
    spk = Image.new('L', (W, H), 0)
    spd = ImageDraw.Draw(spk)
    for i in range(1400):
        sx = random.randrange(max(0, x - 10), max(11, min(W - 10, x + w + 10)))
        sy = random.randrange(max(0, y - 10), max(11, min(H - 10, y + h + 10)))
        r = random.choice((1, 1, 2, 3))
        spd.ellipse([sx - r, sy - r, sx + r, sy + r],
                    fill=random.randrange(60, 255))
    spk = spk.filter(ImageFilter.GaussianBlur(0.6))
    word.putalpha(ImageChops.subtract(word.getchannel('A'),
                                      spk.point(lambda v: v // 2)))
    img.alpha_composite(word)

    g = noise_layer(W, H, 16)
    img = ImageChops.overlay(
        img.convert('RGB'),
        g.point(lambda v: 120 + (v - 128) // 4).convert('RGB')).convert('RGBA')

    vig = Image.new('L', (W, H), 0)
    ImageDraw.Draw(vig).ellipse([-220, -120, W + 220, H + 120], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(150))
    img = Image.composite(img, Image.new('RGBA', (W, H), (0, 0, 0, 255)), vig)

    os.makedirs(f'{ROOT}/public/fin', exist_ok=True)
    img.convert('RGB').save(f'{ROOT}/public/fin/plate.jpg',
                            quality=86, optimize=True)
    print('fin plate done, word size', size)


room_plate()
fin_plate()
