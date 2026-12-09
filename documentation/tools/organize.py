#!/usr/bin/env python3
"""Copies the captured screenshots into documentation/screenshots (256-colour PNG to keep the repo small),
merges the capture inventories into documentation/data, and writes the callout spec for annotate.py.

Usage: python3 organize.py <capture dir> <documentation dir> [<pr46 preview dir>]
"""
import json
import shutil
import sys
from pathlib import Path

from PIL import Image

src, doc = Path(sys.argv[1]), Path(sys.argv[2])
pr46 = Path(sys.argv[3]) if len(sys.argv) > 3 else None
shots, data = doc / "screenshots", doc / "data"
data.mkdir(parents=True, exist_ok=True)


def put(a: Path, b: Path):
    b.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(a).convert("RGB")
    im.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(b, optimize=True)


def merge(*dirs):
    out = {}
    for d in dirs:
        p = src / d / "inventory.json"
        if p.exists():
            for k, v in json.load(open(p, encoding="utf-8")).items():
                if k in out and ("skipped" in v or "error" in v):
                    continue
                out[k] = v
    return out


sets = {
    "web-ar": merge("web-ar-light", "extra-ar", "extra2-ar"),
    "web-en": merge("web-en-light", "extra-en", "extra2-en"),
    "web-dark": merge("web-ar-dark"),
    "special-ar": merge("special-ar"),
    "special-en": merge("special-en"),
}
dirs = {"web-ar": ["web-ar-light", "extra-ar", "extra2-ar"], "web-en": ["web-en-light", "extra-en", "extra2-en"], "web-dark": ["web-ar-dark"],
        "special-ar": ["special-ar"], "special-en": ["special-en"]}
spec = []
for name, inv in sets.items():
    inv.pop("W-040-f1", None)  # same view as the W-040-t1 tab
    for k, v in inv.items():
        if not v.get("file"):
            continue
        for d in dirs[name]:
            f = src / d / v["file"]
            if f.exists():
                break
        put(f, shots / name / v["file"])
        W, H = Image.open(f).size
        v["markers"] = [m for m in v.get("markers", []) if m["y"] + min(m["h"], 24) < H - 4 and m["x"] < W - 8 and m["w"] > 0 and m["h"] > 0]
        if v.get("markers"):
            spec.append({"src": str(shots / name / v["file"]), "dst": str(shots / "annotated" / name / v["file"]), "scale": 1, "markers": v["markers"]})
    json.dump(inv, open(data / f"inventory-{name}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# flows recorded by the end-to-end browser tests (each step of a task) and their pass/fail logs
results = {}
for kind in ("web-flows", "driver-flows"):
    for d in sorted((src / kind).iterdir()):
        files = sorted(d.glob("*.png"))
        for f in files:
            put(f, shots / "flows" / kind.split("-")[0] / d.name / f.name)
        log = (d / "log.txt").read_text(encoding="utf-8") if (d / "log.txt").exists() else ""
        steps = [l.strip() for l in log.splitlines() if l.startswith("✓")]
        fails = [l.strip()[:300] for l in log.splitlines() if l.startswith("✗") or l.startswith("FAIL")]
        results[f"{kind.split('-')[0]}/{d.name}"] = {"steps": steps, "failures": fails, "shots": [f.name for f in files]}
json.dump(results, open(data / "e2e-results.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

for f in sorted((src / "driver-app").glob("*.png")):
    put(f, shots / "driver" / f.name)
if pr46 and pr46.exists():
    for f in sorted(pr46.glob("*.png")):
        put(f, shots / "driver-pr46-preview" / f.name)

spec = [{**it, "src": str(Path(it["src"]).relative_to(doc)), "dst": str(Path(it["dst"]).relative_to(doc))} for it in spec]
json.dump(spec, open(data / "annotate-spec.json", "w", encoding="utf-8"), ensure_ascii=False)
print("sets", {k: len(v) for k, v in sets.items()}, "flows", len(results), "callout images", len(spec))
