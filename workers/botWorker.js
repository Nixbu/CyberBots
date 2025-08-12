const { workerData, parentPort } = require('worker_threads');
const DiscordBot = require('../index.js');

async function runBot() {
    try {
        const bot = new DiscordBot(workerData);
        await bot.start();
        parentPort.postMessage(`Bot ${workerData.name} started successfully`);
    } catch (error) {
        parentPort.postMessage(`Error starting bot ${workerData.name}: ${error.message}`);
        throw error;
    }
}

runBot().catch(console.error);