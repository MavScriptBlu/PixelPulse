import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
from chat_downloader import ChatDownloader

# chat_downloader's own default (max_attempts=15, exponential backoff) can
# legitimately take *hours* to give up on a VOD with no fetchable chat replay.
# We fail fast instead: a couple of quick retries, then bail.
SCRAPE_HARD_TIMEOUT_SECONDS = 45


class VodChatScraper:
    def __init__(self, vod_url):
        self.vod_url = vod_url

    def _fetch(self, max_messages):
        chat = ChatDownloader().get_chat(
            self.vod_url,
            max_attempts=3,       # fail fast instead of chat_downloader's default 15
            retry_timeout=2,      # fixed 2s between retries instead of exponential backoff
        )
        logs = []
        count = 0
        for message in chat:
            if count >= max_messages:
                break
            logs.append({
                "timestamp": message.get('time_text'),
                "author": (message.get('author') or {}).get('name'),
                "text": message.get('message')
            })
            count += 1
        return logs

    def get_chat_logs(self, max_messages=1000):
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
            return []
        except Exception as e:
            print(f"Error pulling chat: {e}")
            return []