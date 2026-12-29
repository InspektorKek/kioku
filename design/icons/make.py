"""Six app icon ideas, 1024x1024, as flat layers for Icon Composer. Writes <idea>/<n>-<layer>.svg and sheet.html.
Glass, shadows and the mask belong to the system: the sheet only imitates them."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
R = lambda x, y, w, h, r, c, t="": f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" {t}/>'
C = lambda x, y, r, c: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
P = lambda d, c: f'<path d="{d}" fill="{c}"/>'
S = lambda d, c, w: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'

def waves(y, r, a, b, xs):
    return "".join(C(x, y, r, a) + C(x, y, r * .7, b) + C(x, y, r * .4, a) for x in xs)

KI = ["M372 398 L648 352", "M360 508 L672 456", "M478 282 L604 598", "M604 598 C500 560 398 588 398 668 C398 742 486 764 610 748"]
# name, title, light background, dark background, layers from back to front
ICONS = [
 ("cards", "Cards", ("#7C8CFF", "#4B4BE0"), ("#23234f", "#12122b"), [
   ("back", R(262, 232, 500, 600, 96, "#B9C2FF", 'transform="rotate(-22 512 640)"')),
   ("middle", R(262, 222, 500, 600, 96, "#DDE1FF", 'transform="rotate(-8 512 600)"')),
   ("front", R(262, 212, 500, 600, 96, "#FFFFFF", 'transform="rotate(5 512 512)"')),
   ("sign", "".join(S(d, "#4B4BE0", 54) for d in KI))]),
 ("daruma", "Daruma", ("#FFE9C7", "#FFC98A"), ("#3a2418", "#1c110b"), [
   ("body", P("M512 172 C748 172 846 356 846 540 C846 734 716 856 512 856 C308 856 178 734 178 540 C178 356 276 172 512 172 Z", "#E5383B")),
   ("face", P("M512 316 C672 316 740 392 740 486 C740 596 640 652 512 652 C384 652 284 596 284 486 C284 392 352 316 512 316 Z", "#FFF3E2")),
   ("eyes", C(410, 486, 74, "#FFFFFF") + C(614, 486, 74, "#FFFFFF") + S("M336 392 Q410 340 474 384", "#2B1B17", 34) + S("M550 384 Q614 340 688 392", "#2B1B17", 34)),
   ("pupil", C(410, 486, 46, "#2B1B17") + S("M462 736 Q512 768 562 736", "#FFD166", 34))]),
 ("fox", "Fox", ("#3DD6B5", "#0E9AA0"), ("#0d3a3d", "#071d20"), [
   ("ears", P("M214 196 Q226 164 262 184 L470 330 L250 560 Z", "#E8590C") + P("M810 196 Q798 164 762 184 L554 330 L774 560 Z", "#E8590C")),
   ("head", P("M512 290 C680 290 806 400 822 540 C828 600 640 800 548 850 Q512 868 476 850 C384 800 196 600 202 540 C218 400 344 290 512 290 Z", "#FF922B")),
   ("cheeks", P("M202 540 C300 520 420 580 512 740 C604 580 724 520 822 540 C828 600 640 800 548 850 Q512 868 476 850 C384 800 196 600 202 540 Z", "#FFFFFF")),
   ("eyes", S("M352 540 Q392 500 432 540", "#3B2416", 30) + S("M592 540 Q632 500 672 540", "#3B2416", 30) + P("M462 790 Q512 766 562 790 Q548 846 512 850 Q476 846 462 790 Z", "#3B2416"))]),
 ("torii", "Torii", ("#FFB199", "#FF5E7E"), ("#43203f", "#1d0f24"), [
   ("sun", C(512, 500, 292, "#FFF1D6")),
   ("hill", P("M0 800 C260 690 420 700 560 748 C720 800 880 760 1024 700 L1024 1024 L0 1024 Z", "#C9365F")),
   ("posts", P("M352 400 L428 400 L408 850 L316 850 Z", "#D7263D") + P("M672 400 L596 400 L616 850 L708 850 Z", "#D7263D") + R(286, 474, 452, 62, 20, "#D7263D")),
   ("beam", P("M176 270 Q512 338 848 270 Q858 266 856 280 L836 372 Q832 384 820 386 Q512 420 204 386 Q192 384 188 372 L168 280 Q166 266 176 270 Z", "#B3132B"))]),
 ("waves", "Waves", ("#BFE9FF", "#5BB8F5"), ("#0f2c4d", "#071527"), [
   ("sun", C(690, 330, 150, "#FF6B5E")),
   ("far", waves(700, 210, "#2F7FD8", "#8FCBFF", (92, 512, 932))),
   ("middle", waves(820, 210, "#1F5FBF", "#A9D8FF", (302, 722))),
   ("near", waves(960, 210, "#153E8A", "#D3ECFF", (92, 512, 932)))]),
 ("enso", "Enso", ("#FFFDF7", "#F1E7D6"), ("#2c2a33", "#141318"), [
   ("ring", S("M622 243 A290 290 0 1 0 802 512", "#E4572E", 104)),
   ("inner", S("M590 398 A146 146 0 1 0 658 496", "#F6A56F", 70)),
   ("dot", C(752, 326, 54, "#2A9D8F"))]),
]

def svg(body, extra=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" {extra}>{body}</svg>'

def icon(key, bg, layers, mode, size):
    uid = f"{key}-{mode}-{size}"
    a, b = ("#2b2b30", "#0f0f12") if mode == "tint" else bg
    groups = "".join(f'<g filter="url(#s-{uid})">{body}</g>' for _, body in layers)
    if mode == "tint": groups = f'<g filter="url(#t-{uid})">{groups}</g>'
    return svg(f'''<defs><linearGradient id="b-{uid}" x2="0" y2="1"><stop stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>
<linearGradient id="r-{uid}" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".4"/></linearGradient>
<clipPath id="c-{uid}"><rect width="1024" height="1024" rx="232"/></clipPath>
<filter id="s-{uid}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dy="14" stdDeviation="16" flood-opacity=".22"/></filter>
<filter id="t-{uid}" color-interpolation-filters="sRGB"><feColorMatrix values=".25 .5 .15 0 .08  .28 .55 .17 0 .12  .3 .6 .2 0 .2  0 0 0 1 0"/></filter></defs>
<g clip-path="url(#c-{uid})"><rect width="1024" height="1024" fill="url(#b-{uid})"/>{groups}</g>
<rect x="5" y="5" width="1014" height="1014" rx="227" fill="none" stroke="url(#r-{uid})" stroke-width="10"/>''', f'width="{size}" height="{size}"')

cells = ""
for n, (key, title, light, dark, layers) in enumerate(ICONS, 1):
    folder = os.path.join(HERE, key); os.makedirs(folder, exist_ok=True)
    for i, (name, body) in enumerate(layers, 1):
        with open(os.path.join(folder, f"{i}-{name}.svg"), "w") as f: f.write(svg(body, 'width="1024" height="1024"'))
    small = "".join(icon(key, bg, layers, mode, 84) for mode, bg in (("light", light), ("dark", dark), ("tint", dark)))
    cells += f'<div class="cell"><h2>{n}. {title}</h2>{icon(key, light, layers, "light", 250)}<div class="row">{small}</div></div>'
with open(os.path.join(HERE, "sheet.html"), "w") as f:
    f.write(f'<!doctype html><meta charset="utf-8"><title>Kioku icons</title><style>body{{margin:0;width:1080px;background:#e9ebf0;font:600 15px -apple-system}}main{{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:36px}}.cell{{background:#fff;border-radius:28px;padding:20px;text-align:center}}h2{{margin:0 0 14px;font-size:20px}}.row{{display:flex;justify-content:center;gap:12px;margin-top:18px}}</style><main>{cells}</main>')

# The same icons at the sizes iOS uses, on a page as wide as an iPhone screen (393 pt).
def home(mode, wall):
    apps = "".join(f'<div>{icon(k, l if mode == "light" else d, y, mode, 60)}<p>{t}</p></div>' for k, t, l, d, y in ICONS)
    return f'<section style="background:{wall}"><div class="home">{apps}</div></section>'
def small(size, label):
    return f'<h3>{label}, {size} pt</h3><div class="small">' + "".join(icon(k, l, y, "light", size) for k, t, l, d, y in ICONS) + "</div>"
with open(os.path.join(HERE, "device.html"), "w") as f:
    f.write(f'''<!doctype html><meta charset="utf-8"><title>Kioku icons on iPhone</title><style>body{{margin:0;width:393px;zoom:1.5;background:#fff;font:-apple-system;font-family:-apple-system}}
section{{padding:24px 27px 14px}}.home{{display:grid;grid-template-columns:repeat(4,60px);justify-content:space-between;row-gap:16px}}.home div{{text-align:center}}p{{margin:4px 0 0;font-size:12px;color:#fff}}
h3{{margin:16px 27px 8px;font-size:13px;color:#666}}.small{{display:flex;gap:18px;padding:0 27px;align-items:center}}</style>
{home("light", "linear-gradient(#6fa8dc,#b58fc9)")}{home("dark", "linear-gradient(#10182b,#2a1f3d)")}{home("tint", "linear-gradient(#10182b,#2a1f3d)")}
{small(40, "Spotlight")}{small(29, "Settings")}''')
