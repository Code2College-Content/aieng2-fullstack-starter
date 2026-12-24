# The members' board

## Showcase
<Session 16: press Copy for README on your showcase card and paste the block over this line.>

![My board, searching by meaning](showcase/screenshot.png)

## Start it from a clean copy

You need VS Code, Git and Node 22.22 or newer (the LTS from nodejs.org) on your laptop. Open this project in VS Code, and in the terminal type `npm run dev`.

The first time on a computer it gets the packages the app needs, which takes a few minutes, and fills the board. Then it starts the page and the API together, and your board opens in your browser at http://localhost:5173. Leave that terminal running and open a second one with + for every other command. The page's address plus `/api/health` shows `{"ok": true}`.

In a codespace? It already has Node 24. Type the same `npm run dev`. The board opens in its own browser tab. No tab? Open the Ports panel, find 5173 and press the globe.

`npm run db:reset` puts the posts back as they were, any time, with the app running or not. It also makes new practice passwords, so you're signed out after it.

Search by meaning runs on your own computer, with the model in `server/ai/model`. The first search after a start loads the model, so it takes a few seconds longer than the next ones.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the page and the API, and fills the board the first time. The first time on a computer it gets the packages first. In a codespace it stops itself after 60 minutes with no changed file |
| `npm run ready` | Checks this computer before session 1: Node and the packages, the app and search by meaning, your own copy, Git's name for your saves, saving to GitHub and the folder |
| `npm run check s04` | Runs the session check for that session and prints the line to paste. `npm run check freeze` in session 15 |
| `npm run option a` | Switches the board to option a, b or c and fills it again. Your own posts in `mine.json` stay |
| `npm run mine` | Asks for your board's name and your three posts, and puts them on the board |
| `npm run save "what I did"` | Saves your work: stages, commits and pushes. When GitHub has a save this computer doesn't, it brings that in first. Its last line is your repository's address. `npm run save v1` also tags version 1, and `npm run save v2 again` moves the tag v2 |
| `npm run sql "SELECT * FROM posts"` | Runs one statement on your database |
| `npm run try GET /api/posts` | Sends one request to your API. End the line with `as member`, `as organizer` or `as me` to sign in first |
| `npm run lines` | Prints every post as a number and a title. `npm run lines 101 1` prints those two with their bodies, ready to paste |
| `npm run db:reset` | Fills the database again, gives every post its vector and makes fresh practice passwords |
| `npm test` | Runs every test in `test/` |
| `npm run kit` | Prints the known answers for your kit functions |
| `npm run guard` | Sends each request in `requests.txt` into your guard and prints what it did |
| `npm run index` | Gives every post a new vector. A reset does this too |
| `npm run rank "a question"` | Ranks the posts against a question with your similarity |
| `npm run compare` | Runs the five compare inputs through both versions |
| `npm run case "a question" 4` | Adds a case to your test set (`none` when nothing should match). `case ten` puts it with the ten, `case mine` with your five |
| `npm run score ai "what changed"` | Scores a version (`baseline`, `ai` or `blend`) and writes a row of `EVAL.md`. With `dry` at the end it writes nothing |
| `npm run score kept` | Marks the last row: you kept that change. `npm run score undone` says you didn't |
| `npm run score final` | Once, at the end: scores the baseline and the version you kept on every case, your five too |
| `npm run sweep` | Extension c: your ten scored at five floors |
| `npm run checkpoint s05` | Opens the checkpoint for that session. Your theme folder, `SPEC.md`, `EVAL.md` and `NOTES.md` stay |

## What's where

`client` holds the pages a visitor sees. `server` holds the routes and the database code. `server/ai` holds the kit you fill in and the one call into the model. `theme` holds your data. `test` holds tests. `SPEC.md` is what the product must do, `STACK.md` is what it may be built with, and `EVAL.md` is the record of every score.

## Limits

What it can't do:

Where keyword search does as well or better:

What a real build would need:
