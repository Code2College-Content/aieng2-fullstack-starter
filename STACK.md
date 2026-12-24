# STACK

| Layer | Allowed |
|---|---|
| Language | JavaScript |
| Front end | React (function components and hooks), started with Vite. React Router for pages. Plain CSS with the theme file's color tokens |
| Back end | Node.js 24 with Express |
| Data | SQLite through `better-sqlite3`, one file inside the workspace |
| Saving | Git and GitHub |
| Workspace and assistant | VS Code on your laptop, or a GitHub codespace. GitHub Copilot in the Chat panel |
| Level II only | Node's own built in modules: `node:crypto` for password hashes and session tokens, `node:test` and `node:assert` for tests. One added package that is already in package.json: `@huggingface/transformers`, used only inside `server/ai/embed.js`, with its small model files shipped in `server/ai/model/`. No sign in service, no hosted model, no key. Search by meaning runs in your codespace |

Not allowed: TypeScript, a different front end framework, a CSS framework, a hosted database or sign in service, plain HTML with no build step, any package that isn't already in package.json. Also not allowed: a sign in service or library, a password hashing package, a hosted embedding or chat model, a vector database. If your assistant suggests something that isn't on this list, say no and ask again.

Versions are pinned in `package-lock.json`. The session check's own helper, `jsdom`, is in the top `package.json` and is only used by `npm run check`.
