"""Import sourced piano MIDIs for private local playback.

Run with a Python environment containing mido. Input paths are data only;
this script never loads Python code from the downloaded directories.
"""
from pathlib import Path
from collections import defaultdict, deque
from bisect import bisect_right
import argparse
import hashlib
import json
import mido
from prepare_published_piano import PROFILES as PUBLISHED_PIANO, prepare as prepare_published, source_filename as published_filename

ROOT = Path(__file__).resolve().parents[1]
CATALOG = {
    'castle': dict(title='天空之城 · 主旋律', english='Innocent · Castle in the Sky',
                  composer='Joe Hisaishi · 久石让', arranger='musescore_guyze',
                  page='https://ichigos.com/sheets/l', source_id=3621,
                  hands={0: 1, 1: 0}),
    'always': dict(title='永远同在 · 千与千寻', english='Always With Me · Spirited Away',
                  composer='Youmi Kimura · 木村弓', arranger='W. C. Schleicher',
                  page='https://ichigos.com/sheets/s', source_id=1072,
                  hands=None),
    'howl': dict(title='人生的旋转木马 · 哈尔的移动城堡', english='Merry-Go-Round of Life · Howls Moving Castle',
                composer='Joe Hisaishi · 久石让', arranger='musescore_guyze',
                page='https://ichigos.com/sheets/h', source_id=3624,
                hands={0: 1, 1: 0}),
    'windpath': dict(title='风之甬道 · 龙猫', english='Path of the Wind · Totoro',
                     composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                     page='https://ichigos.com/sheets/94', source_id=873, hands=None),
    'stroll': dict(title='散步 · 龙猫', english='Stroll · Totoro',
                   composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                   page='https://ichigos.com/sheets/94', source_id=874, hands=None),
    'seaside': dict(title='看得见海的街道 · 魔女宅急便', english='A Town with an Ocean View · Kiki',
                    composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                    page='https://ichigos.com/sheets/k', source_id=733, hands=None),
    'ashitaka': dict(title='阿席达卡与珊 · 幽灵公主', english='Ashitaka and San · Princess Mononoke',
                     composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                     page='https://ichigos.com/sheets/p', source_id=803, hands=None),
    'windlegend': dict(title='风之传说 · 风之谷', english='Legend of the Wind · Nausicaa',
                       composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                       page='https://ichigos.com/sheets/n', source_id=776, hands=None),
    'name_of_life': dict(title='生命之名 · 千与千寻', english='The Name of Life · Spirited Away',
                         composer='Joe Hisaishi · 久石让', arranger='JJ (page); Rei (MIDI credit)',
                         page='https://ichigos.com/sheets/s', source_id=858, hands=None),
    'sixth_station': dict(title='第六站 · 千与千寻', english='The Sixth Station · Spirited Away',
                          composer='Joe Hisaishi · 久石让', arranger='fugu-chan',
                          page='https://ichigos.com/sheets/s', source_id=1650, hands=None),
    'bygone': dict(title='那些逝去的日子 · 红猪', english='The Bygone Days · Porco Rosso',
                   composer='Joe Hisaishi · 久石让', arranger='LZawada',
                   page='https://ichigos.com/sheets/p', source_id=4861, hands={0: 1, 1: 0}),
    'totoro_theme': dict(title='龙猫 · 主题曲', english='Tonari no Totoro · Main Theme',
                         composer='Joe Hisaishi · 久石让', arranger='Sebastian Liao',
                         page='https://ichigos.com/sheets/94', source_id=3319, hands=None,
                         arrangement_kind='ensemble-reduction'),
    'mononoke_theme': dict(title='幽灵公主 · 主题曲', english='Mononoke Hime · Main Theme',
                           composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                           page='https://ichigos.com/sheets/p', source_id=809, hands=None,
                           arrangement_kind='ensemble-reduction'),
    'country_roads': dict(title='Country Roads · 侧耳倾听', english='Country Roads · Whisper of the Heart',
                          composer='John Denver / Bill Danoff / Taffy Nivert', arranger='Ichigo’s · uncredited transcription',
                          page='https://ichigos.com/sheets/w', source_id=769, hands=None),
    'bird_man': dict(title='鸟之人 · 风之谷', english='The Bird Man · Nausicaa',
                     composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                     page='https://ichigos.com/sheets/n', source_id=780, hands=None),
    'nausicaa_requiem': dict(title='娜乌西卡安魂曲 · 风之谷', english='Nausicaa Requiem',
                            composer='Joe Hisaishi · 久石让', arranger='Bill Medina',
                            page='https://ichigos.com/sheets/n', source_id=1294, hands=None),
    'chihiro_waltz': dict(title='千寻的华尔兹 · 千与千寻', english='Waltz of Chihiro · Spirited Away',
                          composer='Joe Hisaishi · 久石让', arranger='Curry Wu',
                          page='https://ichigos.com/sheets/s', source_id=982, hands=None,
                          arrangement_kind='short-edition'),
    'clear_day': dict(title='晴朗的一天 · 魔女宅急便', english='A Sunny Day · Kiki',
                      composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                      page='https://ichigos.com/sheets/k', source_id=729, hands=None),
    'dragon_boy': dict(title='白龙少年 · 千与千寻', english='The Dragon Boy · Spirited Away',
                       composer='Joe Hisaishi · 久石让', arranger='Ichigo’s · uncredited transcription',
                       page='https://ichigos.com/sheets/s', source_id=860, hands=None),
    'the_rose': dict(title='爱是花，你是种子 · 岁月的童话', english='The Rose · Only Yesterday',
                     composer='Amanda McBroom', arranger='Ichigo’s · uncredited transcription',
                     page='https://ichigos.com/sheets/61#s791', source_id=791, hands=None),
    'itsudemo': dict(title='总会有人 · 百变狸猫', english='Itsudemo Dareka Ga · Pom Poko',
                    composer='紅龍 · Koryu', arranger='Ichigo’s · uncredited transcription',
                    page='https://ichigos.com/sheets/68#s797', source_id=797, hands=None,
                    arrangement_kind='short-edition'),
    'become_the_wind': dict(title='幻化成风 · 猫的报恩', english='Become the Wind (Kaze ni Naru) · The Cat Returns',
                           composer='Ayano Tsuji · 辻亚矢乃', arranger='Curry Wu',
                           page='https://ichigos.com/sheets/140#s983', source_id=983, hands=None,
                           arrangement_kind='ensemble-reduction', short_edition=True,
                           hand_description='source soprano/mandolin ensemble replayed on piano and split into pitch registers; not authored piano hands'),
    'sayonara_natsu': dict(title='告别夏天 · 虞美人盛开的山坡', english='Sayonara no Natsu · From Up on Poppy Hill',
                          composer='Koichi Sakata · 坂田晃一', arranger='Uncredited melody transcription',
                          page='https://bitmidi.com/from-up-on-poppy-hill-sayonara-no-natsu-mid',
                          source_id=47841, source_key='bitmidi-47841', hands=None,
                          arrangement_kind='melody-reduction',
                          hand_description='single flute melody replayed on piano; pitch registers only, without invented accompaniment',
                          private_terms='Public BitMidi file; no music redistribution license identified. Private local playback only. Single flute melody, not a two-hand piano arrangement.'),
    'home_sweet_home': dict(title='甜蜜的家 · 萤火虫之墓', english='Home, Sweet Home · Grave of the Fireflies',
                           composer='Henry Rowley Bishop', arranger='Stan Sanderson · Mutopia typesetting',
                           page='https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=435', source_id=435, source_key='mutopia-435',
                           hands={5:1,6:0}, note_tracks=[5,6], arrangement_kind='piano-score-edition', film_music=True,
                           film_evidence='https://en.wikipedia.org/wiki/Grave_of_the_Fireflies',
                           hand_description='authored upper/lower piano staves; the separate vocal track is omitted because its melody is already in the piano part',
                           private_terms='Mutopia typesetting is Public Domain / CC0. This is an independent piano-staff edition of the film-used song, not the film vocal recording.'),
    'nocturne_op9_1': dict(title='夜曲 Op.9 No.1 · 我的邻居山田君', english='Nocturne Op.9 No.1 · My Neighbors the Yamadas',
                          composer='Frédéric Chopin · 肖邦', arranger='Benjamin D. Esham · Mutopia typesetting',
                          page='https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=582', source_id=582, source_key='mutopia-582',
                          hands={1:1,2:0}, arrangement_kind='piano-score-edition', film_music=True, fixed_velocity=True,
                          film_evidence='https://ja.wikipedia.org/wiki/ホーホケキョ_となりの山田くん',
                          private_terms='Composition is public domain; this downloadable Mutopia edition is credited to Benjamin D. Esham under CC BY-SA 2.5. Original fixed MIDI velocity is retained. Independent piano edition, not the film recording.'),
    'teru_song': dict(title='瑟鲁之歌 · 地海战记', english='Teru’s Song · Tales from Earthsea',
                     composer='Hiroko Taniyama · 谷山浩子', arranger='Musicman',
                     page='https://ichigos.com/sheets/859#s3660', source_id=3660, source_key='pdf-ichigos-3660',
                     hands={1:1,2:0,3:1}, arrangement_kind='score-transcription', source_format='pdf-transcription',
                     original_file='sources/ghibli/teru_song-ichigos-3660.pdf', transcription_file='sources/ghibli/teru_song-transcription.json',
                     hand_description='transcribed right and left piano staves; inner right-hand voice retained',
                     timing_method='Written piano score transcribed at quarter=75; printed repeat expanded; qualitative fermatas and ritardando archived without invented timing'),
    'journey_flight': dict(title='梦幻飞行 · 起风了', english='Journey (Dreamy Flight) · The Wind Rises',
                          composer='Joe Hisaishi · 久石让', arranger='Oasiks',
                          page='https://ichigos.com/sheets/736#s3147', source_id=3147, source_key='pdf-ichigos-3147',
                          hands={1:1}, arrangement_kind='score-transcription', source_format='pdf-transcription', single_hand=True,
                          original_file='sources/ghibli/journey_flight-ichigos-3147.pdf', transcription_file='sources/ghibli/journey_flight-transcription.json',
                          hand_description='source explicitly supplies right hand only; no left accompaniment added',
                          timing_method='Written right-hand score transcribed at quarter=80; ties merged; qualitative tempo/ornament instructions archived without invented numeric curves'),
    'fine_on_the_outside': dict(title='Fine On The Outside · 记忆中的玛妮', english='Fine On The Outside · When Marnie Was There',
                          composer='Priscilla Ahn', arranger='Sonygor',
                          page='https://sonygor.blogspot.com/2015/04/6-fine-on-outside-priscilla-ahn-piano.html',
                          source_id='Sonygor-2015-04-20',source_key='pdf-sonygor',
                          hands={1:1,2:0,3:1,4:0},arrangement_kind='score-transcription',source_format='pdf-transcription',
                          original_file='sources/ghibli/fine-on-the-outside-sonygor.pdf',
                          transcription_file='sources/ghibli/fine_on_the_outside-transcription.json',
                          fixed_velocity=True,declared_tempo=True,
                          hand_description='Original upper/lower piano staves, including inner voices and tied bass',
                          private_terms='Author-provided free PDF for requested private local use; no public redistribution license established.',
                          timing_method='All 206 printed bars and 215 ties retained; quarter=100 and velocity=76 are declared rendering settings because the PDF supplies neither numerical tempo nor dynamics'),
    'earwig_opening': dict(title='开场曲 · 阿雅与魔女', english='Opening · Earwig and the Witch',
                          composer='Satoshi Takebe · 武部聡志', arranger='Domaeno',
                          page='https://domaeno.com/synthesia/aya-majyo/', source_id='Domaeno-2022-02-22', source_key='pdf-domaeno',
                          hands={1:1,2:0,3:1,4:0}, arrangement_kind='score-transcription', source_format='pdf-transcription',
                          original_file='sources/ghibli/earwig-opening-domaeno.pdf',
                          transcription_file='sources/ghibli/earwig_opening-transcription.json', fixed_velocity=True,
                          hand_description='Original piano staves, including inner voices and all printed clef changes',
                          private_terms='Author-provided free PDF for requested private local use; no public redistribution license established.',
                          timing_method='All 65 bars, 61 ties and 14 triplets retained at printed quarter=155. The author warns of unusual glissando notation; bar 12 is preserved exactly, including all sixteen 64th notes. Fixed velocity=76; no invented articulation timing or pedal'),
    'one_summer_day': dict(title='那个夏天 · 千与千寻', english='One Summer’s Day · Spirited Away',
                          composer='Joe Hisaishi · 久石让', arranger='Uncredited piano MIDI', hands=None,
                          source_id='Ghibli-Spirited-Away-One-Summer-Day.mid', source_key='ghibli-input-1b2a25a99120',
                          page='https://github.com/GavinSLee/Ghibli-Computer-Generation/blob/1b2a25a9912057d75dece9c2e56a56b058d00b6b/data/Ghibli-Spirited-Away-One-Summer-Day.mid',
                          source_revision='1b2a25a9912057d75dece9c2e56a56b058d00b6b',
                          private_terms='Published input MIDI, not a generated result. No music redistribution license identified; requested private local use only.'),
    'promise_world': dict(title='世界的约定 · 哈尔的移动城堡', english='The Promise of the World · Howl’s Moving Castle',
                         composer='Youmi Kimura · 木村弓', arranger='Uncredited piano MIDI', hands=None,
                         source_id='Ghibli-Howl-The-Promise-of-the-World.mid', source_key='ghibli-input-1b2a25a99120',
                         page='https://github.com/GavinSLee/Ghibli-Computer-Generation/blob/1b2a25a9912057d75dece9c2e56a56b058d00b6b/data/Ghibli-Howl-The-Promise-of-the-World.mid',
                         source_revision='1b2a25a9912057d75dece9c2e56a56b058d00b6b',
                         private_terms='Published input MIDI, not a generated result. No music redistribution license identified; requested private local use only.'),
    'ponyo_waltz': dict(title='波妞华尔兹 · 崖上的波妞', english='Ponyo Waltz · Ponyo on the Cliff by the Sea',
                       composer='Joe Hisaishi · 久石让', arranger='Uncredited piano MIDI', hands=None,
                       source_id='Ghibli-Ponyo-on-the-Cliff-by-the-Sea-Waltz.mid', source_key='ghibli-input-1b2a25a99120',
                       page='https://github.com/GavinSLee/Ghibli-Computer-Generation/blob/1b2a25a9912057d75dece9c2e56a56b058d00b6b/data/Ghibli-Ponyo-on-the-Cliff-by-the-Sea-Waltz.mid',
                       source_revision='1b2a25a9912057d75dece9c2e56a56b058d00b6b',
                       private_terms='Published input MIDI, not a generated result. This is Ponyo Waltz, not the Ponyo title theme. No music redistribution license identified; requested private local use only.'),
}


