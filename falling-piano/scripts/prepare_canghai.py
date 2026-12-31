"""TRAE / GPT-6 / 模型 ID 无法确认: import Lin Wenxin/mac6868's published edition."""
from prepare_eop import prepare


def main():
    prepare(identifier='canghai', filename='canghai-everyonepiano-11020.eop',
            sha256='dc709154ee4d30315956eee7856f20e5c915c93a50b7b1563e9724d5902e64c6',
            page='https://www.everyonepiano.com/Music-11020.html',
            title='沧海一声笑 · 林文信版', english='A Laugh in the Sea · Lin Wenxin',
            composer='James Wong · 黄霑', arranger='林文信版 · mac6868 制谱',
            key='C', transpose=0,
            pitch_evidence='Printed page 1: C key; opening A2/A3/A4/C5/D5/E5 matches the EOP pitches.',
            expected_notes=755,
            sheets=[(f'canghai-11020-reference-{i}.png', f'https://www.everyonepiano.com/Stave-11020-{i}.html')
                    for i in range(1, 3)])


if __name__ == '__main__':
    main()
