import { calculateLevel, createCoinLayout, createObstacleLayout } from './logic.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const groundY = canvas.height - 74;
const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
};

let lastTime = 0;
let animationFrameId = null;

const state = {
  score: 0,
  level: 1,
  gameOver: false,
  messageTimer: 0,
  timeLeft: 20,
  countdownActive: true,
  groundOffset: 0,
  player: {
    x: 220,
    y: groundY - 92,
    width: 42,
    height: 92,
    vy: 0,
    onGround: true,
    direction: 1,
    crouched: false,
    somersaultTimer: 0,
    speed: 340,
    laneIndex: 1,
    laneX: 220,
    targetLaneX: 220,
    runCycle: 0,
    lean: 0,
  },
  police: {
    x: 60,
    y: groundY - 92,
    width: 42,
    height: 92,
    vx: 0,
    speed: 180,
    direction: 1,
    chaseOffset: 200,
  },
  coins: [],
  obstacles: [],
  levelFlash: 0,
  worldSpeed: 180,
};

function resetGame() {
  state.score = 0;
  state.level = 1;
  state.gameOver = false;
  state.messageTimer = 0;
  state.timeLeft = 20;
  state.countdownActive = true;
  state.groundOffset = 0;
  state.player = {
    x: 220,
    y: groundY - 92,
    width: 42,
    height: 92,
    vy: 0,
    onGround: true,
    direction: 1,
    crouched: false,
    somersaultTimer: 0,
    speed: 340,
    laneIndex: 1,
    laneX: 220,
    targetLaneX: 220,
    runCycle: 0,
    lean: 0,
  };
  state.police = {
    x: 60,
    y: groundY - 92,
    width: 42,
    height: 92,
    vx: 0,
    speed: 180,
    direction: 1,
    chaseOffset: 200,
  };
  state.coins = createCoinLayout(48);
  state.obstacles = createObstacleLayout();
  state.levelFlash = 0;
  state.worldSpeed = 180;
}

resetGame();

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function coinHitsPlayer(coin, player) {
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const distance = Math.hypot(playerCenterX - coin.x, playerCenterY - coin.y);
  return distance < coin.radius + 18;
}

function updatePlayer(dt) {
  const player = state.player;
  const moveDirection = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const lanePositions = [180, 300, 420];

  if (moveDirection !== 0) {
    player.direction = moveDirection;
  }

  if (moveDirection > 0 && player.laneIndex < lanePositions.length - 1) {
    player.laneIndex += 1;
  } else if (moveDirection < 0 && player.laneIndex > 0) {
    player.laneIndex -= 1;
  }

  player.targetLaneX = lanePositions[player.laneIndex];
  const laneEasing = Math.min(1, dt * 10);
  player.x += (player.targetLaneX - player.x) * laneEasing;
  player.lean = (player.targetLaneX - player.x) / 240;

  if (player.somersaultTimer > 0) {
    player.somersaultTimer = Math.max(0, player.somersaultTimer - dt);
    player.crouched = true;
  } else {
    player.crouched = false;
  }

  if (keys.up && player.onGround && !state.gameOver) {
    player.vy = -430;
    player.onGround = false;
  }

  if (keys.down && player.onGround && player.somersaultTimer <= 0 && !state.gameOver) {
    player.somersaultTimer = 0.42;
  }

  player.vy += 980 * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, 20, canvas.width - 80);

  if (player.y > groundY - player.height) {
    player.y = groundY - player.height;
    player.vy = 0;
    player.onGround = true;
  }

  player.runCycle = (player.runCycle + dt * (player.onGround ? 12 : 8)) % (Math.PI * 2);

  const nextRect = {
    x: player.x,
    y: player.y,
    width: player.width,
    height: player.height,
  };

  state.obstacles.forEach((obstacle) => {
    const obstacleRect = {
      x: obstacle.x,
      y: obstacle.y,
      width: obstacle.width,
      height: obstacle.height,
    };

    if (rectsOverlap(nextRect, obstacleRect)) {
      const canRollUnder = obstacle.rollUnder && player.somersaultTimer > 0;
      if (canRollUnder) {
        player.y = obstacle.y + obstacle.height + 4;
        player.onGround = false;
      } else if (player.vy >= 0 && player.y + player.height <= obstacle.y + 8) {
        player.y = obstacle.y - player.height;
        player.vy = 0;
        player.onGround = true;
      } else {
        player.x = clamp(player.x - 22, 20, canvas.width - 80);
      }
    }
  });
}

