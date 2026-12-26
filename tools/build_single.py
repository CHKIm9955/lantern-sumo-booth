"""Pack the game into one HTML file that runs from a USB stick with no network: python3 tools/build_single.py [output]"""
import base64, json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / "dist" / "lantern-sumo-booth.html"
done, order = set(), []


def visit(name):
    """Dependencies first, each module once."""
    if name in done:
        return
    done.add(name)
    code = (root / "src" / name).read_text(encoding="utf-8")
    for dep in re.findall(r'^import .*? from "\./(.+?)";', code, re.M):
        visit(dep)
    order.append((name, code))


def wrap(name, code):
    ident = lambda n: "m_" + n.replace(".js", "")
    code = re.sub(r'^import (\{.*?\}) from "\./(.+?)";', lambda m: f"const {m[1]} = {ident(m[2])};", code, flags=re.M)
    names = re.findall(r"^export (?:const|function) (\w+)", code, re.M)
    code = re.sub(r"^export ", "", code, flags=re.M)
    return f"const {ident(name)} = (() => {{\n{code}\nreturn {{ {', '.join(names)} }};\n}})();"


visit("main.js")
script = "\n".join(wrap(n, c) for n, c in order)
assets = {str(p.relative_to(root)).replace("\\", "/"): "data:audio/mpeg;base64," + base64.b64encode(p.read_bytes()).decode() for p in sorted((root / "audio").rglob("*.mp3"))}
html = (root / "index.html").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + (root / "style.css").read_text(encoding="utf-8") + "</style>")
html = html.replace('<script type="module" src="src/main.js"></script>', f"<script>window.ASSETS = {json.dumps(assets)};</script>\n<script>\n\"use strict\";\n{script}\n</script>")
assert "src/main.js" not in html and "style.css" not in html
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html, encoding="utf-8")
print(out, f"{out.stat().st_size / 1e6:.1f} MB, {len(order)} modules, {len(assets)} sounds")
