## 6. My AI part (session 7)
The job: Find the fixes that answer what a visitor typed.
Goes in: a question, 2 to 200 characters.
Comes out: up to 10 results, best first, each with the fix's id and its similarity, or an empty list.
One example (input, then the output I expect): "my paper won't come out of the machine", then fix 4, Paper jam in the library printer, 0.70
The baseline, in one sentence: Keyword search returns fixes that contain every word I typed, title matches first.

| # | Criterion | How I'll check it | Status |
|---|---|---|---|
| AP1 | When I ask in words the fix doesn't use, the right fix is the first result | npm run try GET "/api/search?mode=meaning&q=my paper won't come out of the machine" and read the first id | |
| AP2 | Every result carries its id and its similarity, and a hidden fix never comes back for a helper | Read why on each result, then search record 26's own title, with as member at the end | |
| AP3 | When it isn't sure it says: No good match for that, below a cutoff of: 0.30 | Search by meaning for "how do I bake bread" and get an empty list | |

Scoring rule: A case passes when the first result is the expected fix, or when there are no results and the expected answer is none.

## 7. My extension (session 12)
Name:
E1:
E2:
Why this one:
If I run short I'll ship:

## 8. Notes at the freeze (session 15)
