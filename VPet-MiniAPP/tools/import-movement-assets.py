"""TRAE / GPT-6 / model ID unavailable: extract original MOVE frames, without a WPF runtime dependency."""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
source = args.source.resolve()
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip()
prefix = "VPet-Simulator.Windows/mod/0000_core/pet/vup/MOVE/"
paths = subprocess.check_output(["git", "ls-tree", "-rz", "--name-only", "HEAD", prefix], cwd=source).decode().split("\0")
groups = collections.defaultdict(list)
for path in paths:
    if not path.endswith(".png"):
        continue
    graph, *folders, name = path.removeprefix(prefix).split("/")
    tokens = re.split("[_/]", "/".join(folders).lower())
    mode = next((mode for token, mode in [("happy", "happy"), ("nomal", "normal"), ("poorcondition", "poor")] if token in tokens), None)
    phase = next((phase for token, phase in [("a", "start"), ("b", "loop"), ("c", "end")] if token in tokens), None)
    frame = re.search(r"(\d+)_(\d+)\.png$", name)
    if mode is None or phase is None or frame is None:
        raise ValueError(f"Unknown source frame structure: {path}")
    groups[(graph.replace(".", "-"), mode, phase, "/".join(folders))].append((int(frame[1]), int(frame[2]), path))

sequences, graphs, provenance = {}, {}, []
variant_counts = collections.Counter()
subprocess.run(["git", "sparse-checkout", "add", "/" + prefix], cwd=source, check=True)
for (graph, mode, phase, _folder), frames in sorted(groups.items()):
    frames.sort()
    key = (graph, mode, phase)
    variant = variant_counts[key]
    variant_counts[key] += 1
    sequence = f"move-{graph}-{mode}-{phase}-{variant}"
    sequences[sequence] = [duration for _, duration, _ in frames]
    graphs.setdefault(graph, {}).setdefault(mode, {}).setdefault(phase, []).append(sequence)
    for index, (_original_index, duration, path) in enumerate(frames):
        data = (source / path).read_bytes()
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError(f"Invalid original PNG: {path}")
        relative = f"assets/{sequence}-{index:03}-{duration}.png"
        (root / relative).write_bytes(data)
        provenance.append({"source": path, "file": relative, "sha256": hashlib.sha256(data).hexdigest()})

# The normal walk graph explicitly serves normal/poor in vup.lps; its only source art is Nomal.
for graph in ["walk-left", "walk-right"]:
    graphs[graph]["poor"] = graphs[graph]["normal"]
catalog = {"sequences": sequences, "graphs": graphs}
(root / "movement-catalog.js").write_text(
    "// Generated from original VPet MOVE assets. TRAE / GPT-6 / model ID unavailable.\n"
    "window.VPET_MOVEMENT_CATALOG = Object.freeze(" + json.dumps(catalog, indent=2) + ")\n"
)
(root / "movement-sources.json").write_text(json.dumps({
    "repository": "https://github.com/LorisYounger/VPet",
    "commit": commit, "frames": provenance
}, ensure_ascii=False, indent=2) + "\n")
print(f"Extracted {len(provenance)} original PNG frames, {len(sequences)} sequences, {len(graphs)} movement graphs at {commit}.")
