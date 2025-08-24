// src/services/NewsService.js - Fixed version with better date handling
const Parser = require('rss-parser');
const schedule = require('node-schedule');
const rssConfig = require('../config/rssFeeds');

class NewsService {
    constructor(categories = ['cybersecurity']) {
        this.parser = new Parser({
            customFields: {
                item: [
                    ['pubDate', 'pubDate'],
                    ['dc:date', 'dcDate'],
                    ['published', 'published'],
                    ['updated', 'updated']
                ]
            }
        });
        this.newsFeeds = this.loadFeedsByCategories(categories);

        // Cache settings
        this.cache = {
            news: [],
            lastUpdate: null,
            ttl: 15 * 60 * 1000 // 15 minutes TTL
        };

        // Settings
        this.maxRetries = 3;
        this.requestTimeout = 10000; // 10 seconds
        this.duplicateThreshold = 0.8; // 80% similarity threshold
        this.dateFilterDays = 14; // Extended to 14 days to catch more items

        // Statistics
        this.stats = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            duplicatesFiltered: 0
        };

        // Debug logging for date issues
        this.debugMode = process.env.NEWS_DEBUG === 'true';
    }

    /**
     * Fetch news with caching support
     */
    async fetchNews(forceRefresh = false) {
        console.log('Starting news fetch...');

        // Check cache first
        if (!forceRefresh && this.isCacheValid()) {
            console.log(`Returning cached news (${this.cache.news.length} items)`);
            return this.cache.news;
        }

        let allNews = [];
        this.stats.totalRequests++;

        for (const feed of this.newsFeeds) {
            try {
                console.log(`Fetching news from ${feed.name}...`);
                const feedNews = await this.fetchFromFeed(feed);

                if (feedNews && feedNews.length > 0) {
                    allNews = [...allNews, ...feedNews];
                    feed.retryCount = 0; // Reset retry count on success
                    console.log(`✅ Successfully fetched ${feedNews.length} items from ${feed.name}`);
                } else {
                    console.log(`⚠️ No news items from ${feed.name}`);
                }

            } catch (error) {
                await this.handleFeedError(feed, error);
            }
        }

        // Process and cache results
        const processedNews = this.processNewsItems(allNews);
        this.updateCache(processedNews);

        console.log(`📰 Total news fetched: ${processedNews.length} items`);
        console.log(`🔄 Duplicates filtered: ${this.stats.duplicatesFiltered}`);

        this.stats.successfulRequests++;
        return processedNews;
    }

    /**
     * Fetch news from a single RSS feed with improved date parsing
     */
    async fetchFromFeed(feed) {
        try {
            // Set timeout for parser
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.requestTimeout);

            const feedData = await this.parser.parseURL(feed.url);
            clearTimeout(timeoutId);

            const items = feedData.items.map(item => {
                const parsedDate = this.parseItemDate(item, feed.name);

                return {
                    id: this.generateItemId(item),
                    title: this.cleanTitle(item.title),
                    link: item.link,
                    description: item.contentSnippet?.substring(0, 200) || item.content?.substring(0, 200) || '',
                    date: parsedDate,
                    source: feed.name,
                    categories: item.categories || [],
                    feedUrl: feed.url,
                    // Add content hash for duplicate detection
                    contentHash: this.generateContentHash(item.title, item.contentSnippet || item.content)
                };
            }).filter(item => item.date !== null); // Filter out items with invalid dates

            if (this.debugMode && feed.name === 'Wiz.io') {
                console.log(`🐛 Debug - Wiz.io items analysis:`);
                console.log(`   Raw items: ${feedData.items.length}`);
                console.log(`   Parsed items: ${items.length}`);
                console.log(`   Sample dates:`, items.slice(0, 3).map(i => ({
                    title: i.title.substring(0, 50),
                    date: i.date,
                    age: this.getAgeInDays(i.date)
                })));
            }

            return items;

        } catch (error) {
            throw new Error(`Feed fetch failed: ${error.message}`);
        }
    }

    /**
     * Enhanced date parsing with multiple fallbacks
     */
    parseItemDate(item, feedName) {
        const dateSources = [
            item.pubDate,
            item.published,
            item.updated,
            item.dcDate,
            item.isoDate,
            item.date
        ];

        for (const dateStr of dateSources) {
            if (!dateStr) continue;

            try {
                let parsedDate;

                // Handle different date formats
                if (typeof dateStr === 'string') {
                    // Clean up common date format issues
                    const cleanDateStr = dateStr
                        .replace(/\s+\([^)]+\)$/, '') // Remove timezone names in parentheses
                        .replace(/\s+[A-Z]{3,4}$/, '') // Remove timezone abbreviations
                        .trim();

                    parsedDate = new Date(cleanDateStr);
                } else if (dateStr instanceof Date) {
                    parsedDate = dateStr;
                } else {
                    parsedDate = new Date(dateStr);
                }

                // Validate the parsed date
                if (parsedDate && !isNaN(parsedDate.getTime())) {
                    // Check if date is reasonable (not in future, not too old)
                    const now = new Date();
                    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
                    const oneDayFuture = new Date(now.getTime() + 24 * 60 * 60 * 1000);

                    if (parsedDate >= oneYearAgo && parsedDate <= oneDayFuture) {
                        if (this.debugMode && feedName === 'Wiz.io') {
                            console.log(`✅ Successfully parsed date for ${feedName}: ${dateStr} -> ${parsedDate}`);
                        }
                        return parsedDate;
                    }
                }
            } catch (error) {
                if (this.debugMode) {
                    console.log(`⚠️ Date parse error for ${feedName}: ${dateStr} - ${error.message}`);
                }
                continue;
            }
        }

        if (this.debugMode) {
            console.log(`❌ Failed to parse any date for ${feedName} item:`, {
                title: item.title?.substring(0, 50),
                availableDates: dateSources.filter(d => d)
            });
        }

        return null;
    }

    /**
     * Process news items with improved date filtering
     */
    processNewsItems(newsItems) {
        console.log(`Processing ${newsItems.length} raw news items...`);

        // Remove duplicates first
        const uniqueNews = this.removeDuplicates(newsItems);

        // Sort by date (newest first)
        const sortedNews = uniqueNews.sort((a, b) => b.date - a.date);

        // Apply date filter with debug logging
        const cutoffDate = new Date(Date.now() - this.dateFilterDays * 24 * 60 * 60 * 1000);
        const recentNews = sortedNews.filter(item => {
            const isRecent = item.date > cutoffDate;

            if (this.debugMode && !isRecent) {
                const ageInDays = this.getAgeInDays(item.date);
                if (ageInDays < 30) { // Only log items that are less than 30 days old
                    console.log(`🗓️ Filtered out item (${ageInDays} days old): ${item.title.substring(0, 50)}`);
                }
            }

            return isRecent;
        });

        // Validate items
        const validNews = recentNews.filter(this.isValidNewsItem.bind(this));

        // Group by source for debug
        if (this.debugMode) {
            const sourceStats = {};
            validNews.forEach(item => {
                sourceStats[item.source] = (sourceStats[item.source] || 0) + 1;
            });
            console.log(`📊 Items per source:`, sourceStats);
        }

        console.log(`📊 Processing results:
        - Original: ${newsItems.length}
        - After deduplication: ${uniqueNews.length}
        - After date filter (${this.dateFilterDays} days): ${recentNews.length}
        - After validation: ${validNews.length}
        - Date cutoff: ${cutoffDate.toISOString()}`);

        return validNews;
    }

    /**
     * Get age of item in days
     */
    getAgeInDays(date) {
        const now = new Date();
        const diffMs = now - date;
        return Math.floor(diffMs / (24 * 60 * 60 * 1000));
    }

    /**
     * Remove duplicate news items
     */
    removeDuplicates(newsItems) {
        const seen = new Set();
        const unique = [];
        let duplicateCount = 0;

        for (const item of newsItems) {
            // Check by content hash first
            if (seen.has(item.contentHash)) {
                duplicateCount++;
                continue;
            }

            // Check for similar titles
            const isDuplicate = unique.some(existingItem =>
                this.calculateSimilarity(item.title, existingItem.title) > this.duplicateThreshold
            );

            if (!isDuplicate) {
                seen.add(item.contentHash);
                unique.push(item);
            } else {
                duplicateCount++;
            }
        }

        this.stats.duplicatesFiltered += duplicateCount;
        return unique;
    }

    /**
     * Get vulnerability-specific news
     */
    getVulnerabilityNews() {
        const vulnerabilityKeywords = [
            'vulnerability', 'exploit', 'cve', 'patch', 'security flaw',
            'zero-day', 'buffer overflow', 'injection', 'bypass', 'rce',
            'privilege escalation', 'authentication bypass'
        ];

        return this.cache.news.filter(item => {
            const content = `${item.title} ${item.description}`.toLowerCase();
            return vulnerabilityKeywords.some(keyword => content.includes(keyword));
        }).slice(0, 10);
    }

    /**
     * Schedule automatic news fetching
     */
    scheduleNewsFetch(channel) {
        if (!channel?.send || typeof channel.send !== 'function') {
            console.error('❌ Invalid channel provided for news scheduling');
            return;
        }

        console.log('🕒 Setting up news scheduling...');

        // Initial fetch
        this.fetchNews(true).then(() => {
            console.log('✅ Initial news fetch completed');
        }).catch(error => {
            console.error('❌ Initial news fetch failed:', error);
        });

        // Schedule updates every 30 minutes
        const job = schedule.scheduleJob('*/30 * * * *', async () => {
            try {
                console.log('⏰ Scheduled news fetch starting...');
                const news = await this.fetchNews();

                if (news.length > 0) {
                    const newItems = this.getNewItemsSinceLastNotification();

                    if (newItems.length > 0) {
                        const latestNews = newItems[0];
                        await channel.send(`🔥 חדשות סייבר חמות!\n**${latestNews.title}**\n🔗 ${latestNews.link}`);
                        this.lastNotificationTime = Date.now();
                    }
                }
            } catch (error) {
                console.error('❌ Error in scheduled news fetch:', error);
                this.stats.failedRequests++;
            }
        });

        console.log('✅ News scheduling configured - updates every 30 minutes');
        return job;
    }

    /**
     * Get news items that are newer than last notification
     */
    getNewItemsSinceLastNotification() {
        if (!this.lastNotificationTime) {
            this.lastNotificationTime = Date.now();
            return this.cache.news.slice(0, 1);
        }

        const lastNotification = new Date(this.lastNotificationTime);
        return this.cache.news.filter(item => item.date > lastNotification);
    }

    /**
     * Handle feed fetch errors with retry logic
     */
    async handleFeedError(feed, error) {
        feed.retryCount++;
        console.error(`❌ Error fetching ${feed.name} (attempt ${feed.retryCount}):`, error.message);

        if (feed.retryCount < this.maxRetries) {
            console.log(`🔄 Retrying ${feed.name} in 5 seconds...`);
            await this.sleep(5000);

            try {
                const retryNews = await this.fetchFromFeed(feed);
                console.log(`✅ Retry successful for ${feed.name}`);
                return retryNews;
            } catch (retryError) {
                console.error(`❌ Retry failed for ${feed.name}:`, retryError.message);
            }
        } else {
            console.error(`🚫 Max retries exceeded for ${feed.name}`);
            feed.retryCount = 0;
        }

        this.stats.failedRequests++;
        return [];
    }

    /**
     * Cache management methods
     */
    isCacheValid() {
        return this.cache.lastUpdate &&
            (Date.now() - this.cache.lastUpdate) < this.cache.ttl &&
            this.cache.news.length > 0;
    }

    updateCache(newsItems) {
        this.cache.news = newsItems;
        this.cache.lastUpdate = Date.now();
        console.log(`💾 Cache updated with ${newsItems.length} items`);
    }

    clearCache() {
        this.cache.news = [];
        this.cache.lastUpdate = null;
        console.log('🗑️ Cache cleared');
    }

    /**
     * Utility methods
     */
    generateItemId(item) {
        return `${item.link}_${item.pubDate || item.published || Date.now()}`.replace(/[^a-zA-Z0-9]/g, '_');
    }

    generateContentHash(title, description) {
        const content = `${title || ''}${description || ''}`.toLowerCase();
        return this.simpleHash(content);
    }

    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(36);
    }

    cleanTitle(title) {
        if (!title) return '';
        return title.trim()
            .replace(/^\[.*?\]\s*/, '')
            .replace(/\s+/g, ' ');
    }

    calculateSimilarity(str1, str2) {
        const longer = str1.length > str2.length ? str1 : str2;
        const shorter = str1.length > str2.length ? str2 : str1;

        if (longer.length === 0) return 1.0;

        const distance = this.levenshteinDistance(longer, shorter);
        return (longer.length - distance) / longer.length;
    }

    levenshteinDistance(str1, str2) {
        const matrix = [];

        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }

        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }

        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }

        return matrix[str2.length][str1.length];
    }

    isValidNewsItem(item) {
        return item.title &&
            item.title.length > 5 &&
            item.link &&
            item.link.startsWith('http') &&
            item.date &&
            item.date instanceof Date &&
            !isNaN(item.date.getTime());
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Get service statistics
     */
    getStats() {
        return {
            ...this.stats,
            cacheSize: this.cache.news.length,
            cacheAge: this.cache.lastUpdate ? Date.now() - this.cache.lastUpdate : null,
            feedsConfigured: this.newsFeeds.length,
            dateFilterDays: this.dateFilterDays
        };
    }

    /**
     * Enhanced health check method
     */
    async healthCheck() {
        const health = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            cache: {
                valid: this.isCacheValid(),
                itemCount: this.cache.news.length,
                lastUpdate: this.cache.lastUpdate
            },
            feeds: {},
            stats: this.getStats(),
            dateFilter: {
                cutoffDate: new Date(Date.now() - this.dateFilterDays * 24 * 60 * 60 * 1000).toISOString(),
                filterDays: this.dateFilterDays
            }
        };

        // Test each feed
        for (const feed of this.newsFeeds) {
            try {
                const testResult = await this.fetchFromFeed({ ...feed, retryCount: 0 });
                health.feeds[feed.name] = {
                    status: 'ok',
                    itemCount: testResult ? testResult.length : 0,
                    recentItems: testResult ? testResult.filter(item =>
                        item.date > new Date(Date.now() - this.dateFilterDays * 24 * 60 * 60 * 1000)
                    ).length : 0
                };
            } catch (error) {
                health.feeds[feed.name] = {
                    status: 'error',
                    error: error.message
                };
                health.status = 'degraded';
            }
        }

        return health;
    }

    /**
     * Load feeds by categories with validation
     */
    loadFeedsByCategories(categories) {
        let feeds = [];

        categories.forEach(category => {
            if (rssConfig[category]) {
                feeds = [...feeds, ...rssConfig[category].map(feed => ({
                    ...feed,
                    retryCount: 0
                }))];
            } else {
                console.warn(`⚠️ Category '${category}' not found in RSS config`);
            }
        });

        console.log(`📡 Loaded ${feeds.length} RSS feeds from categories: ${categories.join(', ')}`);
        return feeds;
    }

    /**
     * Test RSS feed with enhanced debugging
     */
    async testRSSFeed(url, name = 'Test Feed') {
        console.log(`🧪 Testing RSS feed: ${name}`);
        console.log(`🔗 URL: ${url}`);

        try {
            const startTime = Date.now();
            const feedData = await this.parser.parseURL(url);
            const responseTime = Date.now() - startTime;

            // Parse dates for analysis
            const itemsWithDates = feedData.items?.map(item => {
                const parsedDate = this.parseItemDate(item, name);
                return {
                    ...item,
                    parsedDate,
                    ageInDays: parsedDate ? this.getAgeInDays(parsedDate) : null
                };
            }) || [];

            const recentItems = itemsWithDates.filter(item =>
                item.parsedDate && this.getAgeInDays(item.parsedDate) <= this.dateFilterDays
            );

            const result = {
                success: true,
                name: name,
                url: url,
                title: feedData.title,
                description: feedData.description,
                itemCount: feedData.items?.length || 0,
                recentItemCount: recentItems.length,
                responseTime: `${responseTime}ms`,
                lastItemDate: feedData.items?.[0]?.pubDate || null,
                language: feedData.language || 'unknown',
                sampleItems: recentItems.slice(0, 3).map(item => ({
                    title: item.title,
                    date: item.pubDate,
                    parsedDate: item.parsedDate,
                    age: item.ageInDays
                }))
            };

            console.log('✅ RSS Feed Test Results:');
            console.log(`   Title: ${result.title}`);
            console.log(`   Total Items: ${result.itemCount}`);
            console.log(`   Recent Items (${this.dateFilterDays} days): ${result.recentItemCount}`);
            console.log(`   Response Time: ${result.responseTime}`);

            return result;

        } catch (error) {
            console.error('❌ RSS Feed Test Failed:', error.message);
            return {
                success: false,
                name: name,
                url: url,
                error: error.message
            };
        }
    }

    /**
     * Enable debug mode for troubleshooting
     */
    enableDebugMode() {
        this.debugMode = true;
        console.log('🐛 Debug mode enabled for NewsService');
    }

    /**
     * Disable debug mode
     */
    disableDebugMode() {
        this.debugMode = false;
        console.log('✅ Debug mode disabled for NewsService');
    }
}

module.exports = NewsService;