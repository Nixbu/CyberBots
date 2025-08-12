const Parser = require('rss-parser');
const schedule = require('node-schedule');

class NewsService {
    constructor() {
        this.parser = new Parser();
        this.newsFeeds = [
            {
                name: 'TheHackerNews',
                url: 'https://feeds.feedburner.com/TheHackersNews'
            },
            {
                name: 'SecurityWeek',
                url: 'https://www.securityweek.com/feed/'
            },
            {
                name: 'BleepingComputer',
                url: 'https://www.bleepingcomputer.com/feed/'
            }
        ];
        this.latestNews = [];
    }

    async fetchNews() {
        console.log('Fetching news from sources...');
        let allNews = [];

        for (const feed of this.newsFeeds) {
            try {
                console.log(`Fetching news from ${feed.name}...`);
                const feedData = await this.parser.parseURL(feed.url);
                const news = feedData.items.map(item => ({
                    title: item.title,
                    link: item.link,
                    description: item.contentSnippet,
                    date: new Date(item.pubDate)
                }));
                allNews = [...allNews, ...news];
            } catch (error) {
                console.error(`Error fetching ${feed.name}:`, error);
            }
        }

        // Sort by date and store
        this.latestNews = allNews.sort((a, b) => b.date - a.date);
        console.log(`Fetched ${this.latestNews.length} news items`);
        return this.latestNews;
    }

    scheduleNewsFetch(channel) {
        if (!channel?.send || typeof channel.send !== 'function') {
            console.error('Invalid channel provided for news scheduling');
            return;
        }

        // Initial fetch
        this.fetchNews().then(() => {
            console.log('Initial news fetch completed');
        });

        // Schedule updates every 30 minutes
        schedule.scheduleJob('*/30 * * * *', async () => {
            try {
                const news = await this.fetchNews();
                if (news.length > 0) {
                    const latestNews = news[0];
                    await channel.send(`🔥 חדשות סייבר חמות!\n${latestNews.title}\n${latestNews.link}`);
                }
            } catch (error) {
                console.error('Error in scheduled news fetch:', error);
            }
        });
    }

    getVulnerabilityNews() {
        return this.latestNews.filter(news =>
            news.title.toLowerCase().includes('vulnerability') ||
            news.title.toLowerCase().includes('exploit') ||
            news.title.toLowerCase().includes('cve')
        );
    }
}

module.exports = NewsService;