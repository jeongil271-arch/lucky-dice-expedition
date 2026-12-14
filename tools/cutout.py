"""럭키 주사위 탐험대 캐릭터 자산 생성 스크립트.

원본 쇼츠 캐릭터 PNG(스튜디오 배경)에서 배경을 제거하고,
웹 로딩용 320×320 투명 PNG 사본을 assets/ 에 만든다.

사용:
    pip install rembg onnxruntime pillow
    python3 tools/cutout.py

원본 파일(downloads/shorts_char_*.png)은 읽기만 하고 수정하지 않는다.
"""
import os
from PIL import Image

from rembg import remove, new_session

# 저장소 루트 기준 상대 경로 (이 스크립트는 tools/ 안에 있다)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.environ.get("CHAR_SRC_DIR", os.path.join(ROOT, "..", "downloads"))
OUT_DIR = os.path.join(ROOT, "assets")

CHARS = {
    "cloudpup": "shorts_char_1_cloudpup.png",
    "dumplingcat": "shorts_char_2_dumplingcat.png",
    "acornsquirrel": "shorts_char_3_acornsquirrel.png",
    "cactusdino": "shorts_char_4_cactusdino.png",
}

CANVAS = 320


def build(name: str, filename: str, session) -> str:
    src = os.path.join(SRC_DIR, filename)
    im = Image.open(src).convert("RGBA")
    cut = remove(im, session=session, post_process_mask=True)

    # 투명 여백을 잘라내고 정사각 캔버스 중앙에 3% 여백으로 배치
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


def main() -> None:
    session = new_session("u2net")
    for name, filename in CHARS.items():
        print(build(name, filename, session))


if __name__ == "__main__":
    main()
