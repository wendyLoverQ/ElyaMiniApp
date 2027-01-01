"""Codex / GPT-6 / 模型 ID 无法确认. Build the Iowa Steinway B bank from the original stereo AIFF directory."""
import argparse
import hashlib
import json
import subprocess
from array import array
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
RATE = 44100
NOTES = 'C Db D Eb E F Gb G Ab A Bb B'.split()
PAGE = 'https://theremin.music.uiowa.edu/MISpiano.html'


def build(job):
    folder, layer, pitch = job
    dynamic, lowest = [('pp', 22), ('mf', 23), ('ff', 21)][layer-1]
    recorded = max(pitch, lowest)
    name = f'Piano.{dynamic}.{NOTES[recorded%12]}{recorded//12-1}.aiff'
    source = folder/name
    with source.open('rb') as f:
        header = f.read(8)
    if header[:4] != b'FORM' or int.from_bytes(header[4:], 'big') + 8 != source.stat().st_size:
        raise ValueError(f'Invalid AIFF length: {name}')
    ff = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror']
    pcm = subprocess.check_output(ff + ['-i', str(source), '-ar', str(RATE), '-ac', '2', '-f', 's16le', '-'])
    block = 88
    data = array('h', pcm[:RATE*4*7])
    peaks = [max(map(abs, data[i:i+2*block])) for i in range(0, len(data), 2*block)]
    peak = max(peaks)
    if peak < 100:
        raise ValueError(f'No onset: {name}')
    hit = next(i for i,v in enumerate(peaks) if v >= peak*.22)
    start = hit
    while start and hit-start < 35 and peaks[start-1] > peak*.025:
        start -= 1
    trim = max(0, start*block-132)
    audio = pcm[trim*4:]
    window = array('h', audio[:RATE*2])
    rms = (sum(x*x for x in window)/len(window))**.5
    gain = min(24000/peak, 2450/rms)
    duration = min(len(audio)/(4*RATE), max(4, 18-(pitch-21)*.16))
    fade = min(1.6, duration*.25)
    identifier = f'b{pitch}-{dynamic}'
    path = ROOT/'audio'/'steinway'/(identifier+'.flac')
    filters = f'highpass=f=18,atrim=duration={duration},afade=t=out:st={duration-fade}:d={fade}'
    subprocess.run(ff + ['-y', '-f', 's16le', '-ar', str(RATE), '-ac', '2', '-i', '-',
                         '-af', filters, '-sample_fmt', 's16', '-c:a', 'flac', str(path)], input=audio, check=True)
    return dict(id=identifier, file=path.relative_to(ROOT).as_posix(), kind='attack', pitch=pitch,
                layer=layer, tuneCents=(pitch-recorded)*100, sourceTrimFrames=trim, sourceFile=name,
                level=round(gain, 6), releaseSeconds=4 if pitch>=90 else 1, durationSeconds=round(duration,6),
                sampleRate=RATE, channels=2, bytes=path.stat().st_size, sha256=hashlib.sha256(path.read_bytes()).hexdigest())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True)
    folder = parser.parse_args().source
    manifest = ROOT/'audio'/'samples.json'
    effects = [s for s in json.loads(manifest.read_text(encoding='utf8'))['samples'] if s['kind'] != 'attack']
    if len(effects) != 161:
        raise ValueError('Expected 161 packaged mechanical and resonance samples')
    (ROOT/'audio'/'steinway').mkdir(exist_ok=True)
    with ThreadPoolExecutor(4) as pool:
        attacks = list(pool.map(build, [(folder,l,p) for l in range(1,4) for p in range(21,109,3)]))
    zones = [dict(layer=1,low=1,high=47),dict(layer=2,low=48,high=87),dict(layer=3,low=88,high=127)]
    bank = dict(version=3, name='Steinway & Sons Model B', source=dict(attacks=PAGE,effects='salamander/source.json'),
                velocityLayers=zones, samples=attacks+effects)
    manifest.write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


if __name__ == '__main__':
    main()
