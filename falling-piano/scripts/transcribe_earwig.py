"""Extract Domaeno's SHA-pinned MuseScore/Leland piano PDF with provenance.

Geometry is specific to this published edition, not a general-purpose OMR.
Every note retains its glyph, stem, beam, accidental and rhythmic references.
"""
from pathlib import Path
from collections import defaultdict
import argparse
import hashlib
import json
import pymupdf

SHA = 'f7105aaec541cedb976dd50cf963f82cfc4efe15b8d1c3037abde8e58ce424e8'
HEADS = {0xe0a4: 1, 0xe0a3: 2, 0xe0a2: 4}
RESTS = {0xe4e4: 2, 0xe4e5: 1, 0xe4e6: .5, 0xe4e7: .25}
NAMES = 'CDEFGAB'
SEMITONES = [0, 2, 4, 5, 7, 9, 11]


def transcribe(path):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == SHA
    bars = []
    heads = []
    curves = []
    issues = []
    glyph_inventory = []
    with pymupdf.open(path) as doc:
        for pi, page in enumerate(doc):
            ds = page.get_drawings()
            gs = []
            for trace in page.get_texttrace():
                for code, gid, origin, bbox in trace['chars']:
                    gs.append(dict(c=code, x=origin[0], y=origin[1], font=trace['font'], index=len(gs)))
            groups = defaultdict(list)
            for di, d in enumerate(ds):
                r = d['rect']
                if r.width < .1 and 52.3 < r.height < 52.7:
                    groups[round(r.y0, 2), round(r.y1, 2)].append((r.x0, di))
            systems = []
            barline_ids = set()
            for (top, bottom), xs in sorted(groups.items()):
                if len(xs) < 3:
                    continue
                boundaries = []
                for x, di in sorted(xs):
                    barline_ids.add(di)
                    if boundaries and x-boundaries[-1] < 5:
                        boundaries[-1] = x
                    else:
                        boundaries.append(x)
                clefs = [g for g in gs if g['c'] in (0xe050, 0xe062) and g['x'] < boundaries[0]+15 and top-1 < g['y'] < bottom+20]
                assert len(clefs) == 2, (pi, top, clefs)
                rh, lh = sorted(clefs, key=lambda g: g['y'])
                baselines = {1: rh['y']+(4.96 if rh['c'] == 0xe050 else 14.88),
                             0: lh['y']+(4.96 if lh['c'] == 0xe050 else 14.88)}
                systems.append(dict(top=top, bottom=bottom, boundaries=boundaries, baselines=baselines))
            stems = [(di, d['rect']) for di, d in enumerate(ds) if di not in barline_ids
                     and d['rect'].width < .1 and 8 < d['rect'].height < 80]
            beams = [(di, d) for di, d in enumerate(ds) if d['type'] == 'f' and d['rect'].width > 3
                     and all(it[0] == 'l' for it in d['items'])]
            for si, system in enumerate(systems):
                system['bars'] = [dict(number=len(bars)+i+1, page=pi+1, system=si, left=system['boundaries'][i],
                                       right=system['boundaries'][i+1], beats=4, notes=[], rests=[])
                                  for i in range(len(system['boundaries'])-1)]
                bars += system['bars']
            def staff_at(y):
                return min(((abs(y-(s['baselines'][h]-9.92)), si, h) for si, s in enumerate(systems) for h in (0, 1))) [1:]
            for g in gs:
                if g['font'] != 'Leland' or g['c'] not in HEADS:
                    continue
                ref = dict(page=pi+1, glyph=g['index'], x=round(g['x'], 4), y=round(g['y'], 4))
                stem = None
                if g['c'] != 0xe0a2:
                    candidates = []
                    for di, r in stems:
                        for direction, sx, sy in [('up', g['x']+6.17365, g['y']-.63488), ('down', g['x']+.2728, g['y']+.66663)]:
                            cost = abs(r.x0-sx)+max(r.y0-sy, sy-r.y1, 0)
                            if cost < .1:
                                candidates.append((cost, di, r, direction))
                    assert candidates, ('stem', pi, g)
                    _, di, stem, direction = min(candidates)
                    stem_tip = stem.y0 if direction == 'up' else stem.y1
                    si, hand = staff_at(stem_tip)
                    ref['stemDrawing'] = di
                    attached = []
                    for bi, beam in beams:
                        if not beam['rect'].x0-.3 <= stem.x0 <= beam['rect'].x1+.3:
                            continue
                        # Parallel filled strips are separate beam levels.
                        a, b = beam['items'][0][1:]
                        y = a.y+(b.y-a.y)*(stem.x0-a.x)/(b.x-a.x)
                        delta = (y-stem_tip)*(1 if direction == 'up' else -1)
                        if -1.5 < delta < 14:
                            attached.append(bi)
                    flags = [f for f in gs if f['c'] in (0xe240, 0xe241, 0xe242, 0xe243)
                             and abs(f['x']-stem.x0) < .5 and abs(f['y']-stem_tip) < 1]
                    levels = max(len(attached), max((1+(f['c']-0xe240)//2 for f in flags), default=0))
                    duration = HEADS[g['c']]/2**levels
                    onset_x = stem.x0-(6.17365 if direction == 'up' else .2728)
                    ref.update(beamDrawings=attached, flagGlyphs=[f['index'] for f in flags])
                else:
                    si, hand = staff_at(g['y'])
                    duration = 4
                    onset_x = g['x']+.4766
                chord_heads = [f for f in gs if f['c'] in HEADS
                               and stem is not None and min(abs(f['x']+6.17365-stem.x0), abs(f['x']+.2728-stem.x0)) < .1
                               and stem.y0-.8 < f['y'] < stem.y1+.8]
                mean_y = sum(f['y'] for f in chord_heads)/len(chord_heads) if chord_heads else g['y']
                aligned = [(abs(mean_y-(s['baselines'][h]-9.92))+
                            abs((stem_tip if stem is not None else mean_y)-(s['baselines'][h]-9.92)), sj, h)
                           for sj, s in enumerate(systems) for h in (0, 1)
                           if abs((s['baselines'][h]-g['y'])/2.48-round((s['baselines'][h]-g['y'])/2.48)) < .01]
                assert aligned, ('unaligned head', pi, g)
                _, si, hand = min(aligned)
                system = systems[si]
                baseline = system['baselines'][hand]
                steps = (baseline-g['y'])/2.48
                assert abs(steps-round(steps)) < .01, ('pitch grid', pi, g, si, hand, steps)
                active = [f for f in gs if f['c'] in (0xe050, 0xe062) and f['x'] < g['x']
                          and abs((f['y']+(4.96 if f['c'] == 0xe050 else 14.88))-baseline) < .1]
                assert active
                clef = max(active, key=lambda f: f['x'])
                natural = (30 if clef['c'] == 0xe050 else 18)+round(steps)
                octave, degree = divmod(natural, 7)
                bar = next(b for b in system['bars'] if b['left'] < g['x'] < b['right'])
                note = dict(x=g['x'], y=g['y'], onsetX=onset_x, bar=bar['number'], hand=hand,
                            stem=ref.get('stemDrawing'), duration=duration, natural=NAMES[degree]+str(octave),
                            naturalMidi=12*(octave+1)+SEMITONES[degree], sourcePosition=ref)
                ref['clefGlyph'] = clef['index']
                bar['notes'].append(note)
                heads.append(note)
            # Dots, accidentals, rests and tuplets use the assigned staff.
            for si, s in enumerate(systems):
                for b in s['bars']:
                    # Adjacent whole-note seconds are horizontally displaced;
                    # they remain one chord at the same written onset.
                    for hand in (0, 1):
                        whole = [n for n in b['notes'] if n['hand'] == hand and n['stem'] is None]
                        if whole:
                            assert max(n['onsetX'] for n in whole)-min(n['onsetX'] for n in whole) < 8
                            for n in whole:
                                n['onsetX'] = max(m['onsetX'] for m in whole)
                    by_stem = defaultdict(list)
                    for n in b['notes']:
                        by_stem[n['stem'] if n['stem'] is not None else ('whole', n['onsetX'])].append(n)
                    for chord in by_stem.values():
                        dots = [g for g in gs if g['c'] == 0xe1e7 and any(6 < g['x']-n['x'] < 13 and abs(g['y']-n['y']) < 2.6 for n in chord)]
                        duration = max(n['duration'] for n in chord)*(1.5 if dots else 1)
                        for n in chord:
                            n['duration'] = duration
                            n['sourcePosition']['dotGlyphs'] = [g['index'] for g in dots]
                    for g in gs:
                        if g['c'] not in RESTS or not b['left'] < g['x'] < b['right'] or staff_at(g['y'])[0] != si:
                            continue
                        hand = staff_at(g['y'])[1]
                        dots = [f for f in gs if f['c'] == 0xe1e7 and 3 < f['x']-g['x'] < 13 and abs(f['y']-g['y']) < 5]
                        duration = RESTS[g['c']]*(1.5 if dots else 1)
                        b['rests'].append(dict(onsetX=g['x'], duration=duration, hand=hand, sourcePosition=dict(page=pi+1, glyph=g['index'])))
                    for hand in (0, 1):
                        accidentals = {}
                        for n in sorted((n for n in b['notes'] if n['hand'] == hand), key=lambda n:(n['onsetX'], n['y'])):
                            printed = [g for g in gs if g['c'] in (0xe261, 0xe262) and b['left'] < g['x'] < n['x']
                                       and 2 < n['x']-g['x'] < 19 and abs(g['y']-n['y']) < .1
                                       and not (g['c'] == 0xe262 and g['x'] < s['boundaries'][0]+30)]
                            if printed:
                                acc = max(printed, key=lambda g:g['x'])
                                accidentals[n['natural']] = 1 if acc['c'] == 0xe262 else 0
                                n['printedAccidental'] = 'sharp' if acc['c'] == 0xe262 else 'natural'
                                n['sourcePosition']['accidentalGlyph'] = acc['index']
                            alter = accidentals.get(n['natural'], 1 if n['natural'][0] in 'FC' else 0)
                            n['pitch'] = n['naturalMidi']+alter
                            n['spelling'] = n['natural'][0]+('#' if alter else '')+n['natural'][1:]
                    tuplets = [g for g in gs if g['font'] == 'Edwin-Italic' and g['c'] == ord('3')
                               and b['left']+12 < g['x'] < b['right'] and staff_at(g['y'])[0] == si]
                    for g in tuplets:
                        options = sorted(b['notes'], key=lambda n:abs(n['onsetX']-(g['x']+2.2)))
                        anchor = options[0]
                        xs = sorted({n['onsetX'] for n in b['notes'] if n['hand'] == anchor['hand'] and n['duration'] <= .5}, key=lambda x:abs(x-(g['x']+2.2)))[:3]
                        for n in b['notes']:
                            if n['hand'] == anchor['hand'] and n['onsetX'] in xs:
                                n['duration'] *= 2/3
                                n['sourcePosition']['tupletGlyph'] = g['index']
                    events = sorted(b['notes']+b['rests'], key=lambda n:n['onsetX'])
                    clusters = []
                    for e in events:
                        if clusters and abs(e['onsetX']-clusters[-1][0]['onsetX']) < 1.2:
                            clusters[-1].append(e)
                        else:
                            clusters.append([e])
                    endings = []
                    beat = 0
                    for ci, cluster in enumerate(clusters):
                        if ci:
                            remaining = [t for t in endings if t > beat+1e-6]
                            if not remaining:
                                issues.append((b['number'], 'no ongoing event', ci))
                                break
                            beat = min(remaining)
                        for e in cluster:
                            e['beat'] = round(beat, 9)
                            endings.append(beat+e['duration'])
                    if any('beat' not in e for e in events) or abs(max(endings)-4) > 1e-6:
                        issues.append((b['number'], 'measure span', max(endings), [(round(c[0]['onsetX'], 2), [(n.get('beat'), n['duration'], n.get('natural', 'rest'), n['hand']) for n in c]) for c in clusters]))
                for di, d in enumerate(ds):
                    if d['type'] == 'fs' and d['items'] and d['items'][0][0] == 'c':
                        start, end = d['items'][0][1], d['items'][0][-1]
                        if staff_at(start.y)[0] == si:
                            curves.append(dict(page=pi+1, system=si, drawing=di, start=list(start), end=list(end), left=s['boundaries'][0], right=s['boundaries'][-1]))
            used_accidentals = {n['sourcePosition'].get('accidentalGlyph') for n in heads if n['sourcePosition']['page'] == pi+1}
            key_signatures = {g['index'] for si, s in enumerate(systems) for g in gs if g['c'] == 0xe262
                              and s['boundaries'][0]+15 < g['x'] < s['boundaries'][0]+30
                              and s['top']-3 < g['y'] < s['bottom']+20}
            unused = [g for g in gs if g['c'] in (0xe261, 0xe262) and g['index'] not in used_accidentals | key_signatures]
            assert not unused and len(key_signatures) == 4*len(systems), (pi, unused, key_signatures)
            used_dots = {index for n in heads if n['sourcePosition']['page'] == pi+1 for index in n['sourcePosition']['dotGlyphs']}
            assert used_dots == {g['index'] for g in gs if g['c'] == 0xe1e7}
            for mark in (g for g in gs if g['c'] == 0xe4a2):
                candidates = [n for n in heads if n['sourcePosition']['page'] == pi+1
                              and 0 < mark['x']-n['x'] < 8 and abs(mark['y']-n['y']) < 20]
                assert candidates, ('staccato', pi, mark)
                nearest = min(candidates, key=lambda n:abs(mark['y']-n['y']))
                for n in candidates:
                    if n['stem'] == nearest['stem']:
                        n['staccato'] = True
                        n['sourcePosition']['staccatoGlyph'] = mark['index']
            glyph_inventory.append(dict(page=pi+1, heads=sum(g['c'] in HEADS for g in gs), rests=sum(g['c'] in RESTS for g in gs),
                                        unusedAccidentals=unused, keySignatureGlyphs=sorted(key_signatures)))
    assert len(bars) == 65 and len(heads) == 1069
    assert not issues, issues
    for n in heads:
        n['absoluteBeat'] = (n['bar']-1)*4+n['beat']
    tie_options = []
    continuations = []
    for curve in curves:
        options = []
        for start in heads:
            if start['sourcePosition']['page'] != curve['page'] or bars[start['bar']-1]['system'] != curve['system']:
                continue
            if not .1 < curve['start'][0]-start['x'] < 13 or abs(curve['start'][1]-start['y']) > 5:
                continue
            for end in heads:
                if end['hand'] != start['hand'] or end['natural'] != start['natural'] or abs(end['absoluteBeat']-start['absoluteBeat']-start['duration']) > 1e-6:
                    continue
                same = end['sourcePosition']['page'] == curve['page'] and bars[end['bar']-1]['system'] == curve['system']
                if (same and -8 < curve['end'][0]-end['x'] < 8 and abs(curve['end'][1]-end['y']) < 5) or (not same and curve['right']-curve['end'][0] < 4):
                    cost = abs(curve['start'][1]-start['y'])+(abs(curve['end'][1]-end['y']) if same else 0)
                    options.append((cost, start, end))
        if options:
            tie_options.append((curve, sorted(options, key=lambda o:o[0])))
        else:
            continuations.append(curve)
    used = set()
    tie_pairs = []
    for curve, options in sorted(tie_options, key=lambda item:(len(item[1]), item[1][0][0])):
        valid = [o for o in options if (id(o[1]), id(o[2])) not in used]
        assert valid, ('duplicate tie', curve)
        _, start, end = valid[0]
        used.add((id(start), id(end)))
        start['tieToNext'] = True
        end['tieFromPrevious'] = True
        start['sourcePosition']['tieDrawing'] = curve['drawing']
        tie_pairs.append((start, end, curve))
    for start, end, curve in sorted(tie_pairs, key=lambda t:t[0]['absoluteBeat']):
        if start['pitch'] != end['pitch']:
            assert 'printedAccidental' not in end, ('conflicting tied accidental', start, end)
            end['pitch'], end['spelling'] = start['pitch'], start['spelling']
            end['sourcePosition']['accidentalCarriedByTie'] = True
    unknown_curves = []
    for curve in continuations:
        options = [(abs(curve['end'][1]-end['y']), end) for start, end, previous in tie_pairs
                   if end['sourcePosition']['page'] == curve['page'] and bars[end['bar']-1]['system'] == curve['system']
                   and end['beat'] == 0 and -8 < curve['end'][0]-end['x'] < 8 and abs(curve['end'][1]-end['y']) < 5]
        if options:
            _, end = min(options, key=lambda o:o[0])
            end['sourcePosition']['incomingTieDrawing'] = curve['drawing']
        else:
            unknown_curves.append(curve)
    for b in bars:
        for hand in (0, 1):
            groups = defaultdict(list)
            for n in b['notes']:
                if n['hand'] == hand:
                    groups[n['beat'], n['duration'], n['stem']].append(n)
            ends = {}
            for (beat, duration, stem), chord in sorted(groups.items(), key=lambda item:(item[0][0], item[0][1])):
                voice = next(v for v in ([0,2,4] if hand else [1,3,5]) if ends.get(v, 0) <= beat+1e-7)
                for n in chord:
                    n['voice'] = voice
                    n['velocity'] = 76
                ends[voice] = beat+duration
    assert len(tie_pairs) == 61 and len(continuations) == 3 and not unknown_curves
    for b in bars:
        for hand in (0, 1):
            end = 0
            for start, stop in sorted((e['beat'], e['beat']+e['duration']) for e in b['notes']+b['rests'] if e['hand'] == hand):
                assert start <= end+1e-6, ('staff gap', b['number'], hand, end, start)
                end = max(end, stop)
            assert abs(end-4) < 1e-6, ('staff length', b['number'], hand, end)
    assert all(21 <= n['pitch'] <= 108 for n in heads)
    return dict(id='earwig_opening', title='开场曲 · 阿雅与魔女', english='Opening · Earwig and the Witch',
                composer='Satoshi Takebe', arranger='Domaeno', sourcePage='https://domaeno.com/synthesia/aya-majyo/',
                sourcePdfSha256=SHA, key='D', meter=[4,4], bpm=155, bars=bars, curves=curves, issues=issues,
                glyphInventory=glyph_inventory, tieByHand=True, tieCount=len(tie_pairs), incomingTieSegments=len(continuations),
                limitations=['Complete four-page 65-bar author-provided piano arrangement, not an official composer edition.',
                             'The author warns that the post-intro glissando notation is unusual. Bar 12 retains all 16 written sixty-fourth notes, including A#7; none were guessed, folded, omitted or replaced.',
                             'Printed quarter=155 retained. No numerical dynamics are printed; playback uses fixed velocity 76.',
                             'Staccato markings are archived in MusicXML; playback retains written note durations without inventing articulation ratios, pedal or expressive timing. No audition performed.'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('pdf', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    data = transcribe(args.pdf)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')
    print(json.dumps(dict(bars=len(data['bars']), heads=sum(len(b['notes']) for b in data['bars']), issues=data['issues']), ensure_ascii=False))
