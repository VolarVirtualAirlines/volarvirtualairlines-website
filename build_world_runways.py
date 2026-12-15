#!/usr/bin/env python3
"""Gera o inventário mundial de pistas da Volar a partir do OurAirports.

Não confundir com o CSV separado de PREFERÊNCIAS operacionais de pista.
Uso: python build_world_runways.py
"""
import csv
import io
from pathlib import Path
from urllib.request import Request, urlopen

SOURCE = 'https://davidmegginson.github.io/ourairports-data/runways.csv'
DEST = Path(__file__).parent / 'assets/data/runway/volar_runways_world.csv'
FIELDS = ['airport_ident', 'le_ident', 'he_ident', 'le_heading_degT',
          'he_heading_degT', 'length_ft', 'surface', 'closed']


def main():
    request = Request(SOURCE, headers={'User-Agent':'VOLAR-Runway-Inventory/1.12'})
    with urlopen(request, timeout=90) as response:
        text = io.TextIOWrapper(response, encoding='utf-8-sig', newline='')
        reader = csv.DictReader(text)
        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise ValueError(f'Arquivo fonte sem colunas exigidas: {FIELDS}')
        DEST.parent.mkdir(parents=True, exist_ok=True)
        tmp = DEST.with_suffix('.csv.tmp')
        count = 0
        icaos = set()
        with tmp.open('w', encoding='utf-8', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=FIELDS)
            writer.writeheader()
            for row in reader:
                code=(row.get('airport_ident') or '').strip().upper()
                if len(code)!=4 or not code.isalnum():
                    continue
                # Pistas fechadas no inventário comunitário não devem integrar
                # a base de pistas operacionais exibidas ao piloto.
                if (row.get('closed') or '').strip().lower() in ('1','true','yes','y'):
                    continue
                left=(row.get('le_ident') or '').strip().upper()
                right=(row.get('he_ident') or '').strip().upper()
                # Apenas pistas convencionais; helipontos ficam fora da lógica de cabeceira.
                import re
                if not (re.fullmatch(r'(?:0?[1-9]|[12]\d|3[0-6])[LCR]?',left) or
                        re.fullmatch(r'(?:0?[1-9]|[12]\d|3[0-6])[LCR]?',right)):
                    continue
                writer.writerow({k:(row.get(k) or '').strip() for k in FIELDS})
                count += 1
                icaos.add(code)
        tmp.replace(DEST)
    print(f'{DEST}: {count} pistas, {len(icaos)} aeroportos com ICAO de 4 caracteres.')


if __name__ == '__main__':
    main()
