# Extension c: Cutoff sweep

A table shows how your ten score at five floors, and your floor is the one your own cases support.

E1: `npm run sweep` prints, for the floors 0.25, 0.30, 0.35, 0.40 and 0.45, the passes, the good questions with no match and the wrong posts. `FLOOR` is the best row, and `npm run score ai` writes the new row.
E2: A page only the organizer can open shows the same table.
Small version: E1.

## What ships written
In `scripts/sweep.mjs`, above S14:
- `floor` is one of the five.
- `c` is the case, and `scored` is every post with its `sim` for that case's question.
- `passed`, `noMatch` (a good question, and nothing came back) and `wrongPost` (the wrong post came first) start at 0.

## Your part
At S14 score one case at one floor, and add one to the right counter.

## Hints
1. Your own `retrieve(scored, 10, floor)` gives the results. Your own `passes(results, c)` says if they pass.
2. Three endings: it passed, or nothing came back, or the wrong post came first. `if`, `else if`, `else`.

## Check E1
`npm run sweep` prints five rows. Set `FLOOR` in `server/ai/kit.js` to the best row, then `npm run score ai "extension c: the sweep supports 0.35"`, with your number. Your floor is already the best row? Then that's what you found.

## The usual snag
Five equal rows. You used `FLOOR`, so every round did the same thing. Use `floor`, the one this round tries.

Your floor was picked with the ten, so the ten flatter it a little. Say so in your limits. Your five didn't help to pick it. That's why they're the fair test.
