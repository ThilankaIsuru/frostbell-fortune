"""Independent math verification (does not import model.js or build.py logic).

For every published book of every mode:
  * reconstructs the round from the distributed boards and refills with an independent Python
    implementation of the rules and checks every event value and the final payout;
  * checks CSV id / weight / payout against the book and the practice lookup table;
Then per mode: exact rational RTP from the integer weights, Stake critical tests, cap reached,
and that the first `natural` books are byte-identical to the books shipped in the supplied ZIP
(when the original ZIP extraction is available, path in argv[1]).
"""
import base64, csv, hashlib, io, json, sys
from collections import Counter
from fractions import Fraction
from itertools import zip_longest
from pathlib import Path
import zstandard

root = Path(__file__).resolve().parents[1]; pub = root / 'math/publish'
if not (pub / 'index.json').exists(): pub = root / 'dist/studio/math'
cfg = json.loads((root / 'math/config.json').read_text()); pays = list(cfg['pay'].values())
lookup = json.loads((root / 'math/lookup.json').read_text())
orig = Path(sys.argv[1]) if len(sys.argv) > 1 else None
CAP = cfg['cap'] * 100
idx = json.loads((pub / 'index.json').read_text())
assert set(idx) == {'modes'} and [m['name'] for m in idx['modes']] == list(cfg['modes'])
results = {}; frequencies={}
for mode in idx['modes']:
    name, cost = mode['name'], mode['cost']; assert set(mode) == {'name', 'cost', 'events', 'weights'}
    rows = list(csv.reader((pub / mode['weights']).open()))
    lk = lookup[name]; tags = base64.b64decode(lk['tags']); table = {int(k): v for k, v in lk['table'].items()}
    assert len(rows) == len(tags) == lk['size']
    books = io.BufferedReader(zstandard.ZstdDecompressor().stream_reader((pub / mode['events']).open('rb')))
    T = W = R = 0; peak = 0; sha = hashlib.sha256(); conditional_ok = 0
    for i, (line, row, tag) in enumerate(zip_longest(books, rows, tags), 1):
        b = json.loads(line); rid, w, p = map(int, row)
        assert rid == i == b['id'] and w > 0 and w == table[tag] and set(b) == {'id', 'events', 'payoutMultiplier'}
        if i <= lk['natural']: sha.update(line)
        bank = cfg['modes'][name][2]; total = left = free_count = 0; board = None; free = False; triggered = False
        for j, e in enumerate(b['events']):
            t = e['type']; assert j == e['index']
            if t == 'freeSpinTrigger':
                if e['bought']: assert name not in ('base','ante') and j == 0 and e['spins'] == cfg['modes'][name][1]
                else: assert sum(col.count(9) for col in board) >= 4 and e['spins'] == 15 and e['scatterPay'] == min(3, (CAP - total) / 100); triggered = True
                left = e['spins']; total += round(e['scatterPay'] * 100)
            elif t == 'spinStart':
                free = e['mode'] == 'free'; raw = 0
                if free: assert left > 0; left -= 1; free_count += 1
                assert e['left'] == left and e['spin'] == free_count
            elif t == 'reveal':
                board = e['board']; assert len(board) == 6 and all(len(c) == 5 for c in board)
                assert all(s in range(10) or (s - 1000) in cfg['ornaments'] for c in board for s in c)
            elif t == 'win':
                counts = Counter(v for col in board for v in col)
                wins = [[s, counts[s], pays[s][int(counts[s] >= 10) + int(counts[s] >= 12)]] for s in range(9) if counts[s] >= 8]
                assert wins == e['clusters'] and e['tumble'] >= 1; raw += round(e['amount'] * 100)
                assert round(e['amount'] * 100) == sum(round(v * 100) for _, _, v in wins)
                gone = {s for s, _, _ in wins}
            elif t == 'tumble':
                assert len(e['new']) == 6
                kept = [[x for x in col if x not in gone] for col in board]
                assert all(len(n) == 5 - len(k) for n, k in zip(e['new'], kept))
                board = [n + k for n, k in zip(e['new'], kept)]
            elif t == 'spinWin':
                counts = Counter(v for col in board for v in col)
                assert all(counts[s] < 8 for s in range(9))
                mul = sum((k - 1000) * n for k, n in counts.items() if k >= 1000)
                if free: bank += mul
                m = max(1, bank if free else mul)
                amt = min(raw * m, CAP - total)
                assert m == e['multiplier'] and amt == round(e['amount'] * 100) and raw == round(e['raw'] * 100)
                total += amt; assert round(e['fsTotal'] * 100) == total
            elif t == 'freeSpinRetrigger':
                assert free and sum(col.count(9) for col in board) >= 3 and e['added'] == 5; left += 5
            elif t == 'finalWin':
                assert j == len(b['events']) - 1 and total == round(e['amount'] * 100) and e['capped'] == (total == CAP)
                assert not left or total == CAP
            else: raise ValueError(t)
        assert total == p == b['payoutMultiplier'] and p <= CAP
        if i > lk['natural']: assert name in ('base','ante') and triggered; conditional_ok += 1
        if triggered: T+=w
        peak = max(peak, p); W += w; R += w * p
    frequencies[name]=Fraction(T,W)
    rtp = Fraction(R, W * cost * 100)
    assert peak == CAP, 'cap not reachable'
    assert Fraction(96, 100) <= rtp <= Fraction(967, 1000), 'Stake RTP band'
    assert W < 2 ** 53
    entry = dict(books=len(rows), rtp=f'{float(rtp) * 100:.10f}%', naturalSha256=sha.hexdigest(), conditionalBooks=conditional_ok)
    if orig:
        o = io.BufferedReader(zstandard.ZstdDecompressor().stream_reader((orig / f'{name}.jsonl.zst').open('rb')))
        osha = hashlib.sha256();
        for line in o: osha.update(line)
        entry['matchesSuppliedBooks'] = osha.hexdigest() == sha.hexdigest()
        assert entry['matchesSuppliedBooks'], f'{name}: natural books differ from the supplied ZIP'
    results[name] = entry
    print(name, json.dumps(entry), flush=True)
ratio=frequencies['ante']/frequencies['base']
assert abs(ratio-5)<1e-6
print('Verified entry ratio',float(ratio))
print('ALL MATH CHECKS PASSED')
