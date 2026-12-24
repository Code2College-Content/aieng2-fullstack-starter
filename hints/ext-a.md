# Extension a: Best of both

A third search mode mixes the two you have. A post ranks higher when it's close in meaning and also holds the words typed.

E1: `GET /api/search?mode=blend` ranks by similarity, with 0.15 more for a post keyword search also found. The floor stays, and `npm run score blend` writes its row.
E2: The page's switch has a third button, Best of both, and each result says why it matched.
Small version: E1.

## What ships written
In `server/ai/search.js`, above S14:
- `kept` is the list of posts over the floor. Each `p` in it has `p.id` and `p.sim`.
- `wordIds.has(p.id)` is true when keyword search found that post too. In Meaning `wordIds` is empty, so your lines change nothing there.

## Your part
1. In `server/ai/kit.js` put `"blend"` on the list at the top of guard.
2. At S14 in `server/ai/search.js` walk through `kept`, and give 0.15 more to each post keyword search also found.

## Hints
1. A loop over `kept` with one `if` inside is enough: `for (const p of kept) { }`.
2. The question for the `if` is `wordIds.has(p.id)`. What changes is `p.sim`.

## Check E1
`npm run try GET "/api/search?mode=blend&q=printer offline"` (b chess openings, c bake sale setup). The first match is 0.15 higher than in Meaning. Then `npm run score blend "extension a"` writes a row.

## Check E2
On the Search page press Best of both. Each result says matched by meaning, or by meaning and your words.

## The usual snag
It says search by meaning isn't available. A line of yours stops with an error, and the fallback from session 11 hides it. Type `npm run score blend dry` and read the words after got.
