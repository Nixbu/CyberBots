// src/config/rssFeeds.js - Enhanced with categorized feeds
module.exports = {
    // General cybersecurity news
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
            name: 'KrebsOnSecurity',
            url: 'https://krebsonsecurity.com/feed/',
            category: 'investigation',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'ThreatPost',
            url: 'https://threatpost.com/feed/',
            category: 'threats',
            priority: 'medium',
            language: 'en'
        },
        {
            name: 'DarkReading',
            url: 'https://www.darkreading.com/rss/all.xml',
            category: 'enterprise',
            priority: 'medium',
            language: 'en'
        }
    ],

    // Cloud security specific feeds
    cloudsecurity: [
        {
            name: 'Wiz.io',
            url: 'https://www.wiz.io/feed/rss.xml',
            category: 'cloud-security',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'AWS Security Blog',
            url: 'https://aws.amazon.com/blogs/security/feed/',
            category: 'aws-security',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Microsoft Security Blog',
            url: 'https://www.microsoft.com/security/blog/feed/',
            category: 'microsoft-security',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Google Cloud Security',
            url: 'https://cloud.google.com/blog/products/identity-security/rss/',
            category: 'gcp-security',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Lacework',
            url: 'https://www.lacework.com/feed/',
            category: 'cloud-security',
            priority: 'medium',
            language: 'en'
        },
        {
            name: 'Palo Alto Prisma Cloud',
            url: 'https://unit42.paloaltonetworks.com/feed/',
            category: 'cloud-security',
            priority: 'medium',
            language: 'en'
        }
    ],

    // AI Security feeds
    aisecurity: [
        {
            name: 'AI Security News',
            url: 'https://aisecuritynews.com/feed/',
            category: 'ai-security',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'OpenAI Safety',
            url: 'https://openai.com/blog/rss.xml',
            category: 'ai-safety',
            priority: 'medium',
            language: 'en'
        },
        {
            name: 'Anthropic Safety',
            url: 'https://www.anthropic.com/news/rss.xml',
            category: 'ai-safety',
            priority: 'medium',
            language: 'en'
        },
        {
            name: 'NIST AI',
            url: 'https://www.nist.gov/news-events/news/rss.xml',
            category: 'ai-standards',
            priority: 'medium',
            language: 'en'
        }
    ],

    // Malware analysis and research
    malware: [
        {
            name: 'MalwareBytes Labs',
            url: 'https://www.malwarebytes.com/blog/feed/',
            category: 'malware',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Kaspersky Securelist',
            url: 'https://securelist.com/feed/',
            category: 'malware-research',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'ESET Research',
            url: 'https://www.welivesecurity.com/feed/',
            category: 'malware-research',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Trend Micro Research',
            url: 'https://blog.trendmicro.com/trendlabs-security-intelligence/feed/',
            category: 'malware-research',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Symantec Security Response',
            url: 'https://symantec-enterprise-blogs.security.com/blogs/threat-intelligence/feed',
            category: 'malware-research',
            priority: 'medium',
            language: 'en'
        },
        {
            name: 'Unit 42',
            url: 'https://unit42.paloaltonetworks.com/feed/',
            category: 'threat-intelligence',
            priority: 'high',
            language: 'en'
        }
    ],

    // Vulnerabilities and exploits
    vulnerabilities: [
        {
            name: 'CVE Details',
            url: 'https://www.cvedetails.com/rss-feed.php',
            category: 'vulnerabilities',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Exploit-DB',
            url: 'https://www.exploit-db.com/rss.xml',
            category: 'exploits',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Zero Day Initiative',
            url: 'https://www.zerodayinitiative.com/blog?format=rss',
            category: 'zero-day',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'Rapid7 Blog',
            url: 'https://blog.rapid7.com/rss/',
            category: 'vulnerability-research',
            priority: 'medium',
            language: 'en'
        }
    ],

    // Incident Response and Forensics
    incidentresponse: [
        {
            name: 'SANS Digital Forensics',
            url: 'https://www.sans.org/blog/?focus-area=digital-forensics&format=xml',
            category: 'forensics',
            priority: 'high',
            language: 'en'
        },
        {
            name: 'FireEye Threat Research',
            url: 'https://www.mandiant.com/resources/blog/rss.xml',
            category: 'threat-intel',
            priority: 'high',
            language: 'en'
        }
    ],

    // Compliance and Governance
    compliance: [
        {
            name: 'NIST Cybersecurity',
            url: 'https://www.nist.gov/news-events/cybersecurity/rss.xml',
            category: 'standards',
            priority: 'medium',
            language: 'en'
        },
        {
            name: 'CISA Alerts',
            url: 'https://www.cisa.gov/cybersecurity-advisories/rss.xml',
            category: 'government-alerts',
            priority: 'high',
            language: 'en'
        }
    ]
};