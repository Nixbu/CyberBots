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
}

module.exports = HackingPersona;