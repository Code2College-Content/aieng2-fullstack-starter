# The sample spec for section 6

npm run option puts it in section 6 of SPEC.md for you. This is a copy, in case you want it back.

Option a:

```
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
```

Option b:

```
## 6. My AI part (session 7)
The job: Find the offers that answer what a visitor typed.
Goes in: a question, 2 to 200 characters.
Comes out: up to 10 results, best first, each with the offer's id and its similarity, or an empty list.
One example (input, then the output I expect): "I want to make a quick breakfast before school", then offer 5, Scrambled eggs in five minutes, 0.56
The baseline, in one sentence: Keyword search returns offers that contain every word I typed, title matches first.

| # | Criterion | How I'll check it | Status |
|---|---|---|---|
| AP1 | When I ask in words the offer doesn't use, the right offer is the first result | npm run try GET "/api/search?mode=meaning&q=I want to make a quick breakfast before school" and read the first id | |
| AP2 | Every result carries its id and its similarity, and a hidden offer never comes back for a member | Read why on each result, then search record 26's own title, with as member at the end | |
| AP3 | When it isn't sure it says: No good match for that, below a cutoff of: 0.30 | Search by meaning for "how do I fix a flat bike tire" and get an empty list | |

Scoring rule: A case passes when the first result is the expected offer, or when there are no results and the expected answer is none.
```

Option c:

```
## 6. My AI part (session 7)
The job: Find the notes that answer what a visitor typed.
Goes in: a question, 2 to 200 characters.
Comes out: up to 10 results, best first, each with the note's id and its similarity, or an empty list.
One example (input, then the output I expect): "nobody showed up to our last event", then note 3, Get more people to come to events, 0.36
The baseline, in one sentence: Keyword search returns notes that contain every word I typed, title matches first.

| # | Criterion | How I'll check it | Status |
|---|---|---|---|
| AP1 | When I ask in words the note doesn't use, the right note is the first result | npm run try GET "/api/search?mode=meaning&q=nobody showed up to our last event" and read the first id | |
| AP2 | Every result carries its id and its similarity, and a hidden note never comes back for a member | Read why on each result, then search record 26's own title, with as member at the end | |
| AP3 | When it isn't sure it says: No good match for that, below a cutoff of: 0.30 | Search by meaning for "how do I change a car tire" and get an empty list | |

Scoring rule: A case passes when the first result is the expected note, or when there are no results and the expected answer is none.
```
