# アプリアイコンの元の絵（SVG）。採用したのは案 D2（駒と札）。
# 絵を直したら、Playwright でフォント（Shippori Mincho B1 ExtraBold）を読み込んで 1024×1024 の PNG に描き直し、
# native/assets/icon.png などを置き換える
# アプリアイコンの案（1024×1024 の SVG）。キャンバスにも、本番の PNG 作りにも使う
INK='#1b1712'; RED='#c8361d'; PAPER='#f2ebdd'; PAPER2='#fbf5e8'
F="'Shippori Mincho B1', 'Mincho', serif"
def piece(cx, cy, w, h, fill, stroke, sw, rot=0):
    # 将棋の駒の五角形（上がとがった形）
    x0, y0 = cx - w/2, cy - h/2
    pts = [(cx, y0), (x0 + w*0.88, y0 + h*0.17), (x0 + w, y0 + h), (x0, y0 + h), (x0 + w*0.12, y0 + h*0.17)]
    p = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
    return f'<polygon points="{p}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" transform="rotate({rot} {cx} {cy})"/>'
def text(ch, x, y, size, color, rot=0, weight=800):
    return f'<text x="{x}" y="{y}" font-family="{F}" font-weight="{weight}" font-size="{size}" fill="{color}" text-anchor="middle" dominant-baseline="central" transform="rotate({rot} {x} {y})">{ch}</text>'
def svg(body, bg):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%"><rect width="1024" height="1024" fill="{bg}"/>{body}</svg>'

ICONS = {
  # A 駒：墨の地に、紙の駒と「王」
  'A': svg(piece(512, 540, 600, 680, PAPER2, INK, 0) + text('王', 512, 600, 400, INK), INK),
  # B 判子：生成りの地に、朱の判子（白抜きの「王」）
  'B': svg(f'<g transform="rotate(-4 512 512)"><rect x="202" y="202" width="620" height="620" rx="44" fill="{RED}"/>'
           f'<rect x="242" y="242" width="540" height="540" rx="22" fill="none" stroke="{PAPER}" stroke-width="10"/></g>'
           + text('王', 512, 520, 440, PAPER, -4), PAPER),
  # C 題字：生成りの地に、墨の大きな「将」と、朱の小さな判子
  'C': svg(text('将', 470, 500, 640, INK)
           + f'<g transform="rotate(-4 790 790)"><rect x="690" y="690" width="200" height="200" rx="18" fill="{RED}"/></g>'
           + text('王', 790, 795, 150, PAPER, -4), PAPER),
  # D 駒と札：朱の地に、傾いた札（カード）と、その前の駒
  'D': svg(f'<g transform="rotate(12 600 470)"><rect x="430" y="210" width="360" height="500" rx="26" fill="{PAPER}" stroke="{INK}" stroke-width="14"/></g>'
           + text('札', 668, 400, 170, RED, 12)
           + piece(420, 600, 440, 500, PAPER2, INK, 16, -6) + text('王', 412, 650, 280, INK, -6), RED),
}

def card_d2(kanji, ksize):
    # 札：少し大きく、左上にマナの丸（ゲームのカードと同じ）
    g = (f'<g transform="rotate(12 640 420)">'
         f'<rect x="452" y="150" width="380" height="530" rx="30" fill="{PAPER}" stroke="{INK}" stroke-width="18"/>'
         f'<circle cx="512" cy="212" r="38" fill="{INK}"/>'
         f'<text x="512" y="214" font-family="{F}" font-weight="800" font-size="56" fill="{PAPER}" text-anchor="middle" dominant-baseline="central">3</text>'
         f'<text x="676" y="380" font-family="{F}" font-weight="800" font-size="{ksize}" fill="{RED}" text-anchor="middle" dominant-baseline="central">{kanji}</text>'
         f'</g>')
    # 駒：大きく、下に墨の影（少し右下にずらした同じ形）
    shadow = piece(418, 642, 500, 568, INK, INK, 0, -6)
    front = piece(398, 622, 500, 568, PAPER2, INK, 18, -6)
    # 全体を少し右上へ（真ん中に寄せる）
    return svg('<g transform="translate(24 -34)">' + g + shadow + front + text('王', 390, 680, 320, INK, -6) + '</g>', RED)

ICONS['D2'] = card_d2('札', 190)
ICONS['D3'] = card_d2('雷', 200)
