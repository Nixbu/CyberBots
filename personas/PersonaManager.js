const CyberNewsPersona = require('./CyberNewsPersona');
const HackingPersona = require('./HackingPersona');

class PersonaManager {
    constructor() {
        this.personas = new Map();
        this.initializePersonas();
    }

    initializePersonas() {
        this.personas.set('news', new CyberNewsPersona());
        this.personas.set('hacking', new HackingPersona());
    }

    getPersona(type) {
        return this.personas.get(type) || this.personas.get('hacking');
    }

    listPersonas() {
        return Array.from(this.personas.keys());
    }
}

module.exports = PersonaManager;