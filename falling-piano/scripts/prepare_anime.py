"""Rebuild the selected InuYasha / Naruto piano editions from archived sources.

Requires mido. No network access, synthesis, transposition or invented hands.
Original MIDI bytes and complete companion PDFs remain in sources/anime/.
"""
import argparse
import hashlib
import json
from prepare_ghibli import ROOT, import_song, source_filename


CATALOG = {
    'inuyasha_affection': dict(
        title='穿越时空的思念 · 犬夜叉', english='Affections Touching Across Time I · InuYasha',
        composer='Kaoru Wada · 和田薰', arranger='Edwin Ross Quantrall', source_id=1097,
        series='inuyasha', hands=None,
        limitations=['The PDF prints quarter note = 72; the companion MIDI settles at 70 BPM. Its supplied tempo is preserved.']),
    'inuyasha_every_heart': dict(
        title='Every Heart · 犬夜叉', english='Every Heart · InuYasha',
        composer='BOUNCEBACK', arranger='W. C. Schleicher', source_id=1226,
        series='inuyasha', hands=None),
    'inuyasha_dearest': dict(
        title='Dearest · 犬夜叉', english='Dearest · InuYasha',
        composer='CREA / D・A・I', arranger='R. · acoustic piano transcription', source_id=722,
        series='inuyasha', hands=None),
    'inuyasha_to_loves_end': dict(
        title='二人的心情 · 犬夜叉', english='To Love’s End · InuYasha',
        composer='Kaoru Wada · 和田薰', arranger='KitsuneSqueak (page) / Emily (PDF)', source_id=997,
        series='inuyasha', hands=None),
    'naruto_sadness': dict(
        title='哀与悲 · 火影忍者', english='Sadness and Sorrow · Naruto',
        composer='Toshio Masuda · 增田俊郎', arranger='Michael Hoang', source_id=1438,
        series='naruto', hands=None),
    'naruto_wind': dict(
        title='Wind · 火影忍者', english='Wind · Naruto',
        composer='Akeboshi · 明星', arranger='Prinsen Kaos', source_id=1669,
        series='naruto', hands=None,
        limitations=['The PDF mistakenly credits the Naruto soundtrack composer; Wind is by Akeboshi. The printed credit is retained in the original PDF.']),
    'naruto_rising_spirit': dict(
        title='振奋的斗志 · 火影忍者', english='The Rising Fighting Spirit · Naruto',
        composer='Toshio Masuda · 增田俊郎', arranger='Pheonix786', source_id=1678,
        series='naruto', hands=None),
    'naruto_senya': dict(
        title='千夜 · 火影忍者疾风传', english='Senya · Naruto Shippuden',
        composer='Yasuharu Takanashi · 高梨康治', arranger='creeperkabuto', source_id=3455,
        series='naruto', hands={0: 1, 1: 0},
        hand_description='MIDI track 0 matches the upper piano staff and track 1 the lower staff in the companion PDF'),
}


def prepare(identifier):
    config = dict(CATALOG[identifier])
    config.update(collection='other', source_directory='anime', source_format='published-midi',
                  arrangement_kind='published-piano',
                  page=f'https://ichigos.com/sheets/{"i" if config["series"] == "inuyasha" else "n"}#s{config["source_id"]}')
    source = ROOT / 'sources' / 'anime' / source_filename(identifier, config)
    pdf = source.with_suffix('.pdf')
    config['reference_pdf'] = str(pdf.relative_to(ROOT))
    provenance = json.loads((ROOT / 'sources/anime/selection.json').read_text())
    item = next(item for item in provenance['selected'] if item['id'] == identifier)
    for path, kind in [(source, 'mid'), (pdf, 'pdf')]:
        assert hashlib.sha256(path.read_bytes()).hexdigest() == item['files'][kind]['sha256'], path
    import_song(identifier, source, config=config)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only', nargs='+', choices=CATALOG)
    args = parser.parse_args()
    for identifier in args.only or CATALOG:
        prepare(identifier)
