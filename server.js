const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 8888;
const BOT_TOKEN = process.env.BOT_TOKEN || ''; // Для верификации Telegram

// Файл для хранения рекордов
const SCORES_FILE = path.join(__dirname, 'scores.json');

// Загрузка рекордов
let leaderboard = [];
try {
    if (fs.existsSync(SCORES_FILE)) {
        leaderboard = JSON.parse(fs.readFileSync(SCORES_FILE, 'utf8'));
    }
} catch (e) {
    console.log('Создаём новую таблицу рекордов');
    leaderboard = [];
}

// Сохранение рекордов
function saveScores() {
    fs.writeFileSync(SCORES_FILE, JSON.stringify(leaderboard.slice(0, 100), null, 2));
}

// Добавление рекорда
function addScore(userData) {
    const { userId, username, firstName, lastName, score, mushrooms, timestamp } = userData;
    
    // Ищем существующий рекорд пользователя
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
        // Обновляем только если новый рекорд лучше
        if (score > leaderboard[existingIndex].score) {
            leaderboard[existingIndex] = entry;
        }
    } else {
        leaderboard.push(entry);
    }
    
    // Сортируем по очкам (убывание)
    leaderboard.sort((a, b) => b.score - a.score);
    
    // Оставляем только топ-100
    leaderboard = leaderboard.slice(0, 100);
    
    saveScores();
    return leaderboard.findIndex(e => e.userId === userId) + 1; // Возвращаем место
}

// Получение топ-10
function getTop10() {
    return leaderboard.slice(0, 10).map((entry, index) => ({
        rank: index + 1,
        ...entry,
        displayName: entry.firstName + (entry.lastName ? ' ' + entry.lastName : '')
    }));
}

// Получение места пользователя
function getUserRank(userId) {
    const index = leaderboard.findIndex(e => e.userId === userId);
    return index >= 0 ? index + 1 : null;
}

const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif'
};

const server = http.createServer((req, res) => {
    // CORS для всех запросов
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }
    
    // API Endpoints
    if (req.url === '/api/leaderboard' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            top: getTop10(),
            total: leaderboard.length
        }));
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
                res.end(JSON.stringify({ 
                    success: true, 
                    rank,
                    top: getTop10()
                }));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid data' }));
            }
        });
        return;
    }
    
    if (req.url === '/api/rank' && req.method === 'GET') {
        const url = new URL(req.url, `http://${req.headers.host}`);
        const userId = url.searchParams.get('userId');
        const rank = getUserRank(userId);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ rank }));
        return;
    }
    
    // Статические файлы
    let filePath = '.' + req.url;
    if (filePath === './') {
        filePath = './index.html';
    }
    
    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = mimeTypes[extname] || 'application/octet-stream';
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1>', 'utf-8');
            } else {
                res.writeHead(500);
                res.end('Server Error: ' + error.code, 'utf-8');
            }
        } else {
            res.writeHead(200, { 
                'Content-Type': contentType,
                'Access-Control-Allow-Origin': '*'
            });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🎮 Telegram Mini App сервер запущен!`);
    console.log(`📍 Локально: http://localhost:${PORT}`);
    console.log(`👥 Игроков в таблице: ${leaderboard.length}`);
    
    const { networkInterfaces } = require('os');
    const nets = networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) {
                console.log(`🌐 Сеть:     http://${net.address}:${PORT}`);
            }
        }
    }
});