function updatePolice(dt) {
  const police = state.police;
  const player = state.player;

  if (state.gameOver) {
    return;
  }

  const targetX = clamp(player.x - police.chaseOffset - state.level * 4, 20, canvas.width - 80);
  const chaseSpeed = police.speed + state.level * 10;
  police.x += (targetX - police.x) * Math.min(1, dt * 2.6);
  police.direction = police.x < targetX ? 1 : -1;

  police.x = clamp(police.x, 20, canvas.width - 80);
  police.y = groundY - police.height;
}

function updateCoins() {
  state.worldSpeed = 180 + state.level * 16 + Math.min(60, state.score * 2);
  state.groundOffset = (state.groundOffset + state.worldSpeed * 0.016) % 120;

  const scrollSpeed = state.worldSpeed * 0.016;
  state.coins.forEach((coin) => {
    if (!coin.collected) {
      coin.x -= scrollSpeed;
      if (coin.x + coin.radius < -40) {
        coin.x = canvas.width + 60;
      }
    }
    if (!coin.collected && coinHitsPlayer(coin, state.player)) {
      coin.collected = true;
      state.score += 1;
    }
  });

  state.obstacles.forEach((obstacle) => {
    obstacle.x -= scrollSpeed;
    if (obstacle.x + obstacle.width < -40) {
      obstacle.x = canvas.width + 60;
      obstacle.y = obstacle.floating ? 312 : 400;
    }
  });

  if (state.countdownActive) {
    state.timeLeft = Math.max(0, state.timeLeft - 0.016);
  }

  if (state.timeLeft <= 0) {
    state.gameOver = true;
    state.messageTimer = 2.4;
  }

  const newLevel = calculateLevel(state.score);
  if (newLevel > state.level) {
    state.level = newLevel;
    state.levelFlash = 1;
    state.police.speed += 0;
  }

  if (state.levelFlash > 0) {
    state.levelFlash = Math.max(0, state.levelFlash - 0.03);
  }

  if (state.coins.every((coin) => coin.collected)) {
    state.coins = createCoinLayout(48);
  }
}

