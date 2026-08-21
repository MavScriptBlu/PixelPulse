import os
import json
from google import genai
from pydantic import BaseModel

class Highlight(BaseModel):
    id: int
    timestamp: str
    reason: str

class ChatAnalyzer:
    def __init__(self):
        api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not api_key:
            raise RuntimeError(
                "No GEMINI_API_KEY (or GOOGLE_API_KEY) found in the environment. "
                "Add it to backend/.env."
            )
        self.client = genai.Client(api_key=api_key)

    def find_hype_moments(self, chat_logs):
        if not chat_logs:
            return []

        chat_text = json.dumps(chat_logs)
        prompt = f"""
        Analyze these Twitch chat logs and identify the top 3 most 'hype' moments.
        Look for spikes in message frequency, all-caps, or emotes like 'POG' or 'LMAO'.
        Return the moments exactly as requested by the schema.
        
        Chat Logs:
        {chat_text}
        """

        try:
            print("Sending chat to Gemini...")
            response = self.client.models.generate_content(
                model='gemini-2.5-flash',
                contents=prompt,
                config={
                    'response_mime_type': 'application/json',
                    'response_schema': list[Highlight],
                },
            )
            
            highlights = response.parsed
            return [{"id": h.id, "timestamp": h.timestamp, "reason": h.reason} for h in highlights]
        except Exception as e:
            print(f"Error with Gemini: {e}")
            return []