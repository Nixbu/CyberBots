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
        this.init();
    }

    async init() {
        await this.fetchNews();
        // Update news every 30 minutes
        schedule.scheduleJob('*/30 * * * *', async () => {
            await this.fetchNews();
        });
    }

    async fetchNews() {
        try {
            const allNews = [];
            for (const feed of this.newsFeeds) {
                try {
                    console.log(`Fetching news from ${feed.name}...`);
                    const feedData = await this.parser.parseURL(feed.url);
                    const items = feedData.items.slice(0, 5).map(item => ({
                        title: item.title,
                        link: item.link,
                        source: feed.name,
                        pubDate: new Date(item.pubDate),
                        description: item.contentSnippet || item.description
                    }));
                    allNews.push(...items);
                } catch (feedError) {
                    console.error(`Error fetching from ${feed.name}:`, feedError);
                }
            }

            // Sort by date
            allNews.sort((a, b) => b.pubDate - a.pubDate);
            this.latestNews = allNews;
            console.log(`Fetched ${allNews.length} news items`);
            return allNews;
        } catch (error) {
            console.error('Error in fetchNews:', error);
            return this.latestNews; // Return cached news if fetch fails
        }
    }

    getLatestNews(count = 5) {
        return this.latestNews.slice(0, count);
    }

    getVulnerabilityNews() {
        return this.latestNews.filter(item =>
            item.title.toLowerCase().includes('vulnerability') ||
            item.title.toLowerCase().includes('cve') ||
            item.title.toLowerCase().includes('exploit') ||
            item.title.toLowerCase().includes('breach')
        );
    }

    scheduleNewsFetch(channel) {
        schedule.scheduleJob('*/30 * * * *', async () => {
            const news = await this.fetchNews();
            if (news.length > 0) {
                const latestNews = news[0];
                await channel.send(`🔥 חדשות סייבר חמות!\n${latestNews.title}\n${latestNews.link}`);
            }
        });
    }
}

module.exports = NewsService;