def source_filename(identifier, config=None):
    if config is None and identifier in PUBLISHED_PIANO:
        return published_filename(identifier)
    config = CATALOG[identifier] if config is None else config
    source_key = config.get('source_key', f'ichigos-{config["source_id"]}')
    return f'{identifier}-{source_key}.mid'


def import_song(identifier, source, config=None):
    if config is None and identifier in PUBLISHED_PIANO:
        return prepare_published(identifier, source)
    config = CATALOG[identifier] if config is None else config
    raw_bytes = source.read_bytes()
    midi = mido.MidiFile(source)
    ppq = midi.ticks_per_beat
    assert midi.type in (0, 1) and ppq > 0
    notes, tempos, meters, keys = [], {}, {}, {}
    controls = defaultdict(list)
    omitted_notes = defaultdict(int)
    selected_tracks = config.get('note_tracks')
    last_tick = 0
    for track_index, track in enumerate(midi.tracks):
        keep_notes = selected_tracks is None or track_index in selected_tracks
        tick = 0
        pending = defaultdict(deque)
        for event_index, message in enumerate(track):
            tick += message.time
            if message.type == 'set_tempo':
                tempos[tick] = message.tempo
            elif message.type == 'time_signature':
                meters[tick] = [message.numerator, message.denominator]
            elif message.type == 'key_signature':
                keys[tick] = message.key
            elif message.type == 'control_change':
                controls[message.channel].append((tick, message.control, message.value))
            elif message.type == 'note_on' and message.velocity:
                if not keep_notes:
                    omitted_notes[track_index] += 1
                    continue
                pending[message.channel, message.note].append((tick, message.velocity, event_index))
            elif message.type == 'note_off' or message.type == 'note_on':
                if not keep_notes:
                    continue
                queue = pending[message.channel, message.note]
                assert queue, (identifier, track_index, event_index, 'unpaired note release')
                start, velocity, attack_event = queue.popleft()
                assert tick > start and 21 <= message.note <= 108
                hand = config['hands'][track_index] if config['hands'] else int(message.note >= 60)
                notes.append(dict(track=track_index, channel=message.channel, pitch=message.note,
                                  hand=hand, velocity=velocity, startTick=start, endTick=tick,
                                  attackEvent=attack_event, releaseEvent=event_index))
        assert not any(pending.values()), (identifier, track_index, 'unreleased notes')
        last_tick = max(last_tick, tick)
    assert notes
    source_tempos, source_meters, source_keys = dict(tempos), dict(meters), dict(keys)
    metadata_defaults = {}
    if 0 not in tempos:
        tempos[0] = 500000
        metadata_defaults['tempo'] = 'MIDI default 120 BPM before the first supplied tempo'
    if 0 not in meters:
        meters[0] = [4, 4]
        metadata_defaults['meter'] = 'MIDI default 4/4 before the first supplied meter'
    if 0 not in keys:
        keys[0] = 'C'
        metadata_defaults['keySignature'] = 'Neutral C notation only; no pitch transposition or asserted source key'
    for events in controls.values():
        events.sort(key=lambda event: event[0])
    notes.sort(key=lambda note: (note['startTick'], note['pitch'], note['hand']))
    attacks = defaultdict(list)
    for note in notes:
        attacks[note['channel'], note['pitch']].append(note['startTick'])
    performance, key_durations, notation, note_gains = [], [], [], []
    extended = 0
    for note in notes:
        start, end, channel = note['startTick'], note['endTick'], note['channel']
        pedal = [(tick, value) for tick, cc, value in controls[channel] if cc == 64]
        pedal_index = bisect_right([tick for tick, _ in pedal], end) - 1
        sounding_end = end
        if pedal_index >= 0 and pedal[pedal_index][1] >= 64:
            sounding_end = max(end, next((tick for tick, value in pedal[pedal_index+1:] if value < 64), last_tick))
        later = attacks[channel, note['pitch']]
        next_index = bisect_right(later, start)
        if next_index < len(later):
            sounding_end = max(end, min(sounding_end, later[next_index]))
        volume, expression = 127, 127
        for tick, cc, value in controls[channel]:
            if tick > start:
                break
            if cc == 7:
                volume = value
            elif cc == 11:
                expression = value
        velocity = note['velocity']
        gain = (volume / 127) * (expression / 127)
        note.update(soundingEndTick=sounding_end, playbackVelocity=velocity, playbackGain=gain,
                    channelVolume=volume, channelExpression=expression)
        note_gains.append(gain)
        performance.append([round(start / ppq, 9), round((sounding_end - start) / ppq, 9),
                            note['pitch'], velocity, note['hand']])
        key_durations.append(round((end - start) / ppq, 9))
        notation.append([round(start / ppq, 9), key_durations[-1]])
        extended += sounding_end > end
    tempo_map = [[tick / ppq, 60000000 / tempo] for tick, tempo in sorted(tempos.items())]
    # MIDI notation metadata often falls one MIDI tick past a bar line.
    # Snap only meter/key layout boundaries; keep every performed note and
    # tempo event at its exact source tick, and retain the original MIDI.
    notation_meters = {round(tick / ppq * 24) / 24: tuple(meter) for tick, meter in sorted(meters.items())}
    notation_keys = {round(tick / ppq * 24) / 24: key for tick, key in sorted(keys.items())}
    meter_map = [[beat, *meter] for beat, meter in sorted(notation_meters.items())]
    key_map = [[beat, key] for beat, key in sorted(notation_keys.items())]
    duration = max(note[0] + note[1] for note in performance)
    bar_map, position = [], 0
    boundaries = sorted(notation_meters)
    while position < duration - 1e-7:
        index = bisect_right(boundaries, position + 1e-7) - 1
        n, d = notation_meters[boundaries[index]]
        end = position + n * 4 / d
        if index + 1 < len(boundaries):
            end = min(end, boundaries[index + 1])
        assert end > position
        bar_map.append([position, end - position])
        position = end
    source_name = source_filename(identifier, config)
    song = dict(id=identifier, title=config['title'], english=config['english'],
                composer=config['composer'], arranger=config['arranger'], source=config['page'],
                scoreRevision=f'{source_name[:-4]}-1',
                bpm=tempo_map[0][1], meter=meter_map[0][1:], key=key_map[0][1],
                tempoMap=tempo_map, meterMap=meter_map, keyMap=key_map, barMap=bar_map,
                scoreOffsetBeats=0, notationReleaseBeats=0, notationDurationBeats=position,
                durationBeats=duration, keyDurations=key_durations, notationNotes=notation,
                notes=performance, noteGains=note_gains, collection=config.get('collection', 'ghibli'),
                arrangementKind=config.get('arrangement_kind', 'piano'),
                timingMethod=config.get('timing_method', 'Original MIDI ticks and tempo map; original key releases; CC64 sounding tails'))
    if config.get('film_music'):
        song['filmMusic'] = True
    if config.get('fixed_velocity'):
        song['fixedVelocity'] = True
    if config.get('declared_tempo'):
        song['declaredTempo'] = True
    if config.get('source_format'):
        song['sourceFormat'] = config['source_format']
    if config.get('single_hand'):
        song['singleHand'] = True
    if config.get('short_edition'):
        song['shortEdition'] = True
    if config['hands'] is None:
        song['partMode'] = 'register'
    if 'keySignature' in metadata_defaults:
        song['notationKeyIsFallback'] = True
    source_directory = config.get('source_directory', 'ghibli')
    sources = ROOT / 'sources' / source_directory
    sources.mkdir(parents=True, exist_ok=True)
    (sources / source_name).write_bytes(raw_bytes)
    (ROOT / 'scores' / f'{identifier}.mid').write_bytes(raw_bytes)
    (ROOT / 'scores' / f'{identifier}.json').write_text(json.dumps(song, ensure_ascii=False, separators=(',', ':')) + '\n')
    audit = dict(sourcePage=config['page'], sourceId=config['source_id'], arranger=config['arranger'],
                 sourceFile=f'sources/{source_directory}/{source_name}', sourceSha256=hashlib.sha256(raw_bytes).hexdigest(),
                 sourcePpq=ppq, sourceFileDurationSeconds=midi.length, noteCount=len(notes),
                 hands={str(hand): sum(note['hand'] == hand for note in notes) for hand in (0, 1)},
                 handMode='source-tracks' if config['hands'] else 'register',
                 handMethod=config.get('hand_description') or ('source piano staff tracks' if config['hands'] else 'pitch register split at middle C; source tracks do not establish piano hands'),
                 pedalExtendedNotes=extended, tempoEvents=[[tick / ppq, tempo] for tick, tempo in sorted(source_tempos.items())],
                 meterEvents=[[tick / ppq, *meter] for tick, meter in sorted(source_meters.items())],
                 keyEvents=[[tick / ppq, key] for tick, key in sorted(source_keys.items())],
                 sourceRevision=config.get('source_revision'), metadataDefaults=metadata_defaults,
                 selectedNoteTracks=selected_tracks, omittedNoteCounts=dict(omitted_notes), filmEvidence=config.get('film_evidence'),
                 controls=dict(controls), notes=notes,
                 limitations=[config.get('private_terms', 'Private personal use; see https://ichigos.com/legal.'),
                              'Source MIDI is retained byte-for-byte; rendered notation is approximate.',
                              'Original touch velocity selects samples; channel volume/expression at attack are separate note gains.',
                              'Notation meter/key boundaries round to 1/24 beat; audio timing is unchanged.'])
    if config.get('reference_pdf'):
        audit['referencePdf'] = config['reference_pdf']
        audit['referencePdfSha256'] = hashlib.sha256((ROOT / config['reference_pdf']).read_bytes()).hexdigest()
        audit['limitations'].extend(config.get('limitations', []))
    if config.get('source_format') == 'pdf-transcription':
        audit['sourceFormat'] = 'pdf-transcription'
        audit['originalSourceFile'] = config['original_file']
        audit['originalSourceSha256'] = hashlib.sha256((ROOT / config['original_file']).read_bytes()).hexdigest()
        audit['transcriptionFile'] = config['transcription_file']
        audit['transcriptionSha256'] = hashlib.sha256((ROOT / config['transcription_file']).read_bytes()).hexdigest()
        audit['limitations'][1] = 'Archived MIDI is generated from the credited PDF transcription, not a published source performance. MusicXML and written-note references are bundled.'
        if config.get('declared_tempo'):
            audit['limitations'][2] = config['timing_method']
    (sources / f'{identifier}-import.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(dict(id=identifier, notes=len(notes), key=song['key'], opening=[n[2] for n in performance[:8]],
                          durationBeats=duration, sourceSeconds=midi.length, parts=audit['hands'], pedalExtended=extended), ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', nargs='+', choices=CATALOG, help='Import only the named pieces; leave existing scores untouched')
    for identifier in CATALOG:
        parser.add_argument('--' + identifier, type=Path,
                            default=ROOT / 'sources' / 'ghibli' / source_filename(identifier))
    args = parser.parse_args()
    for identifier in args.only or CATALOG:
        import_song(identifier, getattr(args, identifier))
