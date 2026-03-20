const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 8443;

const key = fs.readFileSync('/etc/letsencrypt/live/vaso.zapto.org/privkey.pem');
const cert = fs.readFileSync('/etc/letsencrypt/live/vaso.zapto.org/fullchain.pem');

const SCORES_FILE = path.join(__dirname, 'scores.json');
let leaderboard = [];
try {
    if (fs.existsSync(SCORES_FILE)) {
        leaderboard = JSON.parse(fs.readFileSync(SCORES_FILE, 'utf8'));
    }
} catch (e) {
    leaderboard = [];
}

function saveScores() {
    fs.writeFileSync(SCORES_FILE, JSON.stringify(leaderboard.slice(0, 100), null, 2));
}

function addScore(userData) {
    const { userId, username, firstName, lastName, score, mushrooms, timestamp } = userData;
    const existingIndex = leaderboard.findIndex(entry => entry.userId === userId);
    const entry = {
        userId,
        username: username || 'Аноним',
        firstName: firstName || 'Игрок',
        lastName: lastName || '',
        score,
        mushrooms: mushrooms || 0,
        timestamp: timestamp || Date.now()
    };
    if (existingIndex >= 0) {
        if (score > leaderboard[existingIndex].score) {
            leaderboard[existingIndex] = entry;
        }
    } else {
        leaderboard.push(entry);
    }
    leaderboard.sort((a, b) => b.score - a.score);
    leaderboard = leaderboard.slice(0, 100);
    saveScores();
    return leaderboard.findIndex(e => e.userId === userId) + 1;
}

function getTop10() {
    return leaderboard.slice(0, 10).map((entry, index) => ({
        rank: index + 1,
        ...entry,
        displayName: entry.firstName + (entry.lastName ? ' ' + entry.lastName : '')
    }));
}

const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json'
};

const server = https.createServer({ key, cert }, (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }
    
    if (req.url === '/api/leaderboard' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ top: getTop10(), total: leaderboard.length }));
        return;
    }
    
    if (req.url === '/api/score' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const rank = addScore(data);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, rank, top: getTop10() }));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid data' }));
            }
        });
        return;
    }
    
    let filePath = '.' + req.url;
    if (filePath === './') filePath = './index.html';
    
    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = mimeTypes[extname] || 'application/octet-stream';
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            res.writeHead(404);
            res.end('Not found');
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🔒 HTTPS сервер на https://vaso.zapto.org:${PORT}`);
    console.log(`👥 Игроков: ${leaderboard.length}`);
});
