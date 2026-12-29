"""
Cuts the pictures of the kana lessons out of "Japanese Kana Mnemonic Chart" by B. Domangue, illustrations by
LeafPiece, CC BY-SA 4.0: https://commons.wikimedia.org/wiki/File:Japanese_Kana_Mnemonic_Chart.png
The pictures stay under the same licence. Changes: cut out, made smaller, the grey sign coloured blue.

Needs Pillow, NumPy and SciPy. Run from the project: python scripts/make_kana_pictures.py <chart.png> [sheet.png]
"""
import base64, io, json, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

# For each part of the chart: its corner, the box of every picture and what to wipe out first (captions, plain signs).
# Boxes are in units of two pixels.
PARTS = [
    ((0, 0), {
        'あ': (246, 128, 398, 274), 'ア': (540, 148, 722, 270), 'い': (284, 316, 382, 448), 'イ': (546, 316, 722, 436),
        'う': (248, 456, 330, 646), 'ウ': (540, 456, 630, 646), 'え': (270, 708, 374, 828), 'エ': (621, 612, 698, 828),
        'お': (280, 876, 414, 1030), 'オ': (562, 880, 712, 1032), 'か': (894, 164, 1152, 270), 'カ': (1190, 158, 1450, 268),
        'き': (1026, 328, 1148, 464), 'キ': (1346, 314, 1456, 484), 'く': (1002, 496, 1162, 648), 'ク': (1330, 534, 1412, 650),
        'け': (1040, 682, 1142, 854), 'ケ': (1324, 726, 1428, 836), 'こ': (1010, 906, 1138, 998), 'コ': (1326, 914, 1454, 1002),
    }, [(920, 500, 1026, 524), (880, 0, 1000, 167), (1130, 0, 1228, 169), (440, 684, 617, 706), (490, 498, 552, 516), (230, 690, 332, 704), (520, 876, 630, 894), (140, 868, 306, 888)]),
    ((3000, 0), {
        'さ': (272, 94, 426, 212), 'サ': (588, 100, 720, 226), 'し': (248, 256, 406, 424), 'シ': (546, 258, 754, 430),
        'す': (288, 494, 406, 624), 'ス': (546, 470, 762, 664), 'せ': (276, 704, 388, 816), 'セ': (594, 704, 708, 816),
        'そ': (286, 864, 398, 1028), 'ソ': (596, 888, 736, 1020), 'た': (1070, 108, 1180, 218), 'タ': (1372, 104, 1462, 224),
        'ち': (1060, 308, 1166, 420), 'チ': (1360, 316, 1486, 422), 'つ': (1040, 526, 1206, 606), 'ツ': (1346, 476, 1506, 620),
        'て': (1026, 672, 1204, 828), 'テ': (1360, 690, 1500, 794), 'と': (1060, 870, 1176, 980), 'ト': (1348, 830, 1486, 986),
    }, [(440, 590, 550, 616), (1150, 480, 1396, 506), (970, 660, 1060, 684), (980, 862, 1052, 886), (490, 268, 553, 290), (440, 478, 536, 498), (180, 856, 280, 876), (520, 866, 630, 886), (1284, 868, 1348, 888), (180, 268, 242, 290)]),
    ((4700, 0), {
        'な': (938, 102, 1072, 218), 'ナ': (1262, 90, 1374, 222), 'に': (942, 252, 1044, 448), 'ニ': (1244, 254, 1342, 450),
        'ぬ': (944, 510, 1058, 630), 'ヌ': (1258, 500, 1378, 628), 'ね': (942, 706, 1056, 816), 'ネ': (1250, 674, 1358, 828),
        'の': (956, 898, 1062, 1006), 'ノ': (1248, 896, 1354, 1006),
    }, [(1200, 80, 1271, 106), (1130, 478, 1334, 499), (1150, 670, 1249, 690)]),
    ((0, 2130), {
        'は': (270, 58, 424, 216), 'ハ': (580, 30, 690, 174), 'ひ': (244, 234, 374, 406), 'ヒ': (524, 254, 712, 372),
        'ふ': (258, 448, 436, 566), 'フ': (562, 420, 726, 574), 'へ': (264, 614, 394, 752), 'ヘ': (558, 614, 690, 752),
        'ほ': (290, 800, 418, 934), 'ホ': (576, 798, 730, 934), 'ま': (1006, 0, 1162, 182), 'マ': (1298, 74, 1486, 170),
        'み': (1068, 210, 1138, 370), 'ミ': (1324, 256, 1440, 352), 'む': (1010, 416, 1214, 592), 'ム': (1316, 418, 1498, 610),
        'め': (1052, 608, 1156, 766), 'メ': (1316, 640, 1424, 748), 'も': (904, 866, 1172, 964), 'モ': (1198, 876, 1468, 964),
    }, [(200, 438, 296, 462), (500, 790, 590, 818), (950, 30, 1080, 60), (1230, 455, 1342, 560), (890, 770, 980, 886), (190, 250, 242, 272), (195, 34, 290, 56)]),
    ((3000, 2130), {
        'や': (238, 82, 416, 288), 'ヤ': (526, 88, 712, 292), 'ゆ': (296, 346, 398, 604), 'ユ': (588, 440, 704, 524),
        'よ': (278, 672, 404, 792), 'ヨ': (576, 694, 732, 786),
    }, [(230, 60, 290, 92), (515, 80, 531, 150)]),
    ((4700, 2130), {
        'ら': (50, 16, 340, 108), 'ラ': (470, 52, 620, 192), 'り': (168, 234, 236, 382), 'リ': (434, 234, 498, 382),
        'る': (164, 416, 322, 566), 'ル': (494, 384, 596, 558), 'れ': (26, 648, 384, 746), 'レ': (536, 582, 640, 760),
        'ろ': (180, 814, 272, 920), 'ロ': (480, 826, 558, 924), 'わ': (946, 82, 1150, 220), 'ワ': (1280, 104, 1368, 204),
        'を': (924, 356, 1048, 502), 'ヲ': (1216, 368, 1400, 496), 'ん': (946, 632, 1052, 738), 'ン': (1214, 630, 1386, 760),
    }, [(90, 215, 186, 237), (40, 50, 126, 170), (355, 54, 450, 170), (100, 405, 180, 430), (40, 580, 160, 696), (180, 625, 248, 650), (1170, 615, 1256, 640)]),
]
GREY, BLUE = 176, np.array([98, 170, 255])
# Drawn at 170 pt height or 300 pt width at most, for a screen with 3 pixels per point.
LARGEST = (720, 420)


