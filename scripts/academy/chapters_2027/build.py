"""Builds the five chapters added on 2026-12-30 (ids c41-01 … c45-10) into one JSON array of chapters.
Usage: python3 scripts/academy/chapters_2027/build.py out.json"""
import json, os, random, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [here, os.path.dirname(here)]
from authored_chapters import export
import c41_senses, c42_minds, c43_born, c44_builders, c45_defence

MODULES = [(41, c41_senses), (42, c42_minds), (43, c43_born), (44, c44_builders), (45, c45_defence)]

def build():
    rng = random.Random(2027)
    chapters = []
    for number, module in MODULES:
        assert len(module.LESSONS) == 10, module.TITLE
        lessons = [{'id': f'c{number}-{i + 1:02d}', **lesson} for i, lesson in enumerate(export(module.LESSONS, rng))]
        chapters.append({'title': module.TITLE[0], 'title_en': module.TITLE[1], 'lessons': lessons})
    return chapters

if __name__ == '__main__':
    json.dump(build(), open(sys.argv[1], 'w'), ensure_ascii=False)
