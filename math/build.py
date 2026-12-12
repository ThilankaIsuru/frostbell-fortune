"""Frostbell Fortune math compiler (v2).

Streams every book from model.js (via generate.cjs), writes Stake Engine publish files
(index.json, <mode>.jsonl.zst, <mode>.csv), and derives exact integer selection weights.

Weighting, in order:
  1. class prior  - base: natural non-trigger books, free-spin trigger books (natural + conditional),
                    and the constructed cap book; buy modes: every book equal (as supplied).
  2. tail prior   - books paying >= tailThresholdInModeCosts x cost get tailRelativeWeight (as supplied).
  3. RTP tilt     - books below / above the target return are scaled by two constants so that the
                    weighted return equals targetPercent (as supplied, now with a float target).
  4. integers     - weights are scaled to sum ~2^52 and rounded; the exact rational RTP of the
                    published integers is what report.json states as exactRTP.
Every weight is one of a handful of values per mode; game/lookup.json stores that table plus one
tag byte per book so the practice edition samples the identical distribution.
"""
import base64, csv, io, json, math, random, statistics, subprocess, sys, hashlib
from collections import Counter, defaultdict
from fractions import Fraction
from itertools import accumulate
from pathlib import Path
import zstandard

D = Path(__file__).resolve().parent
ROOT = D.parent
C = json.loads((D / 'config.json').read_text())
pub = D / 'publish'; pub.mkdir(exist_ok=True)
SIMS = int(sys.argv[1]) if len(sys.argv) > 1 else 1_000_000
target_frac = Fraction(str(C['targetPercent'])) / 100
report, lookups, scenarios, index = {}, {}, {}, []
SCALE = 2 ** 52
if '--ante-only' in sys.argv:
    def read(name): return {k:v for k,v in json.loads((D/name).read_text()).items() if k!='ante'}
    report,lookups,scenarios=map(read,['report.json','lookup.json','review-events.json'])
    index=[m for m in json.loads((pub/'index.json').read_text())['modes'] if m['name']!='ante']