function checkCollisions() {
  const playerRect = {
    x: state.player.x,
    y: state.player.y,
    width: state.player.width,
    height: state.player.height,
  };
  const policeRect = {
    x: state.police.x,
    y: state.police.y,
    width: state.police.width,
    height: state.police.height,
  };

  if (rectsOverlap(playerRect, policeRect)) {
    state.gameOver = true;
    state.messageTimer = 2.4;
  }
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#7dd7ff');
  gradient.addColorStop(0.6, '#aeebff');
  gradient.addColorStop(1, '#ebf9ff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#ffcc4b';
  ctx.beginPath();
  ctx.arc(780, 110, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  [
    [120, 110, 44, 22],
    [250, 90, 34, 18],
    [720, 140, 50, 26],
    [860, 88, 40, 20],
  ].forEach(([x, y, width, height]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawGround() {
  ctx.fillStyle = '#4b7d3e';
  ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);

  ctx.strokeStyle = '#8fcf91';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(canvas.width, groundY);
  ctx.stroke();

  const tileWidth = 90;
  const offset = state.groundOffset;
  for (let x = -tileWidth; x <= canvas.width + tileWidth; x += tileWidth) {
    const drawX = x + offset;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(drawX, groundY + 8);
    ctx.lineTo(drawX + 34, groundY + 28);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(drawX + 18, groundY + 8);
    ctx.lineTo(drawX + 52, groundY + 28);
    ctx.stroke();
  }
}

function drawObstacles() {
  state.obstacles.forEach((obstacle) => {
    ctx.fillStyle = obstacle.floating ? '#8c6239' : '#9d5b2f';
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    ctx.fillStyle = obstacle.floating ? '#c27a42' : '#d68f4a';
    ctx.fillRect(obstacle.x + 8, obstacle.y + 6, obstacle.width - 16, obstacle.height - 12);

    if (obstacle.rollUnder) {
      ctx.fillStyle = '#4f7b3d';
      ctx.fillRect(obstacle.x + 4, obstacle.y + 2, obstacle.width - 8, 6);
    }
  });
}

function drawCoins() {
  state.coins.forEach((coin) => {
    if (coin.collected) {
      return;
    }
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(0, 0, coin.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffaf00';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  });
}

function drawCharacter(x, y, width, height, direction, color, accent, hatColor, isPolice, crouched, somersaultTimer, runCycle, lean) {
  const sway = Math.sin(runCycle || 0) * (crouched ? 3 : 6);
  ctx.save();
  ctx.translate(x, y);
  ctx.translate(0, crouched ? 4 : 0);
  ctx.rotate(lean || 0);

  if (somersaultTimer > 0) {
    ctx.rotate(-0.45);
  }

  if (direction < 0) {
    ctx.scale(-1, 1);
    ctx.translate(-width, 0);
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.beginPath();
  ctx.ellipse(width * 0.5, height - 10, width * 0.32, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f4d3bc';
  ctx.beginPath();
  ctx.arc(width * 0.5, 16, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.fillRect(width * 0.3, 28, width * 0.4, height * 0.3);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const armBaseY = 48;
  const armOffset = crouched ? 8 : sway;
  ctx.beginPath();
  ctx.moveTo(width * 0.3, armBaseY);
  ctx.lineTo(width * 0.16 + armOffset, armBaseY + 24);
  ctx.moveTo(width * 0.7, armBaseY);
  ctx.lineTo(width * 0.84 - armOffset, armBaseY + 24);
  ctx.stroke();

  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(width * 0.42, height * 0.5);
  ctx.lineTo(width * 0.33 + (crouched ? 4 : 0), height * 0.82);
  ctx.moveTo(width * 0.58, height * 0.5);
  ctx.lineTo(width * 0.67 - (crouched ? 4 : 0), height * 0.82);
  ctx.stroke();

  if (isPolice) {
    ctx.fillStyle = '#173d7a';
    ctx.fillRect(width * 0.16, 24, width * 0.68, height * 0.16);
    ctx.fillStyle = hatColor;
    ctx.fillRect(width * 0.2, 6, width * 0.6, 10);
    ctx.fillRect(width * 0.24, -2, width * 0.52, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(width * 0.31, 24, width * 0.38, 8);
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(width * 0.3, 26, width * 0.4, 8);
  }

  if (crouched) {
    ctx.fillRect(width * 0.32, height * 0.58, width * 0.36, height * 0.08);
  }

  ctx.restore();
}

function drawHud() {
  ctx.save();
  ctx.font = '24px Trebuchet MS';
  ctx.fillStyle = 'rgba(11, 24, 40, 0.9)';
  ctx.fillRect(20, 20, 210, 56);
  ctx.fillStyle = '#fff';
  ctx.fillText(`Score: ${state.score}`, 36, 50);
  ctx.fillText(`Level: ${state.level}`, 36, 78);
  ctx.fillText(`Time: ${Math.max(0, Math.ceil(state.timeLeft))}`, 300, 50);
  ctx.fillText('Countdown', 300, 80);

  if (state.levelFlash > 0) {
    ctx.fillStyle = `rgba(255, 224, 102, ${state.levelFlash})`;
    ctx.fillText('Level Up!', 300, 48);
  }
  ctx.restore();
}

function drawGame() {
  drawSky();
  drawGround();
  drawObstacles();
  drawCoins();
  drawHud();

  const player = state.player;
  drawCharacter(
    player.x,
    player.y,
    player.width,
    player.height,
    player.direction,
    '#f28c28',
    '#ab4d15',
    '#ffffff',
    false,
    player.crouched,
    player.somersaultTimer,
    player.runCycle,
    player.lean,
  );

  const police = state.police;
  drawCharacter(
    police.x,
    police.y,
    police.width,
    police.height,
    police.direction,
    '#1f4d92',
    '#132a57',
    '#1f4d92',
    true,
    false,
    0,
  );

  if (state.gameOver) {
    ctx.fillStyle = 'rgba(12, 18, 24, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = '48px Trebuchet MS';
    ctx.textAlign = 'center';
    ctx.fillText('Caught!', 480, 230);
    ctx.font = '24px Trebuchet MS';
    ctx.fillText('Press R to restart', 480, 280);
    ctx.textAlign = 'left';
  }
}

function update(dt) {
  if (!state.gameOver) {
    updatePlayer(dt);
    updatePolice(dt);
    updateCoins();
    checkCollisions();
  }

  if (state.gameOver && state.messageTimer > 0) {
    state.messageTimer = Math.max(0, state.messageTimer - dt);
  }
}

function frame(timestamp) {
  if (!lastTime) {
    lastTime = timestamp;
  }
  const dt = Math.min((timestamp - lastTime) / 1000, 0.033);
  lastTime = timestamp;
  update(dt);
  drawGame();
  animationFrameId = window.requestAnimationFrame(frame);
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') {
    keys.left = true;
  }
  if (event.key === 'ArrowRight') {
    keys.right = true;
  }
  if (event.key === 'ArrowUp') {
    keys.up = true;
    event.preventDefault();
  }
  if (event.key === 'ArrowDown') {
    keys.down = true;
    event.preventDefault();
  }
  if (event.key.toLowerCase() === 'r' && state.gameOver) {
    resetGame();
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === 'ArrowLeft') {
    keys.left = false;
  }
  if (event.key === 'ArrowRight') {
    keys.right = false;
  }
  if (event.key === 'ArrowUp') {
    keys.up = false;
  }
  if (event.key === 'ArrowDown') {
    keys.down = false;
  }
});

if (animationFrameId === null) {
  animationFrameId = window.requestAnimationFrame(frame);
}
