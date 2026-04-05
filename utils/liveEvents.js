// utils/liveEvents.js
const clients = [];

function subscribe(req, res) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    clients.push(res);

    req.on('close', () => {
        clients.splice(clients.indexOf(res), 1);
    });
}

function broadcast(event) {
    clients.forEach(client => {
        client.write(`data: ${JSON.stringify(event)}\n\n`);
    });
}

module.exports = { subscribe, broadcast };