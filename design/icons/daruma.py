"""The app icon: writes assets/daruma.icon, which Xcode turns into every appearance. Open it in Icon Composer to adjust."""
import json, os, subprocess, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "daruma.icon")
RED, CREAM, INK, WHITE = "#E5383B", "#FFF1DC", "#2B1B17", "#FFFFFF"
P = lambda d, c: f'<path d="{d}" fill="{c}"/>'
S = lambda d, c, w: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round"/>'
C = lambda x, y, r, c: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
# Parts that move on their own in the app (src/ui/daruma). Both eyes are the same drawing; the right one has no pupil yet.
LEFT, RIGHT, EYE_Y = 372, 652, 530
PARTS = {
    "body": P("M512 112 C800 112 920 330 920 556 C920 790 760 920 512 920 C264 920 104 790 104 556 C104 330 224 112 512 112 Z", RED),
    "face": P("M512 268 C724 268 816 372 816 506 C816 660 690 742 512 742 C334 742 208 660 208 506 C208 372 300 268 512 268 Z", CREAM),
    "brow-left": S("M262 372 Q366 310 456 372", INK, 54),
    "brow-right": S("M568 372 Q658 310 762 372", INK, 54),
}
for side, x in {"left": LEFT, "right": RIGHT}.items():
    # The empty eye gets an outline: white on cream disappears on a small icon.
    PARTS[f"eye-{side}"] = C(x, EYE_Y, 112, INK) + C(x, EYE_Y, 80, WHITE)
    PARTS[f"pupil-{side}"] = C(x, EYE_Y, 84, INK)
    PARTS[f"glint-{side}"] = C(x + 38, EYE_Y - 40, 32, WHITE)
# Only in the app: the calm smile and what is under the doll.
PARTS["mouth"] = S("M466 640 Q512 678 558 640", INK, 26)
PARTS["shadow"] = '<ellipse cx="512" cy="924" rx="300" ry="26" fill="#000000" fill-opacity="0.13"/>'
# Two lids meet in the line of the closed eye, so the open eye turns into that line without a change of picture.
# One pair for a blink, one for a smile, where the cheek pushes up. 400 units wide with the eye in the middle.
LID = 400
LINES = {"blink": (50, -13), "smile": (-14, 27)}  # the middle of the line under the eye's centre, and how much its ends bend
LIDS = {}
for name, (middle, bend) in LINES.items():
    end = lambda x: middle + bend * (x / 84) ** 2
    edge = lambda side, shift: P(f"M0 {side} V{200 + end(200) + shift:.1f} Q200 {200 + 2 * middle - end(200) + shift:.1f} 400 {200 + end(200) + shift:.1f} V{side} Z", INK if abs(shift) == 3 else CREAM)
    LIDS[f"{name}-upper-rim"], LIDS[f"{name}-upper"] = edge(0, 3), edge(0, -22)
    LIDS[f"{name}-lower-rim"], LIDS[f"{name}-lower"] = edge(LID, -3), edge(LID, 22)
    LIDS[f"{name}-line"] = S(f"M112 {200 + end(88):.1f} Q200 {200 + 2 * middle - end(88):.1f} 288 {200 + end(88):.1f}", INK, 40)
# What the icon shows. Fewer layers than parts: glass looks best on few, large shapes.
LAYERS = {
    "body": PARTS["body"],
    "face": PARTS["face"],
    "eyes": "".join(PARTS[name] for name in ("eye-left", "pupil-left", "eye-right", "brow-left", "brow-right")),
    "glint": PARTS["glint-left"],
}
# Red is dark once the system takes the colour away, so the tinted icon gets a lighter body.
TINTED = {"body": {"fill-specializations": [{"appearance": "tinted", "value": {"solid": "extended-gray:0.50000,1.00000"}}]}}
# Groups go from front to back.
GROUPS = [["glint", "eyes"], ["face"], ["body"]]
gradient = lambda a, b: {"linear-gradient": [a, b]}
rgb = lambda h: "srgb:" + ",".join(f"{int(h[i:i + 2], 16) / 255:.5f}" for i in (1, 3, 5)) + ",1.00000"
icon = {
    "fill-specializations": [
        {"value": gradient(rgb("#FFE9C7"), rgb("#FFC27A"))},
        {"appearance": "dark", "value": gradient(rgb("#3A2418"), rgb("#1C110B"))},
    ],
    "groups": [
        {"layers": [{"image-name": f"{name}.svg", "name": name, **TINTED.get(name, {})} for name in names],
         "shadow": {"kind": "neutral", "opacity": 0.4},
         "translucency": {"enabled": False, "value": 0.5}}
        for names in GROUPS
    ],
    "supported-platforms": {"squares": ["iOS"]},
}
for name, body in LAYERS.items():
    with open(os.path.join(ROOT, "Assets", f"{name}.svg"), "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{body}</svg>\n')
with open(os.path.join(ROOT, "icon.json"), "w") as f:
    json.dump(icon, f, indent=2)

def png(name, body, target, size=1024, units=1024):
    svg = os.path.join(tempfile.gettempdir(), f"kioku-{name}.svg")
    with open(svg, "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {units} {units}">{body}</svg>\n')
    subprocess.run(["sips", "-s", "format", "png", svg, "--out", target], check=True, stdout=subprocess.DEVNULL)
    os.remove(svg)

# The launch screen shows the same doll without the tile; the plain picture is for Android and the web.
doll = "".join(LAYERS[name] for name in ("body", "face", "eyes", "glint"))
back = '<defs><linearGradient id="b" x2="0" y2="1"><stop stop-color="#FFE9C7"/><stop offset="1" stop-color="#FFC27A"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#b)"/>'
png("splash-icon", doll, os.path.join(ROOT, "..", "images", "splash-icon.png"))
png("icon", back + doll, os.path.join(ROOT, "..", "images", "icon.png"))
for name, body in PARTS.items():
    png(name, body, os.path.join(ROOT, "..", "..", "src", "ui", "daruma", "layers", f"{name}.png"), 768)
for name, body in LIDS.items():
    png(name, body, os.path.join(ROOT, "..", "..", "src", "ui", "daruma", "layers", f"{name}.png"), 300, LID)
