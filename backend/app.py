"""
This is the web server that the PixelPulse website talks to.

The website (the frontend) sends it a Twitch VOD link. This file:
  1. Downloads the chat messages for that video
  2. Asks Google Gemini (an AI) which moments in the chat look "hype"
  3. Sends the answer back to the website as a list of highlights

Everything here is written using Flask, which is a small, simple toolkit
for building this kind of "send a request, get an answer back" web server.
"""

import os
from dotenv import load_dotenv
from flask import Flask, request, jsonify
from flask_cors import CORS
from scraper import VodChatScraper, ScrapeTimeoutError
from analyzer import ChatAnalyzer

# Loads secret settings (like our Gemini API key) from a file called
# `.env` that sits next to this file. That file is never uploaded to
# GitHub -- see .gitignore -- because it holds private keys.
load_dotenv()

app = Flask(__name__)

# Without this, a browser would refuse to let our website (running on
# one address) talk to this server (running on a different address).
# This tells the browser "it's fine, let them talk."
CORS(app)

# We try to set up the connection to Gemini once, when the server starts.
# If the API key is missing or wrong, we don't want the whole server to
# crash -- we just remember the error and mention it later if someone
# tries to use the AI feature.
analyzer = None
analyzer_error = None
try:
    analyzer = ChatAnalyzer()
except Exception as e:
    analyzer_error = str(e)
    print(f"[PixelPulse] Gemini analyzer not initialized: {analyzer_error}")
    print("[PixelPulse] Set GEMINI_API_KEY in backend/.env to enable analysis.")


@app.route('/api/health', methods=['GET'])
def health():
    """A simple 'are you alive and working?' check. Visiting this in a
    browser tells you if the server is running and whether the Gemini
    API key is set up correctly."""
    return jsonify({
        "status": "ok",
        "gemini_ready": analyzer is not None,
    })


@app.route('/api/analyze', methods=['POST'])
def analyze_vod():
    """The main feature. The website sends a Twitch VOD link here, and we
    send back a list of "hype moments" with timestamps."""
    data = request.get_json(silent=True) or {}
    vod_url = data.get('url')

    if not vod_url:
        return jsonify({"error": "No VOD URL provided"}), 400

    if analyzer is None:
        return jsonify({
            "error": f"Gemini analyzer is not configured: {analyzer_error}"
        }), 500

    print(f"Starting PixelPulse analysis for: {vod_url}")

    # Step 1: download the chat messages for this video.
    scraper = VodChatScraper(vod_url)
    try:
        chat_logs = scraper.get_chat_logs(max_messages=1000)
    except ScrapeTimeoutError as e:
        # Downloading the chat took too long. We tell the website exactly
        # why (reason: "timeout") so it can show a message that makes
        # sense, instead of a generic "something broke."
        return jsonify({"error": str(e), "reason": "timeout"}), 504

    if not chat_logs:
        # We got zero messages back. Most likely this video doesn't have
        # a saved chat replay at all (this happens sometimes on Twitch).
        return jsonify({
            "error": "No chat messages found for this VOD. It may not have a chat replay available.",
            "reason": "no_chat",
        }), 500

    # Step 2: hand the chat messages to Gemini and ask it to pick out the
    # most exciting moments.
    highlights = analyzer.find_hype_moments(chat_logs)

    # Step 3: also send back the video ID and how many messages we
    # scanned, so the website can build "jump straight to this moment"
    # links and show a quick summary.
    try:
        vod_id = scraper.extract_vod_id()
    except ValueError:
        vod_id = None

    return jsonify({
        "status": "success",
        "highlights": highlights,
        "vod_id": vod_id,
        "vod_url": vod_url,
        "messages_scanned": len(chat_logs),
        "total_clips_found": len(highlights),
    })


if __name__ == '__main__':
    # This only runs when you start the server yourself on your own
    # computer (python app.py). When it's deployed online, Vercel starts
    # it a different way and this part is skipped.
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=True, port=port)
