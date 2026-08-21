from chat_downloader import ChatDownloader

class VodChatScraper:
    def __init__(self, vod_url):
        self.vod_url = vod_url

    def get_chat_logs(self, max_messages=1000):
        print(f"Scraping chat for {self.vod_url}...")
        try:
            chat = ChatDownloader().get_chat(self.vod_url)
            logs = []
            count = 0
            
            for message in chat:
                if count >= max_messages:
                    break
                logs.append({
                    "timestamp": message.get('time_text'),
                    "author": message.get('author', {}).get('name'),
                    "text": message.get('message')
                })
                count += 1
            return logs
        except Exception as e:
            print(f"Error pulling chat: {e}")
            return []