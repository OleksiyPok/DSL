#!/usr/bin/env python3
"""Maakt src/data/woordenboek.json: handmatige woorden (data/moeilijke_woorden.txt) + automatische transcriptie van eSpeak NG.

De handmatige woorden gaan altijd voor. Voor de rest wordt een lijst veelvoorkomende woorden (wordfreq) door eSpeak gehaald.

Installatie:  pip install espeakng-loader phonemizer wordfreq
Gebruik:      python3 tools/woordenboek.py [aantal woorden, standaard 15000]
"""
import json
import re
import sys
from pathlib import Path

import espeakng_loader
from phonemizer import phonemize
from phonemizer.backend.espeak.wrapper import EspeakWrapper
from wordfreq import top_n_list

EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())

ROOT = Path(__file__).resolve().parent.parent
HAND = ROOT / 'data' / 'moeilijke_woorden.txt'
OUT = ROOT / 'src' / 'data' / 'woordenboek.json'

REPLACE = [('ɛɪ', 'ɛi'), ('ʌʊ', 'ʌu'), ('ɵ', 'ʏ'), ('ɣ', 'x'), ('ɾ', 'r'), ('ɪːr', 'eːr'), ('ɔːr', 'oːr'),
           ('tʲ', 'tj'), ('ˌ', ''), ('g', 'ɡ')]
VOWEL = 'aeiouyɑɛɪɔʏœøəʌ'
ONSETS = {'sx', 'sxr', 'pl', 'pr', 'bl', 'br', 'tr', 'dr', 'kl', 'kr', 'xl', 'xr', 'fl', 'fr', 'vl', 'vr', 'kn', 'xn',
          'sp', 'st', 'sk', 'sl', 'sm', 'sn', 'spr', 'spl', 'str', 'kʋ', 'tʋ', 'dʋ', 'zʋ', 'ʋr', 'ps', 'tʃ', 'dʒ', 'ts'}


def nuclei(ipa):
    return len(re.findall(f'[{VOWEL}][ːiuyʏ̃]*', ipa))


def normalize(raw):
    """eSpeak-transcriptie in dezelfde notatie als de tabel; ˈ komt vóór het begin van de lettergreep."""
    if '(' in raw or not raw:
        return None
    s = raw.strip()
    for a, b in REPLACE:
        s = s.replace(a, b)
    s = s.replace('ʃɑ̃', 'ʃɑ̃')
    i = s.find('ˈ')
    if i >= 0:
        s = s[:i] + s[i + 1:]
        j = i
        while j > 0 and s[j - 1] not in VOWEL + 'ː̃' and s[j - 1] != 'ˈ':
            j -= 1
        run = s[j:i]
        k = 0
        while k < len(run) and run[k:] not in ONSETS and len(run) - k > 1:
            k += 1
        pos = j + k if run else i
        s = s[:pos] + 'ˈ' + s[pos:]
    if nuclei(s.replace('ˈ', '')) < 2:
        s = s.replace('ˈ', '')
    return s


def read_hand():
    out, group = {}, ''
    for n, raw in enumerate(HAND.read_text(encoding='utf-8').splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith('//'):
            continue
        if line.startswith('## '):
            group = line[3:].strip()
            continue
        cells = [c.strip() for c in line.split(' | ')]
        if len(cells) not in (2, 3) or not (cells[1].startswith('/') and cells[1].endswith('/')):
            raise ValueError(f'regel {n}: ongeldig: {line[:60]}')
        out[cells[0].lower()] = [cells[1][1:-1], cells[2] if len(cells) == 3 else '', group]
    return out


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 15000
    hand = read_hand()
    pool = [w for w in top_n_list('nl', count * 2) if re.fullmatch(r'[a-zëïéèêöüô]{2,22}', w) and w not in hand]
    pool = pool[:count]
    raw = phonemize(pool, language='nl', backend='espeak', strip=True, with_stress=True)
    auto, skipped = {}, 0
    for w, r in zip(pool, raw):
        n = normalize(r)
        if n:
            auto[w] = n
        else:
            skipped += 1

    plain = lambda x: x.replace('ˈ', '').replace('ˌ', '')
    hw = list(hand)
    esp = dict(zip(hw, phonemize(hw, language='nl', backend='espeak', strip=True, with_stress=True)))
    diff = 0
    for w in hw:
        e = normalize(esp[w])
        if e is None or plain(e) != plain(hand[w][0]):
            diff += 1
            print(f'{w:18} hand: {hand[w][0]:24} eSpeak: {e}')
    print(f'{len(hand)} handmatig ({diff} verschillen met eSpeak), {len(auto)} automatisch, {skipped} overgeslagen')

    data = {'h': {w: [v[0], v[1], v[2]] for w, v in hand.items()}, 'a': auto}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'-> {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
