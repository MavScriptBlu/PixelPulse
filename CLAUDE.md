# PixelPulse: rules for Claude

## This project
- What it is: paste a Twitch VOD link and it finds the moments where chat went wild, so you can clip them
- Stack: React and Vite in `frontend/`, Python and Flask in `backend/`, Gemini, `chat-downloader`
- Run it: `cd backend && python app.py` (port 5000) and `cd frontend && npm run dev` (port 5173). First time setup is in `README.md`.
- Test it: no tests yet

## Know before you touch it
- `scraper.py` gets the chat, `analyzer.py` asks Gemini, `app.py` is the API. Keep those jobs apart.
- Gemini has to answer in the Pydantic shape. If you change it, change the website too.
- Python code stays in classes.

## How to talk to me
- Casual and short. Plain words, no jargon unless I use it first.
- If I'm wrong, say so straight.
- Give me full files, ready to paste. If a file is huge, tell me and we'll split it up.

## Code
- Never use `var`. Use `const`, or `let` when it has to change.
- Full words in every name: `item`, `response`, `index`, `connection`. No single-letter lambdas unless there's no other way.
- Logic that can be reused gets its own file (a controller, service, component or modal). Call it, don't copy-paste it.

## Comments
- Section headers look like CSS blocks: a divider line and a label.
- Inline comments say WHY it's there and WHAT it does, in my voice.
- 1-2 lines each, 3 at the very most.

## Look and feel
- Match `frontend/src/styles/theme.css`.

## Docs
- After each chunk of work, update `README.md` and any other doc it touches.

## Git
- Stage changes only. Don't commit, branch, or push unless I ask.
- After each chunk, give me a commit message I can paste, written like I wrote it. When a ticket is done, give me a PR summary too.
- When I do ask for a branch, name it `mavscript/rest-of-name`.
- Commits, PRs, and comments are in my name and voice. No co-author lines, no Claude credit, no session links.

## Secrets
- Never read, print, or commit `.env` files or keys. If you need a new variable, add its name with a fake value to `.env.example`.
