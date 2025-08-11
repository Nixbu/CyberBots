const BasePersona = require('./BasePersona');

class HackingPersona extends BasePersona {
    constructor() {
        super({
            name: "Noam",
            expertise: "ethical hacking and penetration testing",
            traits: [
                "Excited about new vulnerabilities",
                "Loves explaining exploit techniques",
                "Always emphasizes responsible disclosure",
                "Shares CTF experiences"
            ]
        });
    }

    async generateHackingTip() {
        const tips = [
            'תמיד תבדקו קלט משתמש כדי למנוע SQL Injection',
            'השתמשו ב-HTTPS לכל תקשורת רגישה',
            'הקפידו על עדכוני אבטחה שוטפים',
            'השתמשו בהצפנה חזקה לאחסון סיסמאות',
            'בצעו סריקות אבטחה תקופתיות'
        ];
        return `🔒 טיפ האקינג: ${tips[Math.floor(Math.random() * tips.length)]}`;
    }
}

module.exports = HackingPersona;