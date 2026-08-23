import os
import sys

# Vercel's Python runtime executes this file directly; make the parent
# directory (backend/) importable so `from app import app` can find
# app.py, scraper.py, analyzer.py sitting next to it.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import app  # noqa: E402
