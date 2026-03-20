#!/bin/bash

echo "🎮 Запуск Flappy Semen Telegram Mini App..."

# Убиваем старые процессы
pkill -f "node server.js" 2>/dev/null
pkill -f "cloudflared" 2>/dev/null
sleep 2

# Запускаем сервер
cd /home/vhaibl/igra
PORT=8888 node server.js > server.log 2>&1 &
echo "✅ Сервер запущен на http://localhost:8888"

# Ждём загрузки
sleep 3

# Проверка
curl -s -o /dev/null -w "Статус сервера: %{http_code}\n" http://localhost:8888

# Запускаем туннель
echo "🌐 Запускаем Cloudflare туннель..."
nohup /tmp/cloudflared tunnel --url http://localhost:8888 > tunnel.log 2>&1 &

sleep 8

# Получаем URL
URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' tunnel.log | head -1)

echo ""
echo "========================================"
echo "🚀 ИГРА ГОТОВА!"
echo "========================================"
echo ""
echo "🔗 URL: $URL"
echo ""
echo "📱 Открой в браузере или Telegram"
echo "🏆 Таблица лидеров: $URL"
echo ""
echo "📊 API проверка:"
curl -s http://localhost:8888/api/leaderboard | head -c 100
echo ""
echo ""
echo "Для остановки: pkill -f 'node server.js' && pkill -f cloudflared"
