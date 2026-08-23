import re
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
from chat_downloader.sites.twitch import TwitchChatDownloader

# chat_downloader's own default (max_attempts=15, exponential backoff) can
# legitimately take *hours* to give up on a VOD with no fetchable chat replay.
# We fail fast instead: a couple of quick retries, then bail.
SCRAPE_HARD_TIMEOUT_SECONDS = 45

_VOD_ID_RE = re.compile(r"videos/(\d+)")


class ScrapeTimeoutError(Exception):
    """Raised when scraping doesn't finish within SCRAPE_HARD_TIMEOUT_SECONDS."""
    pass


class VodChatScraper:
    def __init__(self, vod_url):
        self.vod_url = vod_url

    def _extract_vod_id(self):
        match = _VOD_ID_RE.search(self.vod_url)
        if not match:
            raise ValueError(f"Could not find a VOD id in URL: {self.vod_url}")
        return match.group(1)

    def _fetch(self, max_messages):
        vod_id = self._extract_vod_id()
        downloader = TwitchChatDownloader()

        # NOTE: we deliberately do NOT call chat_downloader's high-level
        # get_chat_by_vod_id(). As of writing, Twitch's persisted-query hash
        # for the 'VideoMetadata' operation (which that method uses purely
        # to fetch the video title/duration before it will fetch chat) is
        # stale and returns "PersistedQueryNotFound" for every video, which
        # makes the whole library appear broken. The actual chat-comments
        # query ('VideoCommentsByOffsetOrCursor') still works fine, so we
        # call the private generator that issues *that* query directly,
        # skipping the broken metadata lookup entirely.
        params = {
            "message_groups": ["messages"],
            "max_attempts": 3,      # fail fast instead of chat_downloader's default 15
            "retry_timeout": 2,     # fixed 2s between retries instead of exponential backoff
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
        """Returns a list of chat messages.

        Raises ScrapeTimeoutError if scraping doesn't finish in time, so
        callers can tell "timed out" apart from "genuinely no chat data" --
        those are different problems and deserve different error messages.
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
            print(f"Error pulling chat: {e}")
            return []
