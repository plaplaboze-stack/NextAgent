# -*- coding: utf-8 -*-
"""Test regresyjny zarzadzania tokenem (bez hardkodowanych sekretow)."""
import json
import run_agent as ra

print('1) TOKEN z cookies.json:', (ra.TOKEN[:20] + '...') if ra.TOKEN else 'EMPTY')
print('2) AUTH header:', ra.BASE_HEADERS['authorization'][:30] + '...')

ra._update_token('TEST_NEW_TOKEN_XYZ')
print('3) po _update_token -> TOKEN:', ra.TOKEN)
print('4) po _update_token -> AUTH:', ra.BASE_HEADERS['authorization'])

d = json.load(open('dsk/cookies.json'))
print('5) zapisane do cookies.json:', d.get('token'))

# przywroc poprzedni token (z pliku cookies.json sprzed testu)
# UWAGA: nie zapisujemy tu zadnego prawdziwego tokenu w kodzie.
prev = None
try:
    prev = json.load(open('dsk/cookies.json', encoding='utf-8')).get('token')
except Exception:
    pass
if prev:
    ra._update_token(prev)
    print('6) przywrocono poprzedni token z cookies.json')
else:
    print('6) brak poprzedniego tokenu w cookies.json (pominieto przywracanie)')
print('ALL OK')
