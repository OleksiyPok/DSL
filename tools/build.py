#!/usr/bin/env python3
"""Zet data/klanken.txt om naar src/data/klanken.json en controleert de gegevens.

Gebruik:  python3 tools/build.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'data' / 'klanken.txt'
OUT = ROOT / 'src' / 'data' / 'klanken.json'


def parse(path=SRC):
    groups, grp, sec = [], None, None
    for n, raw in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith('//'):
            continue
        if line.startswith('## '):
            title, _, note = (p.strip() for p in line[3:].partition('|'))
            sec = {'title': title, 'note': note, 'rows': []}
            grp['sections'].append(sec)
        elif line.startswith('# '):
            title, _, intro = (p.strip() for p in line[2:].partition('|'))
            grp = {'title': title, 'intro': intro, 'sections': []}
            groups.append(grp)
            sec = None
        else:
            cells = [c.strip() for c in line.split(' | ')]
            if len(cells) not in (4, 5):
                raise ValueError(f'regel {n}: {len(cells)} kolommen: {line[:60]}')
            if sec is None:
                sec = {'title': '', 'note': '', 'rows': []}
                grp['sections'].append(sec)
            letters, ipa, uitleg, words = cells[:4]
            sec['rows'].append({
                'letters': letters, 'ipa': ipa, 'uitleg': uitleg,
                'words': words.split(), 'chk': cells[4] if len(cells) == 5 else '',
                'line': n,
            })
    return groups


def plain(token):
    """Gesproken tekst van een woord: haakjes en punten weg, '=' overschrijft."""
    spoken = token.split('=', 1)[1] if '=' in token else token
    return re.sub(r'[\[\]·]', '', spoken)


def marked(token):
    return re.findall(r'\[([^\]]*)\]', token.split('=', 1)[0])


def ok(m, allowed):
    """Een markering klopt als ze een van de letters is, of een dubbele letter (pp, ll) of tch."""
    return m in allowed or any(m == a * 2 for a in allowed) or (m == 'tch' and 'ch' in allowed)


def validate(groups):
    problems = []
    for g in groups:
        for s in g['sections']:
            for r in s['rows']:
                where = f"regel {r['line']} ({r['letters']} {r['ipa']})"
                if len(r['words']) != 5:
                    problems.append(f'{where}: {len(r["words"])} voorbeelden')
                allowed = [x.strip().strip('-').lower() for x in r['letters'].split(',')]
                skip = '+' in r['letters'] or '↔' in r['letters'] or r['letters'].startswith('(')
                for t in r['words']:
                    if t.count('[') != t.split('=')[0].count(']'):
                        problems.append(f'{where}: haakjes kloppen niet in {t}')
                    if skip:
                        continue
                    for part in t.split('/'):
                        for m in marked(part):
                            if not ok(m.lower(), allowed):
                                problems.append(f'{where}: "{m}" in {t} hoort niet bij {allowed}')
    return problems


def main():
    groups = parse()
    problems = validate(groups)
    for p in problems:
        print('LET OP:', p)
    for g in groups:
        for s in g['sections']:
            for r in s['rows']:
                r.pop('chk')
                r.pop('line')
    rows = sum(len(s['rows']) for g in groups for s in g['sections'])
    words = sum(len(r['words']) for g in groups for s in g['sections'] for r in s['rows'])
    OUT.write_text( json.dumps({'groups': groups}, ensure_ascii=False, separators=(',', ':')) + '\n',
                   encoding='utf-8')
    print(f'{len(groups)} groepen, {rows} rijen, {words} woorden -> {OUT.relative_to(ROOT)}')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
