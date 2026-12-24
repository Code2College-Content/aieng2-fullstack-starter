# SPEC: Fix It Desk

Course: AI Engineering II: Full Stack Web
Option: Fix It Desk

## 1. Problem
People in the group keep solving the same problems, and the answers get lost in chats. They need one place where helpers write fixes, a desk lead keeps it tidy, and anyone can find the right fix even when they don't know the words it uses.

## 2. Users
A visitor who reads and searches with no account. A helper who signs in with a made up username, writes fixes, and can change or remove only their own. A desk lead who can hide any fix.

## 3. Inputs and outputs
In: the fixes in the database, a sign up and sign in form (a made up username of 3 to 20 characters and a practice password of 8 or more), a fix form (a title of 3 to 80 characters, a body of 20 to 600, one of four categories: Devices, Accounts, Network, Apps), and a search box with a mode switch. Out: the pages, JSON from the API, and rows in `users`, `sessions`, `posts` and `post_vectors`. The data lives in one SQLite file in the workspace.

The search route's contract:

```
Route          GET /api/search?q=<text>&mode=<keyword or meaning>
Goes in        q: 2 to 200 characters
               mode: keyword (the default) or meaning
Comes back     200 and { "mode": the mode that answered,
                         "results": [ up to 10 ],
                         "note": a sentence, or null }
               each result: { "id", "title", "snippet", "why" }
               why is "words" for keyword, or the similarity (a number) for meaning
               an empty results list is an answer, not an error
A bad request  400 and { "error": "a sentence that says what to fix" }
Never          a hidden fix in the results, unless the asker is a desk lead
```

## 4. Acceptance criteria, version 1 (provided, don't edit)

| # | Criterion | How to check it | Milestone | Status |
|---|---|---|---|---|
| AC1 | It starts with npm run dev, the command in the README, and the browser console shows no errors | Run it, then read the strip at the bottom of the page | M1 | |
| AC2 | Signing up makes an account: a new username and a password of 8 or more characters gets 201, and the `users` table holds a hash, never the password | Sign up, then `npm run sql "SELECT username, password_hash FROM users"` | M2 | |
| AC3 | Signing in with the right password works and the header shows my username. A wrong password and an unknown username both get 401 and the same message | Sign in on the page. Then `npm run try POST /api/signin` with a wrong password | M2 | |
| AC4 | Only a signed in helper can write a fix, and the server sets its author from the session, never from what the page sent | `npm run try POST /api/posts` with a good body and no sign in: 401. The same with `as me` and someone else's `author_id` in the body: 201 with my id | M3 | |
| AC5 | Only the author can change or remove a fix. Anyone else gets 403 and nothing changes | `npm run try DELETE /api/posts/1 as me`: 403, and the row is still there | M3 | |
| AC6 | Keyword search returns the fixes whose title or body holds every word I typed, title matches first, at most 10, and an empty list when nothing matches. This is the baseline | Search one word from my own fix, then a word nothing has | M4 | |
| AC7 | A desk lead can hide any fix and a helper can't (403). A hidden fix is gone from the list and from search for everyone but a desk lead | `npm run try POST /api/posts/3/hide as member`: 403. With `as organizer`: 200, and the home page shows one fewer | M4 | |
| AC8 | `npm test` passes with at least seven tests, and at least one of them is mine and expects a 401 or a 403 | Run `npm test` and read the count | M4 | |

## 5. Out of scope (provided)
Changing or resetting a password, and email of any kind. Signing in with another service. Payments. Putting it on the public internet. Comments, likes and marking a fix as helpful (the "people this helped" count is seeded data). Editing a fix's category after it's saved. A chat bot or anything that writes text: the AI part finds fixes, it doesn't write them. Collecting any real personal information.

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
