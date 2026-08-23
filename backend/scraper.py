import re
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
from chat_downloader.sites.twitch import TwitchChatDownloader

# If we can't get the chat in this many seconds, we give up and tell the
# user it timed out, instead of making them wait forever.
SCRAPE_HARD_TIMEOUT_SECONDS = 45

# Twitch VOD links look like https://www.twitch.tv/videos/1234567890
# This just grabs the number at the end so we know which video to ask about.
_VOD_ID_RE = re.compile(r"videos/(\d+)")


class ScrapeTimeoutError(Exception):
    """We raise this when grabbing the chat takes too long (see the
    timeout number above). It lets app.py tell the difference between
    'took too long' and 'this video just has no chat', which are two
    different problems with two different messages for the user."""
    pass


class VodChatScraper:
    """Downloads the chat messages for one Twitch VOD (a past broadcast)."""

    def __init__(self, vod_url):
        self.vod_url = vod_url

    def extract_vod_id(self):
        """Pulls the video ID number out of the URL the user pasted."""
        match = _VOD_ID_RE.search(self.vod_url)
        if not match:
            raise ValueError(f"Could not find a VOD id in URL: {self.vod_url}")
        return match.group(1)

    def _fetch(self, max_messages):
        vod_id = self.extract_vod_id()
        downloader = TwitchChatDownloader()

        # Heads up for future us: the `chat-downloader` library has a
        # built-in "look up the video first" step that Twitch broke on
        # their end (as of writing, it always fails). Skipping that step
        # entirely and asking straight for the chat messages still works
        # fine, so that's what we do here. If Twitch fixes their end and
        # this comment feels out of date, that's a good sign it's safe to
        # switch back to the library's normal, simpler method.
        params = {
            "message_groups": ["messages"],
            "max_attempts": 3,      # only retry twice before giving up (the library's own default is 15, which can take hours)
            "retry_timeout": 2,     # wait 2 seconds between retries, always the same amount
        }

        logs = []
        count = 0
        for message in downloader._get_chat_messages_by_vod_id(vod_id, params, max_duration=0):
            if count >= max_messages:
                break
            logs.append({
                "timestamp": message.get("time_text"),
                "author": (message.get("author") or {}).get("name"),
                "text": message.get("message"),
            })
            count += 1
        return logs

    def get_chat_logs(self, max_messages=1000):
        """Fetches up to `max_messages` chat messages and returns them as a
        plain list. If it can't finish within SCRAPE_HARD_TIMEOUT_SECONDS,
        it raises ScrapeTimeoutError instead of hanging around forever.

        We run the actual download on a separate worker so we can walk
        away from it if it's taking too long, instead of being stuck
        waiting on it no matter what.
        """
        print(f"Scraping chat for {self.vod_url}...")
        started = time.time()
        try:
            with ThreadPoolExecutor(max_workers=1) as pool:
                future = pool.submit(self._fetch, max_messages)
                logs = future.result(timeout=SCRAPE_HARD_TIMEOUT_SECONDS)
            print(f"Scraped {len(logs)} messages in {time.time() - started:.1f}s")
            return logs
        except FutureTimeoutError:
            print(f"Scrape timed out after {SCRAPE_HARD_TIMEOUT_SECONDS}s")
            raise ScrapeTimeoutError(
                f"Scraping this VOD's chat didn't finish within {SCRAPE_HARD_TIMEOUT_SECONDS}s."
            )
        except Exception as e:
            # Anything else went wrong (bad link, no chat replay available,
            # Twitch hiccup, etc). We log it for ourselves and just hand
            # back an empty list -- app.py turns that into a friendly
            # message for the user.
            print(f"Error pulling chat: {e}")
            return []
