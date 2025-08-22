// src/config/rssFeeds.js
module.exports = {
    cybersecurity: [
        {
            name: 'TheHackerNews',
            url: 'https://feeds.feedburner.com/TheHackersNews',
            category: 'general',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'SecurityWeek',
            url: 'https://www.securityweek.com/feed/',
            category: 'enterprise',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'BleepingComputer',
            url: 'https://www.bleepingcomputer.com/feed/',
            category: 'general',
            priority: 'high',
            language: 'en'
        },

        {
            name: 'Wiz.io',
            url: 'https://www.wiz.io/feed/rss.xml',
            category: 'cloud-security',
            priority: 'high',
            language: 'en'
        },


    ],

    // קטגוריות נוספות
    malware: [
        {
            name: 'MalwareBytes Labs',
            url: 'https://www.malwarebytes.com/blog/feed/',
            category: 'malware',
            priority: 'medium',
            language: 'en'
        }
    ],

    vulnerabilities: [
        {
            name: 'CVE Details',
            url: 'https://www.cvedetails.com/rss-feed.php',
            category: 'vulnerabilities',
            priority: 'high',
            language: 'en'
        }
    ]
};