"""
This file talks to Google Gemini (an AI model) and asks it one question:
"Looking at this chat log, what were the most exciting moments?"

We ask Gemini to answer in a very specific, predictable shape (a list of
{id, timestamp, reason} entries) using something called a "schema" -- it's
basically a form Gemini has to fill in, so we always get back clean,
usable data instead of a paragraph of text we'd have to untangle by hand.
"""

import os
import json
from google import genai
from pydantic import BaseModel


class Highlight(BaseModel):
    """One highlight moment, in the exact shape we want back from Gemini."""
    id: int
    timestamp: str
    reason: str


class ChatAnalyzer:
    def __init__(self):
        # The Gemini API key proves to Google that we're allowed to use
        # their AI. It should live in backend/.env, never typed directly
        # into this file (that file is kept out of GitHub on purpose).
        api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not api_key:
            raise RuntimeError(
                "No GEMINI_API_KEY (or GOOGLE_API_KEY) found in the environment. "
                "Add it to backend/.env."
            )
        self.client = genai.Client(api_key=api_key)

    def find_hype_moments(self, chat_logs):
        """Takes the list of chat messages and asks Gemini to pick out the
        top 3 most exciting moments. Returns a plain list of dictionaries
        the website can show directly -- or an empty list if anything
        goes wrong."""
        if not chat_logs:
            return []

        # Turn our list of chat messages into plain text so we can include
        # it in the question we ask Gemini.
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
                    # This is the "form" mentioned above -- it forces
                    # Gemini's answer to match our Highlight shape exactly,
                    # so we never have to guess how to read its response.
                    'response_schema': list[Highlight],
                },
            )

            highlights = response.parsed
            return [{"id": h.id, "timestamp": h.timestamp, "reason": h.reason} for h in highlights]
        except Exception as e:
            # If Gemini errors out (bad key, network hiccup, etc.) we log
            # it and just return nothing found, rather than crashing the
            # whole request.
            print(f"Error with Gemini: {e}")
            return []
