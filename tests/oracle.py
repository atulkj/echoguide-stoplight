"""Independent oracle for every printed cut-off.

Re-reads each typed row's *printed text* (or its documented "read as" text) with its own parser,
written separately from calc/refdata.py and calc/classify.js, and generates test values on and
around every number in it: just below, exactly on, just above, and half a printed step either side.
The expected grade comes from this file alone; tests/bands.test.js compares the calculator with it.

Usage: python3 -I tests/oracle.py   (writes tests/generated/band_cases.json)
"""
import json, os, re
from decimal import Decimal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = json.load(open(os.path.join(ROOT, "calc", "reference.json")))

NUM = r"\d+(?:\.\d+)?"

def interval(text):
    """Printed cell -> list of (op, Decimal) constraints. Accepts '1.0–1.5', '0.3-0.6', '30 - 59', '≥0.3 to <0.7',
    '>2.6 to ≤2.9', '≤1.7 to ≥1.3', '< 30', '1.2-0.91' (any order). Ignores words around the numbers."""
    t = text.replace("–", "-").replace("−", "-").replace(" ", " ")
    t = re.sub(r"(?<=\d)\s*-\s*(?=\d)", " RANGE ", t)          # numeric ranges
    toks = re.findall(r"RANGE|[<>≤≥]|" + NUM, t)
    out, i, pending = [], 0, None
    nums = []
    while i < len(toks):
        tok = toks[i]
        if tok in "<>≤≥":
            pending = tok
        elif tok == "RANGE":
            pass
        else:
            nums.append((pending, Decimal(tok))); pending = None
        i += 1
    if "RANGE" in toks and all(op is None for op, _ in nums) and len(nums) == 2:
        a, b = sorted(n for _, n in nums)
        return [(">=", a), ("<=", b)]
    m = {"<": "<", ">": ">", "≤": "<=", "≥": ">="}
    cons = [(m[op], n) for op, n in nums if op]
    if len(cons) != len(nums) or not cons:
        raise ValueError(f"oracle can't read {text!r}")
    return cons

def holds(cons, x):
    return all({"<": x < v, "<=": x <= v, ">": x > v, ">=": x >= v}[op] for op, v in cons)

def decimals(cells):
    return max((-n.as_tuple().exponent if n.as_tuple().exponent < 0 else 0) for c in cells for _, n in c)

def quantize(x, d):
    q = Decimal(1).scaleb(-d)
    return x.quantize(q, rounding="ROUND_HALF_UP")

def rows():
    for t in REF["tables"]:
        for r in t["rows"]:
            if "id" not in r or r.get("pattern"): continue
            for key, bands in r["bands"].items():
                yield f"{t['id']}.{r['id']}", r, key, bands
    for v in REF["valves"]:
        for r in v.get("rows", []):
            for key, bands in r["bands"].items():
                yield f"valve.{v['id']}.{r['id']}", r, key, bands

def expected(cells, grades, x, prec, only, explicit=False, texts=None):
    hits = [g for c, g in zip(cells, grades) if holds(c, x)]
    step = Decimal(1).scaleb(-prec) if prec is not None else None
    if not hits and prec is not None:
        # Dec 13: a value between two printed ranges that are one printed step apart is on the boundary of both, not rounded
        # (only cells printed as plain ranges, "35–41": cells printed with signs, "≥35 to ≤49", keep their rounding)
        rng = [bool(re.fullmatch(r"\s*%s\s*[-–]\s*%s\s*" % (NUM, NUM), t)) for t in texts]
        ups = [(max(v for op, v in c if op in ("<", "<=")), g, k) for (c, g, k) in zip(cells, grades, rng) if any(op in ("<", "<=") for op, _ in c)]
        los = [(min(v for op, v in c if op in (">", ">=")), g, k) for (c, g, k) in zip(cells, grades, rng) if any(op in (">", ">=") for op, _ in c)]
        below = sorted([u for u in ups if u[0] < x], reverse=True)
        above = sorted([l for l in los if l[0] > x])
        if below and above and above[0][0] - below[0][0] <= step and below[0][2] and above[0][2]:
            hits = [below[0][1], above[0][1]]
        else:
            # the outer edge of the printed table: rounded to the printed precision, as before
            hits = [g for c, g in zip(cells, grades) if holds(c, quantize(x, prec))]
    elif len(hits) == 1 and prec is not None and not explicit:
        # a one-sided cell (">48", "<30") printed beside whole-step ranges begins at the next printed step (Dec 2 reading),
        # so a value between the neighbouring range's end and that step is on the boundary of the two (Dec 13)
        cell = cells[grades.index(hits[0])]
        if len(cell) == 1:
            op, n = cell[0]
            if op == ">" and x < n + step:
                nb = [g for c, g in zip(cells, grades) if ("<=", n) in c]
            elif op == "<" and x > n - step:
                nb = [g for c, g in zip(cells, grades) if (">=", n) in c]
            else:
                nb = []
            if nb: hits = [hits[0], nb[0]]
    if len(hits) == 1: return {"status": "graded", "grades": hits}
    if len(hits) > 1: return {"status": "boundary", "grades": sorted(hits)}
    if only: return {"status": "outside", "grades": []}
    return {"status": "ungraded", "grades": []}      # below / above / gap

def main():
    cases = []
    for name, r, key, bands in rows():
        texts = [b.get("read_as") or b["printed"] for b in bands]
        cells = [interval(tx) for tx in texts]
        grades = [b["grade"] for b in bands]
        explicit = r.get("precision")
        ranged = any(re.search(r"\d\s*[-–]\s*\d", tx) for tx in texts)
        prec = explicit if explicit is not None else (decimals(cells) if ranged else None)
        step = Decimal(1).scaleb(-decimals(cells))
        pts = set()
        for c in cells:
            for _, n in c:
                for d in (-step, -step / 2, Decimal(0), step / 2, step):
                    if n + d >= 0: pts.add(n + d)
        for x in sorted(pts):
            e = expected(cells, grades, x, prec, r.get("only"), explicit is not None, texts)
            cases.append({"row": name, "id": r["id"], "key": key, "x": float(x), **e})
    os.makedirs(os.path.join(ROOT, "tests", "generated"), exist_ok=True)
    json.dump(cases, open(os.path.join(ROOT, "tests", "generated", "band_cases.json"), "w"), indent=0)
    print(f"oracle: {len(cases)} cut-off cases from {len({c['row'] + c['key'] for c in cases})} printed rows")

if __name__ == "__main__":
    main()