for mode, (cost, _spins, _meter, natural) in C['modes'].items():
    if mode!='ante' and '--ante-only' in sys.argv: continue
    extra = C.get('triggerBooks', {}).get(mode, 0)
    n = natural + extra
    att_file = D / f'.attempts_{mode}.json'
    gen = None if mode=='ante' else subprocess.Popen(['node', str(D / 'generate.cjs'), mode, str(att_file)], stdout=subprocess.PIPE)
    payouts, info = [], []   # info: (trigger, cells Counter, winning-spin multipliers Counter, flags)
    sha = hashlib.sha256()
    examples = {}
    with (pub / f'{mode}.jsonl.zst').open('wb') as out, zstandard.ZstdCompressor(level=9).stream_writer(out) as stream:
        import io
        lines=gen.stdout if gen else io.BufferedReader(zstandard.ZstdDecompressor().stream_reader((pub/'base.jsonl.zst').open('rb')))
        for line in lines:
            stream.write(line)
            if len(payouts) < natural: sha.update(line)
            b = json.loads(line); p = b['payoutMultiplier']; payouts.append(p)
            cells = Counter(); mults = Counter(); trig = bought = False; wins = 0; retrig = 0; orn = False; spins = 0
            for e in b['events']:
                t = e['type']
                if t == 'reveal':
                    for col in e['board']:
                        for s in col: cells[min(s, 1000)] += 1
                elif t == 'spinWin':
                    mults[e['multiplier']] += 1; orn |= e['multiplier'] > 1
                elif t == 'freeSpinTrigger':
                    trig |= not e['bought']; bought |= e['bought']
                elif t == 'win': wins += 1
                elif t == 'freeSpinRetrigger': retrig += 1
                elif t == 'spinStart' and e['mode'] == 'free': spins += 1
            info.append((trig, cells, mults, retrig, spins))
            i = b['id']
            for key, ok in [('loss', p == 0), ('win', 0 < p < 2 * cost * 100), ('large', p >= 20 * cost * 100 and p < C['cap'] * 100),
                            ('cap', p == C['cap'] * 100), ('feature', trig or bought), ('retrigger', retrig > 0),
                            ('cascade', not (trig or bought) and wins >= 2 and orn and 0 < p < 10 * cost * 100),
                            ('multiplier', orn and not (trig or bought)), ('conditionalTrigger', i > natural)]:
                if ok: examples.setdefault(key, i)
    assert (not gen or gen.wait() == 0) and len(payouts) == n, mode
    if gen:
        att = json.loads(att_file.read_text()); att_file.unlink()
    else:
        att={'attempts':report['base']['triggerEstimate']['conditionalAttempts']}
    cap_id = natural

    # 1. class priors
    prior = [Fraction(1)] * n; classes = [0] * n
    p_trigger = None
    if extra and mode!="ante":
        nat_trials = natural - 1                                   # constructed cap book excluded
        nat_trig = sum(1 for i in range(natural) if info[i][0] and i + 1 != cap_id)
        p_trigger = Fraction(nat_trig + extra, nat_trials + att['attempts'])
        p_cap = Fraction(str(C['capProbability'][mode]))
        trig_ids = [i for i in range(n) if info[i][0] and i + 1 != cap_id]
        rest_ids = [i for i in range(natural) if not info[i][0] and i + 1 != cap_id]
        assert len(trig_ids) == nat_trig + extra
        for i in trig_ids: prior[i] = p_trigger / len(trig_ids); classes[i] = 1
        for i in rest_ids: prior[i] = (1 - p_trigger - p_cap) / len(rest_ids); classes[i] = 0
        prior[cap_id - 1] = p_cap; classes[cap_id - 1] = 2
    # 2. tail prior
    thr = cost * 100 * C['volatility']['tailThresholdInModeCosts']
    tail = [p >= thr for p in payouts]
    pri = [prior[i] * (C['volatility']['tailRelativeWeight'] if tail[i] else 1) for i in range(n)]
    # 3. RTP tilt (exact rationals)
    t = target_frac * cost * 100
    low = sum(w * (t - p) for p, w in zip(payouts, pri) if p < t)
    high = sum(w * (p - t) for p, w in zip(payouts, pri) if p >= t)
    side = [int(p >= t) for p in payouts]
    tilted = [w * (high if s == 0 else low) for w, s in zip(pri, side)]
    tot = sum(tilted)
    # 4. integer weights, one value per (class, tail, side) tag
    tag_of = [classes[i] * 4 + int(tail[i]) * 2 + side[i] for i in range(n)]
    if mode == 'ante':
        # Keep conditional bonuses and the cap at their original within-class proportions.
        # Scale trigger probability first, solve ordinary positive mass for RTP,
        # and assign residual mass to losing events. Integerize by shared tag below.
        bw=[int(row[1]) for row in csv.reader((pub/'base.csv').open())]
        tags0=base64.b64decode(lookups['base']['tags'])
        assert len(bw)==len(tags0)==n
        groups=[0 if not x else 1 if item[0] else 2 if x==100*C['cap'] else 3 for x,item in zip(payouts,info)]
        total0=sum(bw)
        mass=[sum(w for w,g in zip(bw,groups) if g==k) for k in range(4)]
        paid=[sum(w*x for w,x,g in zip(bw,payouts,groups) if g==k) for k in range(4)]
        factor=C['anteChanceFactor']
        scale=[None,Fraction(factor),Fraction(1),None]
        scale[3]=(t*total0-factor*paid[1]-paid[2])/paid[3]
        scale[0]=(total0-factor*mass[1]-mass[2]-scale[3]*mass[3])/mass[0]
        assert min(scale)>0
        tag_of=[g*16+tag for g,tag in zip(groups,tags0)]
        tilted=[w*scale[g] for w,g in zip(bw,groups)]
        tot=sum(tilted)
        p_trigger=Fraction(mass[1],total0)
    table = {}
    for i in range(n):
        v = round(tilted[i] / tot * SCALE)
        assert v > 0
        assert table.setdefault(tag_of[i], v) == v
    weights = [table[g] for g in tag_of]
    W = sum(weights); assert W < 2 ** 53
    exact = Fraction(sum(w * p for w, p in zip(weights, payouts)), W * cost * 100)
    assert abs(exact - target_frac) < Fraction(1, 10 ** 9), float(exact)

    with (pub / f'{mode}.csv').open('w', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows(zip(range(1, n + 1), weights, payouts))
    index.append(dict(name=mode, cost=cost, events=f'{mode}.jsonl.zst', weights=f'{mode}.csv'))
    tags = bytes(tag_of)
    lookups[mode] = dict(size=n, natural=natural, tags=base64.b64encode(tags).decode(), table={str(k): v for k, v in sorted(table.items())}, examples=examples)
    scenarios[mode] = examples

    # statistics
    q = [w / W for w in weights]; v = [p / 100 for p in payouts]            # v in base-bet multiples
    mu = sum(a * b for a, b in zip(q, v))
    sd = math.sqrt(sum(a * (x / cost - mu / cost) ** 2 for a, x in zip(q, v)))
    cells = Counter(); mults = Counter()
    for a, (trig, c, m, _, _) in zip(q, info):
        for k, c2 in c.items(): cells[k] += a * c2
        for k, c2 in m.items(): mults[k] += a * c2
    cs = sum(cells.values()); ms = sum(mults.values())
    srt = sorted(zip(v, q), reverse=True); mass = acc = 0.0
    for x, a in srt:
        take = min(a, 0.001 - mass)
        if take <= 0: break
        acc += x * take; mass += take
    cvar = acc / 0.001
    bands = [0, 1e-9, 0.5, 1, 2, 5, 10, 20, 50, 100, 250, 500, 1000, 2000, 3000, 4000, 5000, 5000.0001]
    ranges = []
    for a_, b_ in zip(bands, bands[1:]):
        pr = sum(a for x, a in zip(v, q) if a_ <= x < b_)
        cnt = sum(1 for x, w in zip(v, weights) if a_ <= x < b_)
        label = 'loss (0x)' if a_ == 0 else ('max win (5,000x)' if a_ == 5000 else f'{a_:g}x to <{b_:g}x')
        ranges.append(dict(range_base_bets=label, probability=pr, one_in=(1 / pr if pr else None), books=cnt))
    rng = random.Random(411 + cost)
    sim = rng.choices(range(n), cum_weights=list(accumulate(weights)), k=SIMS)
    sim_v = [v[i] / cost for i in sim]
    max_v = max(v); p_max = sum(a for x, a in zip(v, q) if x == max_v)
    fs = [(a, s) for a, (trig, c, m, r, s) in zip(q, info) if trig]
    report[mode] = dict(
        books=n, naturalBooks=natural, conditionalTriggerBooks=extra, cost=cost,
        exactRTP=f'{exact.numerator}/{exact.denominator}', exactRTPPercent=float(exact) * 100,
        volatility_standardDeviationPerModeCost=sd,
        hitRate=sum(a for a, x in zip(q, v) if x > 0),
        freeSpinEntryProbability=(sum(a for a, (trig, *_r) in zip(q, info) if trig) if mode in ('base','ante') else 1.0),
        freeSpinTriggerPriorEstimate=(float(p_trigger) if p_trigger is not None else None),
        triggerEstimate=(dict(naturalTrials=natural - 1, naturalTriggers=sum(1 for i in range(natural) if info[i][0]), conditionalBooks=extra, conditionalAttempts=att['attempts']) if extra else None),
        retriggerRatePerRound=sum(a for a, (trig, c, m, r, s) in zip(q, info) if r > 0) / max(1e-300, sum(a for a, (trig, c, m, r, s) in zip(q, info) if s > 0)) if any(i[4] for i in info) else None,
        averageFreeSpinsPlayed=(sum(a * s for a, (trig, c, m, r, s) in zip(q, info) if s) / sum(a for a, (trig, c, m, r, s) in zip(q, info) if s)) if any(i[4] for i in info) else None,
        maxWinBaseBets=max_v, maxWinProbability=p_max, maxWinOneIn=1 / p_max,
        tailProbability={f'>={k}x': sum(a for x, a in zip(v, q) if x >= k) for k in (1000, 2000, 5000, 10000)},
        expectedTailLiability_over40xCost=sum(a * x for a, x in zip(q, v) if x > 40 * cost) / cost,
        expectedTailLiability_over10000x=sum(a * x for a, x in zip(q, v) if x > 10000) / cost,
        cvar_top0_1pct_perModeCost=cvar / cost, cvar_top0_1pct_baseBets=cvar,
        nonZeroWeightBooks=sum(1 for w in weights if w > 0), nonZeroPayoutBooks=sum(1 for p in payouts if p > 0),
        mostLikelySingleBookProbability=max(q),
        winRanges=ranges,
        revealCellProbabilities={str(k): cells[k] / cs for k in sorted(cells)},
        winningSpinMultiplierDistribution={str(k): mults[k] / ms for k in sorted(mults)},
        simulation=dict(method='weighted draws of published books (what the RGS does)', rounds=SIMS, seed=411 + cost,
                        rtp=statistics.fmean(sim_v), standardError=sd / math.sqrt(SIMS),
                        hitRate=sum(1 for x in sim_v if x > 0) / SIMS, maxObserved=max(sim_v) * cost),
        naturalBooksSha256=sha.hexdigest(),
    )
    if mode=='ante':
        ratio=report[mode]['freeSpinEntryProbability']/report['base']['freeSpinEntryProbability']
        assert abs(ratio-C['anteChanceFactor'])<1e-6
        print('Bonus entry ratio',ratio,flush=True)
    print(mode, n, 'exact', float(exact), 'sim', report[mode]['simulation']['rtp'], 'sd', sd, flush=True)

for path, obj in [(pub / 'index.json', dict(modes=index)), (D / 'report.json', report), (D / 'review-events.json', scenarios), (D / 'lookup.json', lookups)]:
    path.write_text(json.dumps(obj, indent=2))
