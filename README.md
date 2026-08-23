# PixelPulse

Turn hours of Twitch VODs into viral clips instantly. Paste a VOD link, PixelPulse
scrapes the chat log, feeds it to Gemini, and hands back timestamps for the moments
where chat went craziest — so you can go clip them right away.

Built for the [Pixel Forge AI Hackathon](https://pixel-forge-ai-hackathon-08.devpost.com).

## What it actually does (plain English)

1. You paste a link to a past Twitch stream (a "VOD").
2. PixelPulse downloads everything chat said during that stream.
3. It hands that chat text to an AI (Google Gemini) and asks: "which
   moments here look the most exciting?" — looking for things like a
   burst of messages all at once, ALL CAPS, or spammed emotes like POG.
4. The AI sends back a short list of moments with a timestamp and a
   one-line reason for each.
5. Click a moment, and it opens the Twitch video at that exact second —
   no scrubbing through hours of video by hand.

## How the pieces fit together

- **The website** (in `frontend/`) is what you see in your browser: the
  input box, the button, and the list of results.
- **The server** (in `backend/`) does the actual work: it downloads the
  chat, asks the AI, and sends the answer back to the website.
- These two run and get deployed separately, and talk to each other over
  the internet using simple "send a request, get an answer back" calls.

## Stack

- **Frontend:** React (a JavaScript toolkit for building web pages), using Vite to run/build it
- **Backend:** Flask (a small Python toolkit for web servers), organized into classes to keep things tidy
- **Chat scraping:** [`chat-downloader`](https://github.com/xenova/chat-downloader) — a library that knows how to pull Twitch chat logs
- **AI:** Google Gemini, asked to answer in a strict, predefined shape (via Pydantic) so we always get back clean data instead of a messy block of text to untangle

## Running locally

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate     # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
cp .env.example .env       # then add your GEMINI_API_KEY
python app.py
```

The API runs on `http://localhost:5000`. `GET /api/health` reports whether the
Gemini client is configured.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173` and talks to the backend at
`http://localhost:5000` by default (override with `VITE_API_BASE` in a
`frontend/.env`).

## License

MIT — see [LICENSE](LICENSE).
