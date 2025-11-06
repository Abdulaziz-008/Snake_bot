const TelegramBot = require('node-telegram-bot-api');

// 🔑 Tokenni shu yerga joylashtir (maxfiy saqla!)
const token = '8507813090:AAEswYcX6jEq92DkJpTigpji0-38kPE7Q1k';
const bot = new TelegramBot(token, { polling: true });

const games = {};

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  startGame(chatId, msg.from.first_name);
});

bot.on('callback_query', (query) => {
  const chatId = query.message.chat.id;
  const data = query.data;

  if (data === 'RESTART') {
    restartGame(chatId);
  } else {
    changeDirection(chatId, data);
  }
});

// === O'yinni boshlash ===
function startGame(chatId, player) {
  if (!games[chatId]) {
    games[chatId] = { scoreHistory: [] };
  } else if (games[chatId].interval) {
    clearInterval(games[chatId].interval);
  }

  const size = 8;
  games[chatId] = {
    ...games[chatId],
    snake: [{ x: 2, y: 2 }],
    food: { x: 5, y: 4 },
    direction: 'RIGHT',
    size,
    score: 0,
    interval: null,
    alive: true,
    messageId: null,
    speed: 800, // ⬅ Iloncha harakati sekinligi (ms)
  };

  bot
    .sendMessage(
      chatId,
      `🐍 Salom, ${player}! Iloncha o'yiniga xush kelibsiz!\nHarakat yo‘nalishini tanlang.`,
      { reply_markup: getControls() }
    )
    .then((sentMsg) => {
      games[chatId].messageId = sentMsg.message_id;
      renderGame(chatId);

      // 🔁 Ilonni har `speed` ms yuritamiz
      games[chatId].interval = setInterval(() => moveSnake(chatId), games[chatId].speed);
    });
}

// === Tugmalar ===
function getControls() {
  return {
    inline_keyboard: [
      [{ text: '⬆️', callback_data: 'UP' }],
      [
        { text: '⬅️', callback_data: 'LEFT' },
        { text: '➡️', callback_data: 'RIGHT' },
      ],
      [{ text: '⬇️', callback_data: 'DOWN' }],
    ],
  };
}

function getGameOverControls() {
  return {
    inline_keyboard: [[{ text: '🔄 Restart', callback_data: 'RESTART' }]],
  };
}

// === O'yin maydonini chizish ===
function renderGame(chatId) {
  const game = games[chatId];
  if (!game) return;

  let grid = '';
  for (let y = 0; y < game.size; y++) {
    for (let x = 0; x < game.size; x++) {
      if (game.snake.some((s) => s.x === x && s.y === y)) grid += '🟩';
      else if (game.food.x === x && game.food.y === y) grid += '🍎';
      else grid += '⬜';
    }
    grid += '\n';
  }

  const text = `Score: ${game.score}\n\n${grid}`;

  bot
    .editMessageText(text, {
      chat_id: chatId,
      message_id: game.messageId,
      reply_markup: getControls(),
    })
    .catch((err) => {
      if (err.response && err.response.statusCode === 400) return;
      console.error('editMessageText xatosi:', err.message);
    });
}

// === Harakat logikasi ===
function moveSnake(chatId) {
  const game = games[chatId];
  if (!game || !game.alive) return;

  let head = { ...game.snake[0] };

  if (game.direction === 'UP') head.y--;
  if (game.direction === 'DOWN') head.y++;
  if (game.direction === 'LEFT') head.x--;
  if (game.direction === 'RIGHT') head.x++;

  // 🧱 devorga urilsa yoki o'ziga tegsa
  if (
    head.x < 0 ||
    head.y < 0 ||
    head.x >= game.size ||
    head.y >= game.size ||
    game.snake.some((s) => s.x === head.x && s.y === head.y)
  ) {
    game.alive = false;
    clearInterval(game.interval);
    game.scoreHistory.push(game.score);

    const scoresText = game.scoreHistory
      .map((s, i) => `O'yin ${i + 1}: ${s}`)
      .join('\n');

    bot.editMessageText(
      `💀 O'yin tugadi!\nSizning natijangiz: ${game.score}\n\n🏆 Oldingi natijalar:\n${scoresText}`,
      {
        chat_id: chatId,
        message_id: game.messageId,
        reply_markup: getGameOverControls(),
      }
    );
    return;
  }

  // 🍎 ovqat yeyilsa
  if (head.x === game.food.x && head.y === game.food.y) {
    game.snake.unshift(head);
    game.score++;
    game.food = {
      x: Math.floor(Math.random() * game.size),
      y: Math.floor(Math.random() * game.size),
    };
  } else {
    game.snake.pop();
    game.snake.unshift(head);
  }

  renderGame(chatId);
}

// === Yo‘nalishni o‘zgartirish ===
function changeDirection(chatId, dir) {
  const game = games[chatId];
  if (!game) return;

  const opposite = {
    UP: 'DOWN',
    DOWN: 'UP',
    LEFT: 'RIGHT',
    RIGHT: 'LEFT',
  };

  if (dir !== opposite[game.direction]) {
    game.direction = dir;
    // 🔥 Tugma bosilganda darhol bitta yurish
    moveSnake(chatId);
  }
}

// === Restart funksiyasi ===
function restartGame(chatId) {
  const game = games[chatId];
  if (!game) return;

  game.snake = [{ x: 2, y: 2 }];
  game.food = { x: 5, y: 4 };
  game.direction = 'RIGHT';
  game.score = 0;
  game.alive = true;

  renderGame(chatId);

  // 🔁 Ilonni har `speed` ms yuritamiz (sekin)
  if (game.interval) clearInterval(game.interval);
  game.interval = setInterval(() => moveSnake(chatId), game.speed);
}