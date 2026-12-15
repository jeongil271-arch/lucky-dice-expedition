"""v5 신규 캐릭터 8종(일반 5 + 히든 신수 3) 컷아웃 생성.

원본(downloads/new_char_*_v2.png, downloads/mythic_v2_*.png)은 읽기만 하고
배경을 제거한 320×320 투명 PNG 사본을 assets/ 에 만든다.
"""
import os
from PIL import Image
from rembg import remove, new_session

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.environ.get("CHAR_SRC_DIR", os.path.join(ROOT, "..", "downloads"))
OUT_DIR = os.path.join(ROOT, "assets")
CANVAS = 320

CHARS = {
    "puddingpeng": "new_char_1_puddingpeng_v2.png",
    "mochibunny": "new_char_2_mochibunny_v2.png",
    "honeybear": "new_char_3_honeybear_v2.png",
    "starfox": "new_char_4_starfox_v2.png",
    "matchafrog": "new_char_5_matchafrog_v2.png",
    "crystaldragon": "mythic_v2_1_dragon.png",
    "thundertiger": "mythic_v2_2_tiger.png",
    "goldenphoenix": "mythic_v2_3_phoenix.png",
}


def build(name, filename, session):
    src = os.path.join(SRC_DIR, filename)
    im = Image.open(src).convert("RGBA")
    cut = remove(im, session=session, post_process_mask=True)
    alpha = cut.split()[-1]
    bbox = alpha.point(lambda a: 255 if a > 10 else 0).getbbox()
    cut = cut.crop(bbox)
    w, h = cut.size
    side = int(max(w, h) * 1.06)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cut, ((side - w) // 2, (side - h) // 2))
    canvas = canvas.resize((CANVAS, CANVAS), Image.LANCZOS)
    out = os.path.join(OUT_DIR, f"{name}.png")
    os.makedirs(OUT_DIR, exist_ok=True)
    canvas.save(out, optimize=True)
    return out


def main():
    session = new_session("u2net")
    for name, filename in CHARS.items():
        print(build(name, filename, session))


if __name__ == "__main__":
    main()
