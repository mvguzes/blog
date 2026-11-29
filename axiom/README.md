# axiom

A small deduction game that runs as one HTML page. A hidden rule sorts
every string over the letters a, b, c (up to length 8, 9,841 strings)
into accept or reject. You probe strings to see the answers, then
build the rule you think it is. Your rule has to match the hidden one
on the whole domain exactly. A wrong guess always hands you a
counterexample for free, so guessing is how you learn, not a
punishment.

**Play: https://therealalexxx.github.io/axiom/**

Works on phone and desktop. No install, no server, no network.

Scoring: 1 point per probe, 2 per wrong guess, lower is better. The
same seed always redeals the same rule, so you can replay a game or
share it by sharing its seed.

Tiers: 1 is a single test (like "starts with b"). 2 combines two
tests. 3 nests them with not.

## Design notes

- Rule family: the same lineage as Zendo and Bulls and Cows. The
  domain here is formal languages, not colored pyramids or digits.
  No originality claim.
- Correctness by exact enumeration: rule equivalence, counterexamples,
  and generation filters are checked against the whole bounded domain,
  never sampled.
- The generator rejects rules that accept almost everything or almost
  nothing, that give one answer on all short strings, that nearly
  duplicate another rule, or that secretly equal a lower tier's rule.
- Difficulty, measured with a greedy elimination solver over a fixed
  candidate pool: tier 1 takes about 6 probes, tier 2 about 12, tier 3
  about 12. Those numbers are one solver on one pool, a measuring
  stick, not a proof about human play.
- Determinism: the generation digest (30 games) is identical in Node
  and in headless Chrome. That is the scope of the determinism claim:
  these two runtimes, not "any browser".

## Layout

- `axiom/` - Python reference implementation: rule language, exact
  enumeration over the domain, generator and filters, solver, tests.
- `axiom/web/` - browser game source (`template.html`, `engine.js`,
  `ui.js`) and `build.py`, which inlines them into the single file
  `axiom/web/axiom.html`. `index.html` at the repo root is that same
  build, served by GitHub Pages.
- `axiom/qa/` - cross-checks: JS/Python parity over 900 rules and 500
  counterexample pairs, determinism digests in Node and Chrome, an
  idle-warmup race regression, and 17 end-to-end UI checks in headless
  Chrome. See `axiom/qa/README.md`.

## Development

- Run the Python tests (17): `python3 -m unittest axiom.test_axiom`
- Rebuild the page: `python3 axiom/web/build.py`
  (output is byte-identical to `index.html`)
- Run the QA harness: see `axiom/qa/README.md` (Node required; the
  browser checks also need Chrome and puppeteer-core)

## Not tested

- Browsers other than current Chrome.
- Screen readers and accessibility tooling.
