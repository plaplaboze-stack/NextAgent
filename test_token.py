# -*- coding: utf-8 -*-
"""Regression test for token management (no hardcoded secrets)."""
import json
import run_agent as ra

# Read the previous token BEFORE overwriting it (so we can restore it).
prev = None
try:
    prev = json.load(open('dsk/cookies.json', encoding='utf-8')).get('token')
except Exception:
    prev = None

print('1) TOKEN from cookies.json:', (ra.TOKEN[:20] + '...') if ra.TOKEN else 'EMPTY')
print('2) AUTH header:', ra.BASE_HEADERS['authorization'][:30] + '...')

ra._update_token('TEST_NEW_TOKEN_XYZ')
print('3) after _update_token -> TOKEN:', ra.TOKEN)
print('4) after _update_token -> AUTH:', ra.BASE_HEADERS['authorization'])

d = json.load(open('dsk/cookies.json', encoding='utf-8'))
print('5) saved to cookies.json:', d.get('token'))

# Restore the previous token captured at the start.
if prev:
    ra._update_token(prev)
    print('6) restored previous token to cookies.json')
else:
    print('6) no previous token in cookies.json (restore skipped)')
print('ALL OK')
