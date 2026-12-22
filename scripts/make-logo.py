"""Builds the vector logo (SVG) for 谷塚駅東口共同駐車場.
Mark: drawn by hand as closed contours (fill-rule evenodd), so the same paths give
the solid logo and the outlined (ink-saving) logo. Wordmark: Noto Sans CJK JP Black outlines.
Run: python3 scripts/make-logo.py  → public/images/*.svg"""
from fontTools.ttLib import TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import os, sys

NAVY = '#003870'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/images'

# ---------------------------------------------------------------- mark (viewBox 0 0 290 400)
def ring(cx, cy, r):
    return f'M{cx-r},{cy} A{r},{r} 0 1 0 {cx+r},{cy} A{r},{r} 0 1 0 {cx-r},{cy} Z'

def lamp(cx, cy):
    # 2017-style headlamp: navy half-ring centred on a white disc (the disc is a ring() hole),
    # outer radius 20.944, inner half of it, so the white margin around it is even
    ro, ri = 20.944, 10.472
    return f'M{cx-ro:.3f},{cy} A{ro},{ro} 0 0 1 {cx+ro:.3f},{cy} H{cx+ri:.3f} A{ri},{ri} 0 0 0 {cx-ri:.3f},{cy} Z'

# Official mark from 2026-12-20 (owner): the car of the facade sign v21. In sign scale
# (1 unit = 2.5 mm) the windscreen frame is 30 mm on all three sides, the smile line 30 mm
# from the body edge, wheel bottoms and shoulders rounded 30 mm, umbrella = two even arcs.
MARK = [
    # canopy: elliptical top, straight sides, lower edge = two even arcs meeting at the centre
    'M0,180 V92 A145,92 0 0 1 290,92 V180 A135.65,135.65 0 0 0 145,180 A135.65,135.65 0 0 0 0,180 Z',
    # letter P (outer contour, then its counter)
    'M106,37 Q106,32 111,32 H160 A34,34 0 0 1 160,100 H125 V131 Q125,136 120,136 H111 Q106,136 106,131 Z',
    'M125,51 H160 A15,15 0 0 1 160,81 H125 Z',
    # car body with roof, two wheels (radius 12 on shoulders and wheel bottoms)
    'M84,188 H206 Q212,188 216,193 L276,256 L279.69,256.53 A12,12 0 0 1 290,268.41 V274 V388 A12,12 0 0 1 278,400 '
    'H230 A12,12 0 0 1 218,388 V362 H72 V388 A12,12 0 0 1 60,400 H12 A12,12 0 0 1 0,388 V268.41 '
    'A12,12 0 0 1 10.31,256.53 L14,256 L74,193 Q78,188 84,188 Z',
    # windscreen (frame 12 wide on roof and both sides)
    'M83.95,200.11 H206.05 L255.47,252 H34.53 Z',
    # bumper line (a U-shaped groove, 6 wide, 12 from the body edge)
    'M12.11,288 V300 A33,33 0 0 0 45.11,333 H244.89 A33,33 0 0 0 277.89,300 V288 A3,3 0 0 0 271.89,288 V300 '
    'A27,27 0 0 1 244.89,327 H45.11 A27,27 0 0 1 18.11,300 V288 A3,3 0 0 0 12.11,288 Z',
]
# headlamps: white discs (r 27), then the navy half-rings inside them
MARK += [ring(57.22, 286, 27), ring(232.78, 286, 27), lamp(57.22, 286), lamp(232.78, 286)]

# ---------------------------------------------------------------- wordmark from font outlines
font = TTCollection('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc').fonts[0]
gs, cmap = font.getGlyphSet(), font.getBestCmap()

INK = [1e9, 1e9, -1e9, -1e9]  # ink bounds of the whole wordmark (x0, y0, x1, y1)

def glyph(ch, x, y, size):
    """Path for one character with its em box at (x, y), size × size."""
    pen, bp = SVGPathPen(gs), BoundsPen(gs)
    s = size / 1000
    # font units: y up, baseline at 0, em box from -120 to 880
    t = (s, 0, 0, -s, x, y + 880 * s)
    gs[cmap[ord(ch)]].draw(TransformPen(pen, t))
    gs[cmap[ord(ch)]].draw(TransformPen(bp, t))
    b = bp.bounds
    INK[:] = [min(INK[0], b[0]), min(INK[1], b[1]), max(INK[2], b[2]), max(INK[3], b[3])]
    return pen.getCommands()

BIG, SMALL, GAP = 200, 100, 4
word, x = [], 0
for ch in '谷塚駅':
    word.append(glyph(ch, x, 0, BIG)); x += BIG + GAP
for i, ch in enumerate('東口'):
    word.append(glyph(ch, x + i * SMALL, 0, SMALL))
for i, ch in enumerate('共同'):
    word.append(glyph(ch, x + i * SMALL, SMALL, SMALL))
