const { Worker } = require('worker_threads');
const path = require('path');
const { bots } = require('./config/bots');

async function startBots() {
    const workers = [];

    for (const botConfig of bots) {
        const worker = new Worker('./workers/botWorker.js', {
            workerData: botConfig
        });

        worker.on('message', (message) => {
            console.log(`[${botConfig.name}] ${message}`);
        });

        worker.on('error', (error) => {
            console.error(`[${botConfig.name}] Error:`, error);
        });

        workers.push(worker);
    }

    process.on('SIGINT', async () => {
        console.log('Shutting down bots...');
        for (const worker of workers) {
            worker.terminate();
        }
        process.exit(0);
    });
}

startBots().catch(console.error);