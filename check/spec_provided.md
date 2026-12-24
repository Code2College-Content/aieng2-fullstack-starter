# SPEC: {product}

Course: AI Engineering II: Full Stack Web
Option: {option}

## 1. Problem
People in the group keep solving the same problems, and the answers get lost in chats. They need one place where {members} write {posts}, a {organizer} keeps it tidy, and anyone can find the right {post} even when they don't know the words it uses.

## 2. Users
A visitor who reads and searches with no account. A {member} who signs in with a made up username, writes {posts}, and can change or remove only their own. A {organizer} who can hide any {post}.

## 3. Inputs and outputs
In: the {posts} in the database, a sign up and sign in form (a made up username of 3 to 20 characters and a practice password of 8 or more), a {post} form (a title of 3 to 80 characters, a body of 20 to 600, one of four categories: {categories}), and a search box with a mode switch. Out: the pages, JSON from the API, and rows in `users`, `sessions`, `posts` and `post_vectors`. The data lives in one SQLite file in the workspace.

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
Never          a hidden {post} in the results, unless the asker is a {organizer}
```

## 4. Acceptance criteria, version 1 (provided, don't edit)

| # | Criterion | How to check it | Milestone | Status |
|---|---|---|---|---|
| AC1 | It starts with npm run dev, the command in the README, and the browser console shows no errors | Run it, then read the strip at the bottom of the page | M1 | |
| AC2 | Signing up makes an account: a new username and a password of 8 or more characters gets 201, and the `users` table holds a hash, never the password | Sign up, then `npm run sql "SELECT username, password_hash FROM users"` | M2 | |
| AC3 | Signing in with the right password works and the header shows my username. A wrong password and an unknown username both get 401 and the same message | Sign in on the page. Then `npm run try POST /api/signin` with a wrong password | M2 | |
| AC4 | Only a signed in {member} can write a {post}, and the server sets its author from the session, never from what the page sent | `npm run try POST /api/posts` with a good body and no sign in: 401. The same with `as me` and someone else's `author_id` in the body: 201 with my id | M3 | |
| AC5 | Only the author can change or remove a {post}. Anyone else gets 403 and nothing changes | `npm run try DELETE /api/posts/1 as me`: 403, and the row is still there | M3 | |
| AC6 | Keyword search returns the {posts} whose title or body holds every word I typed, title matches first, at most 10, and an empty list when nothing matches. This is the baseline | Search one word from my own {post}, then a word nothing has | M4 | |
| AC7 | A {organizer} can hide any {post} and a {member} can't (403). A hidden {post} is gone from the list and from search for everyone but a {organizer} | `npm run try POST /api/posts/3/hide as member`: 403. With `as organizer`: 200, and the home page shows one fewer | M4 | |
| AC8 | `npm test` passes with at least seven tests, and at least one of them is mine and expects a 401 or a 403 | Run `npm test` and read the count | M4 | |

## 5. Out of scope (provided)
Changing or resetting a password, and email of any kind. Signing in with another service. Payments. Putting it on the public internet. Comments, likes and marking a {post} as helpful (the "{number}" count is seeded data). Editing a {post}'s category after it's saved. A chat bot or anything that writes text: the AI part finds {posts}, it doesn't write them. Collecting any real personal information.
