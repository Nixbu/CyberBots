const cheerio = require('cheerio');
const axios = require('axios');
const { convert } = require('html-to-text');

class ContentService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 30000,
            headers: {
                'User-Agent': 'CyberNewsBot/1.0 (Compatible; RSS Reader)',
                'Accept': 'application/rss+xml, application/xml, application/json, text/html',
            }
        });

        // RSS feeds mapping
        this.rssFeeds = {
            'securityweek.com': 'https://www.securityweek.com/feed/',
            'thehackernews.com': 'https://feeds.feedburner.com/TheHackersNews',
            'bleepingcomputer.com': 'https://www.bleepingcomputer.com/feed/',
            // Add more RSS feeds as needed
        };
    }

    async fetchArticleContent(url) {
        try {
            const domain = new URL(url).hostname;

            // Try RSS feed first
            if (this.rssFeeds[domain]) {
                const article = await this.fetchFromRSS(url, domain);
                if (article) return article;
            }

            // If RSS fails or not available, try the official API if exists
            const apiArticle = await this.fetchFromAPI(url, domain);
            if (apiArticle) return apiArticle;

            // Last resort - direct fetch with proper headers
            return await this.fetchDirect(url);

        } catch (error) {
            console.error('Error fetching article:', error);
            throw error;
        }
    }

    async fetchFromRSS(url, domain) {
        try {
            const feedUrl = this.rssFeeds[domain];
            const response = await this.axiosInstance.get(feedUrl);
            const $ = cheerio.load(response.data, { xmlMode: true });

            const urlPath = new URL(url).pathname;
            let article = null;

            $('item').each((_, item) => {
                const link = $(item).find('link').text();
                if (link.includes(urlPath)) {
                    article = {
                        title: $(item).find('title').text(),
                        content: convert($(item).find('description').text()),
                        url: link,
                        source: `${domain} (RSS)`
                    };
                    return false;
                }
            });

            return article;
        } catch (error) {
            console.log(`RSS fetch failed for ${domain}:`, error.message);
            return null;
        }
    }

    async fetchFromAPI(url, domain) {
        // Example for specific site APIs
        switch (domain) {
            case 'thehackernews.com':
                // TheHackerNews might have a public API
                return null;
            case 'bleepingcomputer.com':
                // BleepingComputer might have a public API
                return null;
            default:
                return null;
        }
    }

    async fetchDirect(url) {
        const response = await this.axiosInstance.get(url);
        const $ = cheerio.load(response.data);

        // Remove unnecessary elements
        $('script, style, iframe, nav, footer, .ads, #comments').remove();

        // Try to find the main content
        const selectors = [
            'article',
            '.article-content',
            '.post-content',
            '.entry-content',
            '[itemprop="articleBody"]'
        ];

        let content = '';
        for (const selector of selectors) {
            const element = $(selector);
            if (element.length) {
                content = element.text().trim();
                break;
            }
        }

        return {
            title: $('h1').first().text().trim(),
            content: convert(content),
            url: url,
            source: new URL(url).hostname
        };
    }
}

module.exports = ContentService;