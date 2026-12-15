"""生成细胞小屋的图标（PWA + Android mipmap）。无外部素材，纯 Pillow 绘制。"""
import os, math
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEAL = (47, 143, 131, 255)
TEAL_DARK = (34, 112, 103, 255)
CREAM = (246, 241, 231, 255)
CORAL = (223, 111, 88, 255)
GOLD = (201, 146, 44, 255)
INK = (44, 42, 38, 255)


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def draw_icon(size, padding_ratio=0.0, bg=True, rounded=True):
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg:
        # 轻微渐变：顶部亮一点
        for y in range(S):
            t = y / S
            col = tuple(int(TEAL[i] * (1 - t * .18) + TEAL_DARK[i] * (t * .18)) for i in range(3)) + (255,)
            d.line([(0, y), (S, y)], fill=col)
        # 纸面纹理：极淡的横向线
        for y in range(0, S, max(2, S // 180)):
            d.line([(0, y), (S, y)], fill=(255, 255, 255, 7))

    pad = S * padding_ratio
    w = S - pad * 2
    def X(p): return pad + p * w
    def Y(p): return pad + p * w

    # 烧瓶：颈 + 锥形瓶身
    neck_w = .075
    d.rounded_rectangle([X(.5 - neck_w), Y(.20), X(.5 + neck_w), Y(.40)], radius=w * .022, fill=CREAM)
    d.polygon([
        (X(.5 - neck_w), Y(.36)), (X(.5 + neck_w), Y(.36)),
        (X(.735), Y(.665)), (X(.715), Y(.705)),
        (X(.285), Y(.705)), (X(.265), Y(.665)),
    ], fill=CREAM)
    d.ellipse([X(.265), Y(.63), X(.735), Y(.775)], fill=CREAM)
    # 瓶口
    d.rounded_rectangle([X(.5 - neck_w - .035), Y(.185), X(.5 + neck_w + .035), Y(.225)], radius=w * .018, fill=CREAM)

    # 液体
    d.ellipse([X(.305), Y(.645), X(.695), Y(.735)], fill=(120, 190, 178, 255))
    d.rectangle([X(.305), Y(.69), X(.695), Y(.735)], fill=(120, 190, 178, 255))
    d.ellipse([X(.305), Y(.69), X(.695), Y(.755)], fill=(120, 190, 178, 255))

    # 细胞：一个带核的圆，贴着液面
    cx, cy, r = X(.585), Y(.665), w * .085
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=CORAL)
    d.ellipse([cx - r * .42, cy - r * .42, cx + r * .42, cy + r * .42], fill=(250, 225, 215, 255))
    # 两个小气泡
    d.ellipse([X(.40), Y(.58), X(.445), Y(.625)], outline=CREAM, width=max(3, int(w * .012)))
    d.ellipse([X(.45), Y(.515), X(.48), Y(.545)], outline=CREAM, width=max(3, int(w * .010)))

    # 底部一条手账线
    d.rounded_rectangle([X(.30), Y(.825), X(.70), Y(.842)], radius=w * .01, fill=(246, 241, 231, 145))

    img = img.resize((size, size), Image.LANCZOS)
    if rounded:
        img.putalpha(rounded_mask(size, int(size * .225)))
    return img


def main():
    out = os.path.join(ROOT, "assets", "icons")
    os.makedirs(out, exist_ok=True)
    draw_icon(512).save(os.path.join(out, "icon-512.png"))
    draw_icon(192).save(os.path.join(out, "icon-192.png"))

    # maskable：主体缩进 18%，背景铺满，避免被裁切
    S = 512
    base = Image.new("RGBA", (S, S), TEAL)
    fg = draw_icon(S, padding_ratio=.17, bg=False, rounded=False)
    base.alpha_composite(fg)
    base.save(os.path.join(out, "icon-maskable-512.png"))

    # Android mipmaps
    mips = {"mipmap-mdpi": 48, "mipmap-hdpi": 72, "mipmap-xhdpi": 96,
            "mipmap-xxhdpi": 144, "mipmap-xxxhdpi": 192}
    for folder, px in mips.items():
        p = os.path.join(ROOT, "android", "app", "src", "main", "res", folder)
        os.makedirs(p, exist_ok=True)
        ic = draw_icon(px * 4)
        ic.resize((px, px), Image.LANCZOS).save(os.path.join(p, "ic_launcher.png"))
        # 圆形图标
        sq = draw_icon(px * 4)
        mask = Image.new("L", (px * 4, px * 4), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, px * 4 - 1, px * 4 - 1], fill=255)
        sq.putalpha(mask)
        sq.resize((px, px), Image.LANCZOS).save(os.path.join(p, "ic_launcher_round.png"))

    # 启动画面用的居中图
    draw_icon(320).save(os.path.join(out, "splash-icon.png"))
    print("icons written to", out)


if __name__ == "__main__":
    main()
