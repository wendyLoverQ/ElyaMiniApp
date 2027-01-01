"""Build the full 16-layer Salamander bank from a pinned, extracted source.

Source files are data only. Run this script outside the downloaded directory.
Requires ffmpeg/ffprobe. No loudness normalization is applied between layers.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse
import hashlib
import json
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
REVISION = '3382bf9496bba2486f5ab0de55a264d1dfc38404'
REPOSITORY = 'https://github.com/sfzinstruments/SalamanderGrandPiano'
SEMITONES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def pitch(name):
    match = re.fullmatch(r'([A-G])(#?)(\d)', name)
    if not match:
        raise ValueError(f'Invalid sample pitch: {name}')
    return (int(match[3]) + 1) * 12 + SEMITONES[match[1]] + bool(match[2])


def build(source, workers):
    output = ROOT / 'audio' / 'salamander'
    output.mkdir(parents=True, exist_ok=True)
    notes = (source / 'Data' / 'notes.txt').read_text()
    zones = [dict(layer=int(layer), low=int(low), high=int(high)) for layer, low, high in
             re.findall(r'vel_(\d+)\.txt"\s+lovel=(\d+)\s+hivel=(\d+)', notes)]
    assert len(zones) == 16 and zones[0]['low'] == 1 and zones[-1]['high'] == 127
    assert all(a['high'] + 1 == b['low'] for a, b in zip(zones, zones[1:]))
    tuning = {int(index): int(value) for index, value in
              re.findall(r'\$TUNE(\d+)\s+(-?\d+)', (source / 'Data' / 'tune_ret.txt').read_text())}
    offsets = {}
    for layer in range(1, 17):
        offsets[layer] = {int(index): int(value) for index, value in
                          re.findall(r'\$OFF(\d+)\s+(\d+)', (source / 'Data' / f'vel_{layer:02}.txt').read_text())}
        assert len(offsets[layer]) == 30

    def convert(path):
        stem = path.stem
        identifier = stem.replace('#', 's')
        record = dict(id=identifier, file=f'audio/salamander/{identifier}.mp3')
        trim = 0
        attack = re.fullmatch(r'([A-G]#?\d)v(\d+)', stem)
        resonance = re.fullmatch(r'harm(L|S|V3)([A-G]#?\d)', stem)
        hammer = re.fullmatch(r'rel(\d+)', stem)
        pedal = re.fullmatch(r'pedal([DU])([12])', stem)
        if attack:
            root, layer = pitch(attack[1]), int(attack[2])
            assert root in range(21, 109, 3) and 1 <= layer <= 16
            index = (root - 21) // 3 + 1
            trim = offsets[layer][index]
            record.update(kind='attack', pitch=root, layer=layer, tuneCents=tuning[index],
                          sourceTrimFrames=trim, releaseSeconds=1 if root < 90 else 3 if root < 96 else 4)
        elif resonance:
            root = pitch(resonance[2])
            assert root in range(21, 89, 3)
            kind = {'L': 'resonance-loud', 'S': 'resonance-soft', 'V3': 'resonance-extra'}[resonance[1]]
            decay = (6 if root <= 27 else 7 if root <= 36 else 8 if root <= 48 else 9) if resonance[1] == 'L' else 7 if resonance[1] == 'S' else 2
            tracking = (.94 if root <= 36 else .90) if resonance[1] == 'L' else (.95 if root <= 42 else .90) if resonance[1] == 'S' else .96
            record.update(kind=kind, pitch=root, gainDb=-4 if resonance[1] == 'L' else 0,
                          rtDecay=decay, velocityTrack=tracking)
        elif hammer:
            root = int(hammer[1]) + 20
            assert 21 <= root <= 108
            record.update(kind='hammer', pitch=root, gainDb=-37, rtDecay=2, velocityTrack=.82)
        elif pedal:
            record.update(kind='pedal-down' if pedal[1] == 'D' else 'pedal-up',
                          variant=int(pedal[2]), gainDb=-20 if pedal[1] == 'D' else -19)
        else:
            raise ValueError(f'Unexpected source sample: {path.name}')
        destination = ROOT / record['file']
        filters = [f'atrim=start_sample={trim}', 'asetpts=PTS-STARTPTS', 'afade=t=in:d=0.001'] if trim else []
        command = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(path),
                   '-map_metadata', '-1', '-vn']
        if filters:
            command.extend(['-af', ','.join(filters)])
        command.extend(['-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-q:a', '2', str(destination)])
        subprocess.run(command, check=True)
        meta = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries',
                          'format=duration:stream=sample_rate,channels', '-of', 'json', str(destination)]))
        record.update(durationSeconds=float(meta['format']['duration']), sampleRate=44100, channels=2)
        raw = destination.read_bytes()
        record.update(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest())
        provenance = dict(id=identifier, sourceFile=f'Samples/{path.name}',
                          sourceSha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                          outputFile=record['file'], outputSha256=record['sha256'],
                          trimmedSourceFrames=trim)
        return record, provenance

    files = sorted((source / 'Samples').glob('*.flac'))
    assert len(files) == 641
    records, provenance = [], []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for index, (record, origin) in enumerate(pool.map(convert, files), 1):
            records.append(record); provenance.append(origin)
            if index % 80 == 0 or index == len(files):
                print(f'Converted {index}/{len(files)} samples', flush=True)
    counts = {kind: sum(item['kind'] == kind for item in records) for kind in sorted({item['kind'] for item in records})}
    assert counts == {'attack': 480, 'hammer': 88, 'pedal-down': 2, 'pedal-up': 2,
                      'resonance-extra': 23, 'resonance-loud': 23, 'resonance-soft': 23}
    for layer in range(1, 17):
        assert sorted(item['pitch'] for item in records if item['kind'] == 'attack' and item['layer'] == layer) == list(range(21, 109, 3))
    manifest = dict(version=2, name='Salamander Grand Piano V3 · Yamaha C5',
                    source=dict(repository=REPOSITORY, revision=REVISION, author='Alexander Holm',
                                mapping='kinwie', tuning='Markus Fiedler retuned mapping', license='CC BY 3.0'),
                    velocityLayers=zones, samples=records)
    (ROOT / 'audio' / 'samples.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    shutil.copyfile(source / 'LICENSE', output / 'LICENSE')
    shutil.copyfile(source / 'README.md', output / 'UPSTREAM-README.md')
    reference = output / 'mapping'
    reference.mkdir(exist_ok=True)
    for path in (source / 'Data').glob('*.txt'):
        shutil.copyfile(path, reference / path.name)
    shutil.copyfile(source / 'Salamander Grand Piano V3.sfz', reference / 'Salamander Grand Piano V3.sfz')
    (output / 'source.json').write_text(json.dumps(dict(repository=REPOSITORY, revision=REVISION,
        author='Alexander Holm', mapping='kinwie', license='CC BY 3.0', counts=counts,
        conversion='Stereo 44.1 kHz MP3 VBR q2; source attack offsets trimmed; 1 ms de-click; no per-layer normalization.',
        files=provenance), ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(dict(sampleCount=len(records), velocityLayers=16, bytes=sum(item['bytes'] for item in records), counts=counts)), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--workers', type=int, default=6)
    args = parser.parse_args()
    build(args.source, args.workers)
