#!/usr/bin/env python3
"""Vergelijkt de voorbeelden met de transcriptie van eSpeak NG (Nederlands).

eSpeak is zelf niet perfect: elk verschil is een signaal om het woord na te kijken, geen bewijs van een fout.

Installatie:  pip install espeakng-loader phonemizer
Gebruik:      python3 tools/check.py
"""
import re
import sys
from pathlib import Path

import espeakng_loader
from phonemizer import phonemize
from phonemizer.backend.espeak.wrapper import EspeakWrapper

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())


def main():
    groups = build.parse()
    items = []
    for g in groups:
        for s in g['sections']:
            for r in s['rows']:
                if not r['chk']:
                    continue
                for t in r['words']:
                    if '/' in t:
                        continue
                    items.append((r, t, build.plain(t)))
    words = sorted({w for _, _, w in items})
    ipa = dict(zip(words, phonemize(words, language='nl', backend='espeak', strip=True)))
    bad = 0
    for r, t, w in items:
        pattern = '|'.join(re.escape(x) for x in r['chk'].split('~'))
        if not re.search(pattern, ipa[w]):
            bad += 1
            print(f"{r['letters']:>8} {r['ipa']:<10} {t:<24} eSpeak: {ipa[w]:<16} verwacht: {r['chk']}")
    print(f'{len(items)} woorden gecontroleerd, {bad} verschillen')


if __name__ == '__main__':
    main()
