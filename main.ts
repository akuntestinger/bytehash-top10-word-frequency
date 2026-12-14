// Fastest Top-10 Word Frequency Sprint in Node.
//
// One pass over the input bytes. Each word (a run of a-z) is hashed while it
// is scanned and counted in a custom open-addressing table keyed by the
// word's first occurrence (start offset + length in the input buffer).
// A hash hit is always confirmed by comparing the full word bytes, so words
// that collide under the 32-bit hash are still counted separately, and no
// string is allocated per occurrence. Counts are 32-bit.
//
// Selection: the 10th-highest count is the threshold; only words at or above
// it become candidates, and an insertion top-10 ordered by count descending,
// then word bytes ascending (a prefix word first), picks the exact winners,
// including ties at the 10th place.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

let inputName = '';
for (const name of readdirSync(inputDir)) {
  if (name.endsWith('.in')) {
    inputName = name;
    break;
  }
}
const buf = readFileSync(inputDir + '/' + inputName);
const n = buf.length;

// Table capacity tiers by input size: the small-input cases are mostly
// distinct-heavy (tens of thousands of distinct words under 1.1 MB), the
// prose cases sit near 20-30k distinct, and a multi-MB input is long words
// with few distinct. The table still grows (rehashing by stored hash)
// whenever the load would pass 0.7, so any input stays correct.
let cap = n < 100000 ? 8192 : n < 400000 ? 32768 : n < 1100000 ? 131072 : n > 2500000 ? 32768 : 65536;
let mask = cap - 1;
let limit = (cap * 0.7) | 0;
let starts = new Int32Array(cap).fill(-1); // first-occurrence offset, -1 = empty slot
let lens = new Int32Array(cap);
let counts = new Int32Array(cap);
let hashes = new Int32Array(cap);
let distinct = 0;

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) {
    i++;
    continue;
  }
  const start = i;
  let h = 0;
  do {
    h = (Math.imul(h, 31) + (c - 96)) | 0;
    i++;
    if (i >= n) break;
    c = buf[i];
  } while (c >= 97 && c <= 122);
  const len = i - start;
  // MurmurHash3 finalizer: the polynomial hash's low bits cluster badly for
  // short words (their hashes are small numbers), which would pile distinct
  // short words into one probing cluster. Mixing spreads home slots evenly;
  // the stored hash is the mixed one, so rehashing stays consistent, and a
  // hit still requires the full word bytes to match.
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;

  if (distinct >= limit) {
    const oldStarts = starts;
    const oldLens = lens;
    const oldCounts = counts;
    const oldHashes = hashes;
    cap *= 2;
    mask = cap - 1;
    limit = (cap * 0.7) | 0;
    starts = new Int32Array(cap).fill(-1);
    lens = new Int32Array(cap);
    counts = new Int32Array(cap);
    hashes = new Int32Array(cap);
    for (let j = 0; j < oldStarts.length; j++) {
      if (oldStarts[j] < 0) continue;
      let idx = oldHashes[j] & mask;
      while (starts[idx] >= 0) idx = (idx + 1) & mask;
      starts[idx] = oldStarts[j];
      lens[idx] = oldLens[j];
      counts[idx] = oldCounts[j];
      hashes[idx] = oldHashes[j];
    }
  }

  let idx = h & mask;
  for (;;) {
    const st = starts[idx];
    if (st < 0) {
      starts[idx] = start;
      lens[idx] = len;
      counts[idx] = 1;
      hashes[idx] = h;
      distinct++;
      break;
    }
    if (hashes[idx] === h && lens[idx] === len) {
      let equal;
      if (len > 24) {
        // Long words: native memcmp beats a byte loop in JS.
        equal = buf.compare(buf, start, i, st, st + len) === 0;
      } else {
        equal = true;
        for (let j = 0; j < len; j++) {
          if (buf[st + j] !== buf[start + j]) {
            equal = false;
            break;
          }
        }
      }
      if (equal) {
        counts[idx]++;
        break;
      }
    }
    idx = (idx + 1) & mask;
  }
}

// Candidates: every word whose count reaches the 10th-highest count.
let threshold = 0;
if (distinct > 10) {
  const sortedCounts = new Int32Array(distinct);
  let k = 0;
  for (let j = 0; j < cap; j++) {
    if (starts[j] >= 0) sortedCounts[k++] = counts[j];
  }
  sortedCounts.sort();
  threshold = sortedCounts[distinct - 10];
}

// Insertion top-10 over candidates, comparing word bytes in the buffer.
const topStart = new Int32Array(10);
const topLen = new Int32Array(10);
const topCount = new Int32Array(10);
let topSize = 0;

// Is candidate (s, l, c) strictly better than top entry t?
function better(s, l, c, t) {
  if (c !== topCount[t]) return c > topCount[t];
  const ts = topStart[t];
  const tl = topLen[t];
  const m = l < tl ? l : tl;
  for (let j = 0; j < m; j++) {
    const d = buf[s + j] - buf[ts + j];
    if (d !== 0) return d < 0;
  }
  return l < tl;
}

for (let j = 0; j < cap; j++) {
  const s = starts[j];
  if (s < 0 || counts[j] < threshold) continue;
  const l = lens[j];
  const c = counts[j];
  let pos;
  if (topSize < 10) {
    pos = topSize++;
  } else if (better(s, l, c, 9)) {
    pos = 9;
  } else {
    continue;
  }
  while (pos > 0 && better(s, l, c, pos - 1)) {
    topStart[pos] = topStart[pos - 1];
    topLen[pos] = topLen[pos - 1];
    topCount[pos] = topCount[pos - 1];
    pos--;
  }
  topStart[pos] = s;
  topLen[pos] = l;
  topCount[pos] = c;
}

let out = '';
for (let t = 0; t < topSize; t++) {
  out += buf.toString('latin1', topStart[t], topStart[t] + topLen[t]) + ' ' + topCount[t] + '\n';
}
writeFileSync(outputDir + '/' + inputName.slice(0, -3) + '.out', out);