x += 2 * SMALL + GAP
for ch in '駐車場':
    word.append(glyph(ch, x, 0, BIG)); x += BIG + GAP
WORD_W = x - GAP

# ---------------------------------------------------------------- SVG writers
def solid(paths, w, h, color):
    d = ' '.join(paths)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'<path fill="{color}" fill-rule="evenodd" d="{d}"/></svg>\n')

def outline(paths, w, h, color, line):
    # stroke twice the line width, clipped to the shape: the line sits inside the edge,
    # so the outlined logo keeps exactly the same silhouette as the solid one
    d = ' '.join(paths)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'<defs><clipPath id="c"><path clip-rule="evenodd" d="{d}"/></clipPath></defs>'
            f'<path clip-path="url(#c)" fill="none" stroke="{color}" stroke-width="{line * 2}" '
            f'stroke-linejoin="round" d="{d}"/></svg>\n')

CAR_TOP, CAR_BOTTOM, MARK_W = 188, 400, 290
LOCKUP_GAP = 90  # space between the mark and the lettering, in mark units

def lockup(color, line=None, word_line=None, level=False):
    """Mark + lettering side by side. The lettering is as tall as the car (roof to tyres)
    and its bottom sits on the same line as the bottom of the tyres.
    level=True (owner, 2026-11-20): the lettering is as tall as the whole mark (P to tyres).
    Shown at 2/3 of the height of the classic lockup: PC header and footer, invoices, PDFs.
    The classic lockup stays on phones until the mobile design pass."""
    k = ((400 if level else CAR_BOTTOM - CAR_TOP)) / (INK[3] - INK[1])
    tx = MARK_W + LOCKUP_GAP - INK[0] * k
    ty = CAR_BOTTOM - INK[3] * k
    w = MARK_W + LOCKUP_GAP + (INK[2] - INK[0]) * k
    m, wd = ' '.join(MARK), ' '.join(word)
    if line is None:
        body = (f'<path fill="{color}" fill-rule="evenodd" d="{m}"/>'
                f'<path transform="translate({tx:.2f},{ty:.2f}) scale({k:.4f})" fill="{color}" fill-rule="evenodd" d="{wd}"/>')
        defs = ''
    else:
        lw = (word_line or line) / k  # printed line width on the lettering, in lettering units
        defs = (f'<defs><clipPath id="m"><path clip-rule="evenodd" d="{m}"/></clipPath>'
                f'<clipPath id="w"><path clip-rule="evenodd" d="{wd}"/></clipPath></defs>')
        body = (f'<path clip-path="url(#m)" fill="none" stroke="{color}" stroke-width="{line * 2}" stroke-linejoin="round" d="{m}"/>'
                f'<g transform="translate({tx:.2f},{ty:.2f}) scale({k:.4f})"><path clip-path="url(#w)" fill="none" '
                f'stroke="{color}" stroke-width="{lw * 2:.2f}" stroke-linejoin="round" d="{wd}"/></g>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} 400" width="{w:.0f}" height="400">'
            + defs + body + '</svg>\n')

def tab_icon():
    """Browser tab icon (owner, 2026-12-22, option 2): white rounded square, navy mark filling it.
    Bumper line and lamp half-rings left out (too fine at 16 px); lamps stay as plain holes."""
    paths = MARK[:5] + [ring(57.22, 286, 27), ring(232.78, 286, 27)]
    s = 54 / 400
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
            '<rect width="64" height="64" rx="12" fill="#FFFFFF"/>'
            f'<path fill="{NAVY}" fill-rule="evenodd" transform="translate({(64 - 290 * s) / 2:.3f} 5) scale({s})" '
            f'd="{" ".join(paths)}"/></svg>\n')

files = {
    'favicon.svg': tab_icon(),
    'logo-mark.svg': solid(MARK, 290, 400, NAVY),
    'logo-mark-white.svg': solid(MARK, 290, 400, '#FFFFFF'),
    'logo-mark-outline.svg': outline(MARK, 290, 400, NAVY, 9),
    'wordmark.svg': solid(word, WORD_W, 200, NAVY),
    'wordmark-white.svg': solid(word, WORD_W, 200, '#FFFFFF'),
    'wordmark-outline.svg': outline(word, WORD_W, 200, NAVY, 5),
    'logo-lockup.svg': lockup(NAVY),
    'logo-lockup-white.svg': lockup('#FFFFFF'),
    'logo-lockup-outline.svg': lockup(NAVY, 10, 7),
    'logo-lockup-level.svg': lockup(NAVY, level=True),
    'logo-lockup-level-white.svg': lockup('#FFFFFF', level=True),
    'logo-lockup-level-outline.svg': lockup(NAVY, 10, 7, level=True),
}
os.makedirs(OUT, exist_ok=True)
for name, svg in files.items():
    open(os.path.join(OUT, name), 'w').write(svg)
    print(name, len(svg))
