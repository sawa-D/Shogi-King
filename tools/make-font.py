# 明朝体フォント（Shippori Mincho B1 ExtraBold）から、アプリで使う文字だけを取り出して小さくするスクリプト
#
# 日本語フォントは1つで数MBあり、そのままだとアプリや Web の読み込みが重くなる。
# 見出しや駒の文字など「決まった文字」にしか明朝体を使わないので、
# ソースコードに出てくる文字だけを残す（サブセット化）。
#
# 使い方（文字を増やしたときに実行しなおす）:
#   cd /tmp && npm pack @expo-google-fonts/shippori-mincho-b1 && tar xzf expo-google-fonts-shippori-mincho-b1-*.tgz
#   pip install fonttools
#   python3 tools/make-font.py /tmp/package/800ExtraBold/ShipporiMinchoB1_800ExtraBold.ttf
import sys, pathlib, subprocess, re

def without_comments(src):
    # コメント（/* … */ と // …）の文字は画面に出ないので数えない。http:// の // は残す
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
    src = re.sub(r'\{/\*.*?\*/\}', '', src, flags=re.S)
    return re.sub(r'(?<![:"\'])//.*', '', src)

root = pathlib.Path(__file__).resolve().parent.parent
chars = set(chr(c) for c in range(0x20, 0x7f))          # 英数字と記号
chars |= set('壱弐参肆伍陸漆捌玖拾０１２３４５６７８９＋−・…「」（）！？')
for d in ['native/app', 'native/src', 'js']:
    for f in (root / d).rglob('*.js'):
        chars |= {ch for ch in without_comments(f.read_text(encoding='utf-8')) if ord(ch) > 0x7f}

out = root / 'native/assets/fonts/mincho.ttf'
out.parent.mkdir(parents=True, exist_ok=True)
text = ''.join(sorted(chars))
subprocess.run(['pyftsubset', sys.argv[1], f'--text={text}', f'--output-file={out}', '--layout-features=*', '--no-hinting'], check=True)
print(len(chars), '文字 →', out, out.stat().st_size // 1024, 'KB')