def colour(grey):
    """The chart shows the sign as a wide grey line: make it blue, with smooth edges to white and to black."""
    flat = ndimage.binary_opening(abs(grey - GREY) < 14, np.ones((3, 3)))
    near = ndimage.binary_dilation(flat, np.ones((5, 5)))
    v = grey[..., None]
    to_white = BLUE + (255 - BLUE) * np.clip((v - GREY) / (255 - GREY), 0, 1)
    to_black = BLUE * np.clip(v / GREY, 0, 1)
    return np.where(near[..., None], np.where(v >= GREY, to_white, to_black), v).astype(np.uint8)


def main():
    chart = Image.open(sys.argv[1]).convert('RGBA')
    page = Image.new('RGBA', chart.size, 'white')
    page.alpha_composite(chart)
    grey = np.array(page.convert('L')).astype(float)
    pictures, images = {}, {}
    for (left, top), boxes, wiped in PARTS:
        part = grey[top:, left:].copy()
        for x0, y0, x1, y1 in wiped:
            part[2 * y0:2 * y1, 2 * x0:2 * x1] = 255
        for sign, (x0, y0, x1, y1) in boxes.items():
            cut = part[2 * y0:2 * y1, 2 * x0:2 * x1]
            rows, columns = np.where(cut.min(axis=1) < 235)[0], np.where(cut.min(axis=0) < 235)[0]
            image = Image.fromarray(colour(cut[rows[0]:rows[-1] + 1, columns[0]:columns[-1] + 1]))
            image.thumbnail(LARGEST, Image.LANCZOS)
            images[sign] = image
            file = io.BytesIO()
            image.quantize(24, dither=Image.Dither.NONE).save(file, 'PNG', optimize=True)
            pictures[sign] = {'width': image.width, 'height': image.height, 'png': base64.b64encode(file.getvalue()).decode()}
    with open('src/data/kanaPictures.json', 'w') as file:
        json.dump(pictures, file, ensure_ascii=False, separators=(',', ':'))
    print(len(pictures), 'pictures,', sum(len(p['png']) for p in pictures.values()) // 1024, 'KB')
    if len(sys.argv) > 2:
        sheet = Image.new('RGB', (12 * 160, 8 * 150), 'white')
        for i, image in enumerate(images.values()):
            small = image.copy()
            small.thumbnail((148, 138), Image.LANCZOS)
            x, y = i % 12 * 160, i // 12 * 150
            sheet.paste(small, (x + (160 - small.width) // 2, y + (150 - small.height) // 2))
            ImageDraw.Draw(sheet).rectangle((x, y, x + 159, y + 149), outline='#ddd')
        sheet.save(sys.argv[2])


main()
