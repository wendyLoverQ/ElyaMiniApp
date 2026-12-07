"""TRAE / GPT-6 / model ID unavailable: extract visual props and action names, without growth rules."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
source = parser.parse_args().source.resolve()
root = Path(__file__).resolve().parents[1]
prefix = "VPet-Simulator.Windows/mod/0000_core/"
paths = subprocess.check_output(["git", "ls-tree", "-rz", "--name-only", "HEAD", prefix], cwd=source).decode().split("\0")
subprocess.run(["git", "sparse-checkout", "add", "/" + prefix + "food/", "/" + prefix + "image/food/", "/" + prefix + "text/", "/" + prefix + "pet/vup.lps"], cwd=source, check=True)

def rows(path, header):
    for line in (source / path).read_text(encoding="utf-8-sig").splitlines():
        if not line.startswith(header + ":|"):
            continue
        result = {}
        for part in line.split(":|")[1:]:
            if "#" not in part:
                continue
            key, value = part.split("#", 1)
            value = value.rstrip(":|")
            try:
                value = float(value)
            except ValueError:
                pass
            result[key.lower()] = value
        yield result

items, records = [], []
for path in sorted(path for path in paths if path.startswith(prefix + "food/") and path.endswith(".lps")):
    for item in rows(path, "food"):
        icon_source = prefix + "image/food/" + item.get("image", item["name"]) + ".png"
        if icon_source not in paths:
            raise ValueError(f"Missing original item image: {icon_source}")
        data = (source / icon_source).read_bytes()
        filename = f"assets/item-{len(items):03}.png"
        (root / filename).write_bytes(data)
        items.append({"name": item["name"], "type": item.get("type", "Food"),
                      "graph": item.get("graph", "eat"), "icon": filename, "id": f"item-{len(items):03}"})
        records.append({"source": icon_source, "file": filename, "sha256": hashlib.sha256(data).hexdigest()})
activities = [{"id": f"activity-{i:02}", "name": activity["name"], "graph": activity["graph"], "type": activity["type"]}
              for i, activity in enumerate(rows(prefix + "pet/vup.lps", "work"))]
catalog = {"props": items, "activities": activities}
(root / "appearance-catalog.js").write_text(
    "// Generated original visual data. TRAE / GPT-6 / model ID unavailable.\nwindow.VPET_APPEARANCE_CATALOG = Object.freeze(" +
    json.dumps(catalog, ensure_ascii=False, indent=2) + ")\n"
)
(root / "appearance-sources.json").write_text(json.dumps({
    "repository": "https://github.com/LorisYounger/VPet",
    "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip(),
    "frames": records, "dataSources": [path for path in paths if path.startswith(prefix + "food/") and path.endswith(".lps")] +
        [prefix + "pet/vup.lps"],
}, ensure_ascii=False, indent=2) + "\n")
print(f"Extracted {len(items)} visual props and {len(activities)} action names; no economy or growth data.")
