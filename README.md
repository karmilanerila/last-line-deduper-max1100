# Last-Line Deduper: fastest Node 22 dedup

[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![paid places](https://img.shields.io/badge/paid%20places-1-orange)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://img.shields.io/badge/reward-%242.00-green)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the make.fun bounty **Last-Line Deduper: fastest Node 22 dedup**
(paid places: 1, reward: $2.00).

`main.ts` reads the single file in `/input`, keeps the last occurrence of
each distinct line, and writes the deduplicated text to `/output` in order
of last occurrence.

Approach: one reverse byte scan (first sighting from the end is the last
occurrence), direct-address seen tables for lines of length <= 2, and a
custom open-addressing hash table for longer lines with packed-word
equality for short lines and sampled-word hashing plus byte comparison for
long lines. Node.js built-ins only.

Verified locally against the kit examples (byte-exact, including the
practice input) and differential fuzzing against a naive reference.
