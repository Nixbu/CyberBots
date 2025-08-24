// debug-rss.js - Debug script for RSS date filtering issues
require('dotenv').config();
const NewsService = require('./src/services/NewsService');
const Parser = require('rss-parser');

class RSSDebugger {
    constructor() {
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
    }

    async debugSpecificFeed(feedUrl, feedName) {
        console.log(`\n🔍 Debugging RSS Feed: ${feedName}`);
        console.log(`🌐 URL: ${feedUrl}`);
        console.log('=' * 60);

        try {
            const feedData = await this.parser.parseURL(feedUrl);

            console.log(`\n📊 Feed Overview:`);
            console.log(`   Title: ${feedData.title}`);
            console.log(`   Description: ${feedData.description}`);
            console.log(`   Total Items: ${feedData.items?.length || 0}`);
            console.log(`   Language: ${feedData.language || 'unknown'}`);

            if (!feedData.items || feedData.items.length === 0) {
                console.log('❌ No items found in feed');
                return;
            }

            // Analyze first 10 items in detail
            console.log(`\n📅 Date Analysis (first 10 items):`);

            const now = new Date();
            const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

            for (let i = 0; i < Math.min(10, feedData.items.length); i++) {
                const item = feedData.items[i];
                console.log(`\n--- Item ${i + 1} ---`);
                console.log(`Title: ${item.title?.substring(0, 80)}...`);

                // Show all available date fields
                const dateFields = {
                    'pubDate': item.pubDate,
                    'published': item.published,
                    'updated': item.updated,
                    'dcDate': item.dcDate,
                    'isoDate': item.isoDate,
                    'date': item.date
                };

                console.log('Available date fields:');
                Object.entries(dateFields).forEach(([field, value]) => {
                    if (value) {
                        console.log(`   ${field}: ${value} (type: ${typeof value})`);
                    }
                });

                // Try to parse date
                const parsedDate = this.parseDate(item, feedName);
                if (parsedDate) {
                    const ageInDays = Math.floor((now - parsedDate) / (1000 * 60 * 60 * 24));
                    const isRecent = parsedDate > twoWeeksAgo;
                    console.log(`✅ Parsed Date: ${parsedDate.toISOString()}`);
                    console.log(`   Age: ${ageInDays} days`);
                    console.log(`   Recent (within 14 days): ${isRecent ? '✅ YES' : '❌ NO'}`);
                } else {
                    console.log('❌ Failed to parse any date');
                }
            }

            // Summary statistics
            console.log(`\n📈 Summary Statistics:`);
            const parsedDates = feedData.items.map(item => this.parseDate(item, feedName)).filter(Boolean);
            const recentItems = parsedDates.filter(date => date > twoWeeksAgo);

            console.log(`   Items with valid dates: ${parsedDates.length}/${feedData.items.length}`);
            console.log(`   Items within 14 days: ${recentItems.length}/${parsedDates.length}`);

            if (parsedDates.length > 0) {
                const oldestDate = new Date(Math.min(...parsedDates));
                const newestDate = new Date(Math.max(...parsedDates));
                console.log(`   Date range: ${oldestDate.toISOString()} to ${newestDate.toISOString()}`);
            }

        } catch (error) {
            console.error('❌ Error debugging feed:', error);
        }
    }

    parseDate(item, feedName) {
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

                if (typeof dateStr === 'string') {
                    const cleanDateStr = dateStr
                        .replace(/\s+\([^)]+\)$/, '')
                        .replace(/\s+[A-Z]{3,4}$/, '')
                        .trim();

                    parsedDate = new Date(cleanDateStr);
                } else if (dateStr instanceof Date) {
                    parsedDate = dateStr;
                } else {
                    parsedDate = new Date(dateStr);
                }

                if (parsedDate && !isNaN(parsedDate.getTime())) {
                    const now = new Date();
                    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
                    const oneDayFuture = new Date(now.getTime() + 24 * 60 * 60 * 1000);

                    if (parsedDate >= oneYearAgo && parsedDate <= oneDayFuture) {
                        return parsedDate;
                    }
                }
            } catch (error) {
                continue;
            }
        }

        return null;
    }

    async compareNewsServices() {
        console.log('\n🔬 Comparing NewsService implementations...\n');

        // Test with different configurations
        const configs = [
            { name: 'Cybersecurity Only', categories: ['cybersecurity'] },
            { name: 'Cloud Security Only', categories: ['cloudsecurity'] },
            { name: 'All Categories', categories: ['cybersecurity', 'cloudsecurity', 'aisecurity', 'malware', 'vulnerabilities'] }
        ];

        for (const config of configs) {
            console.log(`\n--- Testing: ${config.name} ---`);

            try {
                const newsService = new NewsService(config.categories);
                newsService.enableDebugMode();

                const news = await newsService.fetchNews(true);
                console.log(`Results: ${news.length} items`);

                // Group by source
                const sourceStats = {};
                news.forEach(item => {
                    sourceStats[item.source] = (sourceStats[item.source] || 0) + 1;
                });

                console.log('Items per source:', sourceStats);

            } catch (error) {
                console.error(`Error testing ${config.name}:`, error);
            }
        }
    }
}

// Main execution
async function main() {
    const debugger1 = new RSSDebugger();

    console.log('🐛 RSS Date Filtering Debug Tool');
    console.log('================================\n');

    // Get command line arguments
    const args = process.argv.slice(2);

    if (args.length === 0) {
        console.log('Usage:');
        console.log('  node debug-rss.js wiz        # Debug Wiz.io specifically');
        console.log('  node debug-rss.js all        # Test all feeds');
        console.log('  node debug-rss.js compare    # Compare configurations');
        return;
    }

    const command = args[0].toLowerCase();

    switch (command) {
        case 'wiz':
            await debugger1.debugSpecificFeed('https://www.wiz.io/feed/rss.xml', 'Wiz.io');
            break;

        case 'all':
            const feeds = [
                { url: 'https://feeds.feedburner.com/TheHackersNews', name: 'TheHackerNews' },
                { url: 'https://www.securityweek.com/feed/', name: 'SecurityWeek' },
                { url: 'https://www.bleepingcomputer.com/feed/', name: 'BleepingComputer' },
                { url: 'https://www.wiz.io/feed/rss.xml', name: 'Wiz.io' }
            ];

            for (const feed of feeds) {
                await debugger1.debugSpecificFeed(feed.url, feed.name);
                console.log('\n' + '='.repeat(80));
            }
            break;

        case 'compare':
            await debugger1.compareNewsServices();
            break;

        default:
            console.log('Unknown command. Use: wiz, all, or compare');
    }
}

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}

module.exports = RSSDebugger;