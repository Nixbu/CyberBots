module.exports = {
    proxies: [
        // Free proxies (יש לעדכן את הרשימה באופן קבוע)
        'http://proxy1.example.com:8080',
        'http://proxy2.example.com:8080',
        // או להשתמש בשירות proxy מסחרי כמו:
        // 'http://username:password@proxy.service.com:8080'
    ],

    // Proxy rotation settings
    rotationSettings: {
        maxRetries: 3,
        rotateOnStatusCodes: [403, 429, 503],
        rotateOnErrors: ['ECONNREFUSED', 'ETIMEDOUT'],
        timeoutMs: 30000
    }
};