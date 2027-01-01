"""Rebuild verified, single-group EOP piano replacements from archived sources.

TRAE / GPT-6 / model ID unavailable. Preserve recorded milliseconds, velocities,
and authored hands. Printed sheets establish pitch; they are not official-edition proof.
"""
from pathlib import Path
import hashlib
import json

from prepare_eop import decode_source
from prepare_midi import write_midi

ROOT = Path(__file__).resolve().parents[1]
PROFILES = {
    'totoro_theme': dict(number=5916, pages=4, key='C', transpose=0, notes=1161,
        sha256='89f3fb3614e7acfd59558a41db198e30f672bfdcaddbc4edc6f0f18a052b0fbc',
        title='龙猫 · 主题曲', english='Tonari no Totoro · Main Theme',
        composer='Joe Hisaishi · 久石让', arranger='Everyone Piano · uncredited piano arrangement',
        slug='Tonari-no-Totoro-My-Neighbor-Totoro',
        evidence='Four-page piano score in C; opening left C4, right G5. EOP mapping pitches agree directly.'),
    'sayonara_natsu': dict(number=8617, pages=7, key='G', transpose=7, notes=1587,
        sha256='e2fff33bca38e2ccb062ebf4b9e7e10dc9c3057945262ca94ebc4f5694647c73',
        title='告别夏天 · 虞美人盛开的山坡', english='Sayonara no Natsu · From Up on Poppy Hill',
        composer='Koichi Sakata · 坂田晃一', arranger='bird · Everyone Piano',
        slug='Sayonara-no-Natsu-Kokuriko-zaka-kara-Main-Theme',
        evidence='Seven-page score in G; opening right B4 and left E3, final E-major chord. Normalized C mapping requires +7 semitones. Preserve the two opening quarter rests.'),
}


def source_filename(identifier):
    return f'{identifier}-eop-{PROFILES[identifier]["number"]}.eop'


def prepare(identifier, source=None):
    config = PROFILES[identifier]
    source = Path(source or ROOT / 'sources/ghibli' / source_filename(identifier))
    raw = source.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == config['sha256'], 'Unexpected source edition'
    bpm, meter, events, original, silent = decode_source(raw, config['transpose'])
    assert len(original) == config['notes']
    lead_in = 2000
    assert original[0]['startMs'] >= lead_in
    notes = [[round((n['startMs']-lead_in)*bpm/60000, 9),
              round((n['endMs']-n['startMs'])*bpm/60000, 9),
              n['pitch'], n['velocity'], n['hand']] for n in original]
    page = f'https://www.everyonepiano.com/Music-{config["number"]}.html'
    song = dict(id=identifier, title=config['title'], english=config['english'],
        composer=config['composer'], arranger=config['arranger'], source=page,
        scoreRevision=f'{identifier}-published-eop-{config["number"]}-1',
        sourceFormat='eop-performance', collection='ghibli', arrangementKind='published-piano',
        bpm=bpm, meter=meter, key=config['key'], tempoMap=[[0,bpm]],
        meterMap=[[0,*meter]], keyMap=[[0,config['key']]], scoreOffsetBeats=0,
        notationReleaseBeats=0, sourceTransposeSemitones=config['transpose'],
        sourceLeadInBeats=lead_in*bpm/60000,
        timingMethod='Original EOP milliseconds, velocities and hands; only the empty two-second recorder lead-in removed',
        durationBeats=max(n[0]+n[1] for n in notes), notes=notes)
    (ROOT / f'scores/{identifier}.json').write_text(json.dumps(song,ensure_ascii=False,separators=(',',':'))+'\n')
    midi = write_midi(song, ROOT / f'scores/{identifier}.mid', ticks_per_beat=30000)
    duration = (max(n['endMs'] for n in original)-lead_in)/1000
    assert abs(midi.length-duration) < .00003
    references=[]
    for number in range(1,config['pages']+1):
        name=f'{config["number"]:07d}-w-b-{number}.png'
        path=ROOT / 'sources/ghibli/published-piano' / name
        references.append(dict(file=str(path.relative_to(ROOT)),
            source=f'https://www.everyonepiano.com/pianomusic/{(config["number"]+999)//1000:03d}/{config["number"]:07d}/{name}',
            page=f'https://www.everyonepiano.com/Stave-{config["number"]}-{number}.html',
            sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    archive=ROOT / 'sources/ghibli' / source_filename(identifier)
    assert archive.read_bytes() == raw
    audit=dict(sourcePage=page, sourceFile=str(archive.relative_to(ROOT)), sourceSha256=config['sha256'],
        sourceDownload=f'https://www.everyonepiano.com/Music/down/{config["number"]}/{config["number"]:07d}/{config["slug"]}',
        sourceFormat='eop-performance', eopVersion=201, arranger=config['arranger'],
        bpm=bpm, meter=meter, sourceEventCount=len(events), audibleNoteCount=len(notes),
        sourceLeadInMs=lead_in, durationSeconds=duration, transposeSemitones=config['transpose'],
        pitchEvidence=config['evidence'], hands={'left':sum(n['hand']==0 for n in original),
                                               'right':sum(n['hand']==1 for n in original)},
        referenceSheets=references, events=events, notes=original, silentKeyPresses=silent,
        limitations=['Published piano arrangement; official/composer edition not established.',
            'Original EOP timing retained; printed tempo changes are not fabricated as a second timing layer.',
            'Printed pedal markings are not EOP pedal events; no sustain added.',
            'Runtime notation is approximate; complete printed pages are archived.',
            'No desktop audition performed. Public downloads used for the requested private local app.'])
    (ROOT / f'sources/ghibli/{identifier}-import.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
    print(f'{identifier}: {len(notes)} notes, {duration:.6f}s, hands={audit["hands"]}, opening={[n[2] for n in notes[:8]]}')


if __name__ == '__main__':
    for identifier in PROFILES:
        prepare(identifier)
