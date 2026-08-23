import os
from dotenv import load_dotenv
from flask import Flask, request, jsonify
from flask_cors import CORS
from scraper import VodChatScraper, ScrapeTimeoutError
from analyzer import ChatAnalyzer

load_dotenv()

app = Flask(__name__)
CORS(app)

# The analyzer talks to Gemini lazily so a missing API key doesn't crash
# the whole server on boot -- it only errors on the request that needs it.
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
    return jsonify({
        "status": "ok",
        "gemini_ready": analyzer is not None,
    })


@app.route('/api/analyze', methods=['POST'])
def analyze_vod():
    data = request.get_json(silent=True) or {}
    vod_url = data.get('url')

    if not vod_url:
        return jsonify({"error": "No VOD URL provided"}), 400

    if analyzer is None:
        return jsonify({
            "error": f"Gemini analyzer is not configured: {analyzer_error}"
        }), 500

    print(f"Starting PixelPulse analysis for: {vod_url}")

    # 1. Scrape the chat
    scraper = VodChatScraper(vod_url)
    try:
        chat_logs = scraper.get_chat_logs(max_messages=1000)
    except ScrapeTimeoutError as e:
        return jsonify({"error": str(e), "reason": "timeout"}), 504

    if not chat_logs:
        return jsonify({
            "error": "No chat messages found for this VOD. It may not have a chat replay available.",
            "reason": "no_chat",
        }), 500

    # 2. Analyze the chat with Gemini
    highlights = analyzer.find_hype_moments(chat_logs)

    # 3. Send it to React
    try:
        vod_id = scraper.extract_vod_id()
    except ValueError:
        vod_id = None

    return jsonify({
        "status": "success",
        "highlights": highlights,
        "vod_id": vod_id,
        "messages_scanned": len(chat_logs),
    })


if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=True, port=port)