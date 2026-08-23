"""
This file talks to Google Gemini (an AI model) and asks it one question:
"Looking at this chat log, what were the most exciting moments?"

We ask Gemini to answer in a very specific, predictable shape (a list of
clips with a title, time range, score, and so on) using something called
a "schema" -- it's basically a form Gemini has to fill in, so we always
get back clean, usable data instead of a paragraph of text we'd have to
untangle by hand.
"""

import os
import json
from typing import List
from google import genai
from pydantic import BaseModel, Field


class HypeClip(BaseModel):
    """One exciting moment Gemini found in the chat, in the exact shape
    we want back -- a catchy title, when it starts and ends, how intense
    it was, and why."""
    title: str = Field(
        ...,
        description="A catchy, click-worthy title for the clip generated based on Twitch chat reaction and context (e.g., 'Epic Baron Steal!')."
    )
    start_time: str = Field(
        ...,
        description="The start timestamp of the clip in 'HH:MM:SS' format (e.g., '01:23:45')."
    )
    end_time: str = Field(
        ...,
        description="The end timestamp of the clip in 'HH:MM:SS' format (e.g., '01:24:15')."
    )
    duration_seconds: int = Field(
        ...,
        description="The length of the clip in seconds."
    )
    hype_score: float = Field(
        ...,
        description="Intensity score of the chat activity on a scale from 0.0 to 100.0."
    )
    dominant_emotes: List[str] = Field(
        ...,
        description="Twitch emotes or keywords that spiked during this moment (e.g., ['Pog', 'LUL', 'KEKW', 'W'])."
    )
    summary: str = Field(
        ...,
        description="A brief summary explaining what triggered the hype spike based on the chat logs."
    )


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
        Analyze these Twitch chat logs and identify the top 3 most 'hype' clip-worthy moments.
        Look for spikes in message frequency, all-caps, or emotes like 'POG', 'LUL', 'KEKW', or 'LMAO'.
        For each moment, give it a catchy title, a start and end timestamp that bracket the
        exciting moment (not just one instant), a hype score from 0-100, the emotes/keywords
        that spiked, and a one-line summary of what happened.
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
                    # Gemini's answer to match our HypeClip shape exactly,
                    # so we never have to guess how to read its response.
                    'response_schema': list[HypeClip],
                },
            )

            clips = response.parsed
            return [
                {
                    "title": c.title,
                    "start_time": c.start_time,
                    "end_time": c.end_time,
                    "duration_seconds": c.duration_seconds,
                    "hype_score": c.hype_score,
                    "dominant_emotes": c.dominant_emotes,
                    "summary": c.summary,
                }
                for c in clips
            ]
        except Exception as e:
            # If Gemini errors out (bad key, network hiccup, etc.) we log
            # it and just return nothing found, rather than crashing the
            # whole request.
            print(f"Error with Gemini: {e}")
            return []
