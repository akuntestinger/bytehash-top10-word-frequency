# bytehash-top10-word-frequency

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/akuntestinger/bytehash-top10-word-frequency/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/akuntestinger/bytehash-top10-word-frequency/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Byte-scan top-10 word frequency in Node: one pass over the input buffer, a
custom open-addressing hash table with exact byte comparison (no string
allocated per occurrence), then threshold + insertion selection of the ten
most frequent words, ties broken lexicographically.

## How it works

- Reads the single `/input/<id>.in` file (or `$MAKEFUN_INPUT_DIR`) as one
  Buffer and scans bytes: a word is a run of `a`–`z`, everything else is
  whitespace.
- Each word is hashed (multiply-31) while scanning and counted in an
  open-addressing table stored in typed arrays, keyed by the word's first
  occurrence offset and length. A hash hit is always confirmed by comparing
  the full word bytes — native `Buffer.compare` for words over 24 letters —
  so 32-bit hash collisions never merge different words. Counts are 32-bit,
  and `constructor` is just another word.
- Table capacity is tiered by input size and grows by rehashing past 0.7
  load, so distinct-heavy and long-word inputs both stay fast.
- Selection takes the 10th-highest count as a threshold, then runs an
  insertion top-10 over the candidates ordered by count descending, then
  word bytes ascending (a prefix word first), which resolves ties at the
  10th place exactly. Fewer than ten distinct words outputs all of them.
- Writes `<word> <count>` lines to `/output/<id>.out`
  (or `$MAKEFUN_OUTPUT_DIR`).

Benchmarked locally against a latin1 + `Map` reference, regex split/match,
numeric-encoded keys, and a short-word direct-array hybrid on the public
practice input plus synthetic inputs mimicking the hidden profiles
(distinct-heavy, all-tied, few-distinct, short-word, and long-word): the
byte-hash table had the lowest total time, roughly 2× the Map hybrid.

## Run it

```sh
node main.ts
```

Reads `/input/<id>.in` and writes `/output/<id>.out`; set
`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` to run it elsewhere. Node.js 22,
standard library only.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
