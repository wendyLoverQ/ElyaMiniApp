"""TRAE / GPT-6 / 模型 ID 无法确认: import Music-1794's published piano edition."""
from prepare_eop import prepare


def main():
    prepare(identifier='crave', filename='crave-everyonepiano-1794.eop',
            sha256='c9772f9a627a623f1aab2e58207388227ae1573a6771629391942b8f4da91f3f',
            page='https://www.everyonepiano.com/Music-1794.html',
            title='The Crave · 海上钢琴师钢琴谱', english='The Crave · Everyone Piano 1794',
            composer='Ferdinand “Jelly Roll” Morton',
            arranger='Everyone Piano · Music-1794', key='F', transpose=5,
            pitch_evidence='Printed page 1: one-flat signature; opening left D4 (62), right D5/F5 (74/77). '
                           'EOP keyboard mapping is A3/A4/C5 (57/69/72); +5 restores the published pitches.',
            expected_notes=1380,
            sheets=[(f'crave-1794-reference-{i}.png', f'https://www.everyonepiano.com/Stave-1794-{i}.html')
                    for i in range(1, 5)])


if __name__ == '__main__':
    main()
