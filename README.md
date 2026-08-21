# PixelPulse

Turn hours of Twitch VODs into viral clips instantly. Paste a VOD link, PixelPulse
scrapes the chat log, feeds it to Gemini, and hands back timestamps for the moments
where chat went craziest — so you can go clip them right away.

Built for the [Pixel Forge AI Hackathon](https://pixel-forge-ai-hackathon-08.devpost.com).

## Stack

- **Frontend:** React (Vite)
- **Backend:** Flask (Python), OOP-structured
- **Chat scraping:** [`chat-downloader`](https://github.com/xenova/chat-downloader)
- **AI:** Google Gemini (`google-genai` SDK) with Pydantic-enforced structured JSON output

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
