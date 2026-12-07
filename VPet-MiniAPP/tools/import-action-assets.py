"""TRAE / GPT-6 / model ID unavailable: extract audited original graph metadata and PNGs."""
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
prefix = "VPet-Simulator.Windows/mod/0000_core/pet/vup/"
folders = [
    "Default", "Touch_Head", "Touch_Body", "Raise", "Sleep", "Say", "IDEL",
    "StartUP", "Shutdown", "State", "Switch", "WORK/Calligraphy",
    "SideHide_Left_Main", "SideHide_Left_Rise", "SideHide_Right_Main", "SideHide_Right_Rise",
]
types = [
    "Raised_Dynamic", "Raised_Static", "Default", "Touch_Head", "Touch_Body",
    "Idel", "Sleep", "Say", "StateONE", "StateTWO", "StartUP", "Shutdown", "Work",
    "Switch_Up", "Switch_Down", "Switch_Thirsty", "Switch_Hunger",
    "SideHide_Left_Main", "SideHide_Left_Rise", "SideHide_Right_Main", "SideHide_Right_Rise",
]
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip()
paths = subprocess.check_output(["git", "ls-tree", "-rz", "--name-only", "HEAD", prefix], cwd=source).decode().split("\0")
groups = collections.defaultdict(list)
for path in paths:
    if not path.endswith(".png") or not any(path.startswith(prefix + folder + "/") for folder in folders):
        continue
    folder, name = path.removeprefix(prefix).rsplit("/", 1)
    tokens = [token for token in re.split("[_/]", folder.lower()) if token]
    mode = "normal"
    for token, value in [("happy", "happy"), ("nomal", "normal"), ("poorcondition", "poor"), ("ill", "ill")]:
        if token in tokens:
            mode = value
            tokens.remove(token)
            break
    graph_type = None
    for candidate in types:
        parts = candidate.lower().split("_")
        if parts[0] in tokens:
            start = tokens.index(parts[0])
            if tokens[start:start + len(parts)] == parts:
                graph_type = candidate
                del tokens[start:start + len(parts)]
                break
    if graph_type is None:
        raise ValueError(f"Unknown graph type: {folder}")
    phase = "single"
    for token, value in [("a", "start"), ("b", "loop"), ("c", "end"), ("single", "single")]:
        if token in tokens:
            phase = value
            tokens.remove(token)
            break
    while tokens and (re.fullmatch(r"\d+(?:\.\d+)?", tokens[-1]) or tokens[-1].startswith("~")):
        tokens.pop()
    graph_name = tokens[-1] if tokens else graph_type.lower()
    frame = re.search(r"(\d+)_(\d+)\.png$", name)
    bare_frame = re.fullmatch(r"(\d+)\.png", name)
    if frame is None and bare_frame is None:
        raise ValueError(f"Unknown frame name: {path}")
    index, duration = (int(frame[1]), int(frame[2])) if frame else (int(bare_frame[1]), int(bare_frame[1]))
    groups[(graph_type, graph_name, mode, phase, folder)].append((index, duration, path))

subprocess.run(["git", "sparse-checkout", "add", *["/" + prefix + folder + "/" for folder in folders]], cwd=source, check=True)
sequences, graphs, records = {}, {}, []
counts = collections.Counter()
for (graph_type, graph_name, mode, phase, folder), frames in sorted(groups.items()):
    frames.sort()
    key = (graph_type, graph_name, mode, phase)
    variant = counts[key]
    counts[key] += 1
    sequence = f"art-{graph_type.lower().replace('_', '-')}-{graph_name.replace('.', '-')}-{mode}-{phase}-{variant}"
    sequences[sequence] = [duration for _, duration, _ in frames]
    graphs.setdefault(graph_type, {}).setdefault(graph_name, {}).setdefault(mode, {}).setdefault(phase, []).append(sequence)
    for index, (_, duration, path) in enumerate(frames):
        data = (source / path).read_bytes()
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError(f"Invalid original PNG: {path}")
        relative = f"assets/{sequence}-{index:03}-{duration}.png"
        (root / relative).write_bytes(data)
        records.append({"source": path, "file": relative, "sha256": hashlib.sha256(data).hexdigest()})

(root / "action-catalog.js").write_text(
    "// Generated from original VPet graph folders. TRAE / GPT-6 / model ID unavailable.\n"
    "window.VPET_ACTION_CATALOG = Object.freeze(" + json.dumps({"sequences": sequences, "graphs": graphs}, indent=2) + ")\n"
)
(root / "action-sources.json").write_text(json.dumps({
    "repository": "https://github.com/LorisYounger/VPet", "commit": commit, "frames": records
}, ensure_ascii=False, indent=2) + "\n")
for asset in (root / "assets").glob("*.png"):
    if not asset.name.startswith(("art-", "move-")):
        asset.unlink()
print(f"Extracted {len(records)} source-identical PNGs, {len(sequences)} sequences, {len(graphs)} graph types.")
