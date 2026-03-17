import {
  HandLandmarker,
  FilesetResolver
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0";

// --- INJECT GAME OVER CSS ---
const style = document.createElement('style');
style.innerHTML = `
  #game-over-screen {
    position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
    background: rgba(10, 10, 15, 0.85); backdrop-filter: blur(8px);
    display: none; flex-direction: column; align-items: center; justify-content: center;
    z-index: 1000; font-family: 'Orbitron', Arial, sans-serif; color: white;
    opacity: 0; transition: opacity 0.5s ease-in-out;
  }
  .go-panel {
    background: rgba(20, 20, 25, 0.9); border: 2px solid #ff3b3b;
    border-radius: 15px; padding: 40px 60px; text-align: center;
    box-shadow: 0 0 30px rgba(255, 59, 59, 0.4);
    transform: scale(0.8); transition: transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  }
  .go-title { font-size: 48px; color: #ff3b3b; text-shadow: 0 0 15px #ff3b3b; margin-bottom: 20px; margin-top: 0; }
  .go-score-box { margin: 20px 0; font-size: 24px; }
  .go-score-val { font-size: 36px; color: #00ff9c; text-shadow: 0 0 10px #00ff9c; font-weight: bold; display: block; margin-top: 5px; }
  .go-best-val { font-size: 32px; color: #ffea00; text-shadow: 0 0 10px #ffea00; font-weight: bold; display: block; margin-top: 5px; }
  .go-btn-container { display: flex; gap: 20px; justify-content: center; margin-top: 30px; }
  .go-btn {
    background: transparent; border: 2px solid #00ff9c; color: #00ff9c;
    padding: 12px 24px; font-size: 18px; font-family: 'Orbitron', Arial; cursor: pointer;
    border-radius: 8px; transition: all 0.2s ease; text-transform: uppercase;
  }
  .go-btn:hover { background: #00ff9c; color: #000; box-shadow: 0 0 20px #00ff9c; transform: scale(1.05); }
  .go-btn.menu-btn { border-color: #00d0ff; color: #00d0ff; }
  .go-btn.menu-btn:hover { background: #00d0ff; color: #000; box-shadow: 0 0 20px #00d0ff; }
  .new-record { color: #b026ff; font-size: 18px; text-shadow: 0 0 10px #b026ff; animation: pulseRecord 1s infinite alternate; display: none; margin-top: 10px; }
  @keyframes pulseRecord { from { opacity: 0.6; transform: scale(0.95); } to { opacity: 1; transform: scale(1.05); } }
`;
document.head.appendChild(style);

// --- INJECT GAME OVER HTML ---
const gameOverScreen = document.createElement('div');
gameOverScreen.id = "game-over-screen";
gameOverScreen.innerHTML = `
  <div class="go-panel" id="go-panel">
    <h1 class="go-title">GAME OVER</h1>
    <div class="go-score-box">
      SCORE
      <span class="go-score-val" id="go-current-score">0</span>
    </div>
    <div class="go-score-box">
      BEST SCORE
      <span class="go-best-val" id="go-best-score">0</span>
      <div class="new-record" id="go-new-record">🔥 NEW HIGH SCORE! 🔥</div>
    </div>
    <div class="go-btn-container">
      <button class="go-btn" id="go-restart-btn">Play Again</button>
      <button class="go-btn menu-btn" id="go-menu-btn">Main Menu</button>
    </div>
  </div>
`;
document.body.appendChild(gameOverScreen);

// --- START SCREEN UI LOGIC ---
const startScreen = document.getElementById("start-screen");
const startBtn = document.getElementById("start-btn");
const soundToggle = document.getElementById("sound-toggle");
const gameContainer = document.getElementById("game-container");

// Load sound preference from localStorage
let soundEnabled = localStorage.getItem("gestureShooterSound") !== "false";

function updateSoundUI() {
  soundToggle.innerText = soundEnabled ? "🔊" : "🔇";
  soundToggle.style.borderColor = soundEnabled ? "#ff3b3b" : "#555";
  soundToggle.style.boxShadow = soundEnabled ? "0 0 15px #ff3b3b" : "none";
}
updateSoundUI(); // Set initial UI state

soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  localStorage.setItem("gestureShooterSound", soundEnabled);
  updateSoundUI();
  if (soundEnabled && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
});

let gameState = "menu"; // "menu", "playing", "gameover"
const ROUND_TIME = 60; 
let gameTimeLeft = ROUND_TIME;
let lastTime = Date.now();

startBtn.addEventListener("click", () => {
  // Browsers require a user interaction to start the AudioContext
  if (audioCtx.state === 'suspended') audioCtx.resume();
  
  startScreen.style.opacity = "0"; 
  setTimeout(() => {
    startScreen.style.display = "none";
    gameContainer.style.display = "block"; 
    startGame();
    setupHandTracking(); 
  }, 500);
});

// Game Over UI Interactions
document.getElementById("go-restart-btn").addEventListener("click", () => {
  gameOverScreen.style.opacity = "0";
  setTimeout(() => {
    gameOverScreen.style.display = "none";
    startGame();
  }, 300);
});

document.getElementById("go-menu-btn").addEventListener("click", () => {
  gameOverScreen.style.opacity = "0";
  setTimeout(() => {
    gameOverScreen.style.display = "none";
    gameContainer.style.display = "none";
    startScreen.style.display = "flex";
    startScreen.style.opacity = "1";
    gameState = "menu";
  }, 300);
});

function startGame() {
  score = 0;
  comboCount = 1;
  comboTimer = 0;
  enemies = [];
  particles = [];
  lasers = [];
  shockwaves = [];
  floatingTexts = [];
  activeBoss = null;
  bossWarningTimer = 0;
  bossSpawnTimer = 0;
  gameTimeLeft = ROUND_TIME;
  lastTime = Date.now();
  gameState = "playing";
}

// Start Screen Background Animation
const bgCanvas = document.getElementById("bg-canvas");
const bgCtx = bgCanvas.getContext("2d");

function resizeBg() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeBg);
resizeBg();

let bgParticles = [];
for (let i = 0; i < 60; i++) {
  bgParticles.push({
    x: Math.random() * bgCanvas.width,
    y: Math.random() * bgCanvas.height,
    vx: (Math.random() - 0.5) * 0.5,
    vy: (Math.random() - 0.5) * 0.5,
    size: Math.random() * 2 + 1,
    alpha: Math.random() * 0.5 + 0.1
  });
}

let radarAngle = 0;

function drawStartScreenBg() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
  const cx = bgCanvas.width / 2;
  const cy = bgCanvas.height / 2;

  bgCtx.strokeStyle = "rgba(0, 255, 156, 0.15)";
  bgCtx.lineWidth = 2;
  bgCtx.beginPath(); bgCtx.arc(cx, cy, 150, 0, Math.PI * 2); bgCtx.stroke();
  bgCtx.beginPath(); bgCtx.arc(cx, cy, 300, 0, Math.PI * 2); bgCtx.stroke();

  radarAngle += 0.01;
  bgCtx.beginPath();
  bgCtx.moveTo(cx, cy);
  bgCtx.lineTo(cx + Math.cos(radarAngle) * 300, cy + Math.sin(radarAngle) * 300);
  bgCtx.strokeStyle = "rgba(0, 255, 156, 0.3)";
  bgCtx.stroke();

  bgCtx.fillStyle = "#00ff9c";
  for (let p of bgParticles) {
    p.x += p.vx; p.y += p.vy;
    if (p.x < 0) p.x = bgCanvas.width;
    if (p.x > bgCanvas.width) p.x = 0;
    if (p.y < 0) p.y = bgCanvas.height;
    if (p.y > bgCanvas.height) p.y = 0;

    bgCtx.globalAlpha = p.alpha;
    bgCtx.beginPath();
    bgCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    bgCtx.fill();
  }
  bgCtx.globalAlpha = 1.0;

  if (gameState === "menu") {
    requestAnimationFrame(drawStartScreenBg);
  }
}
drawStartScreenBg();

// --- AUDIO SYSTEM (Web Audio API) ---
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

function playTone(freq, type, duration, vol, slideFreq = null) {
  if (!soundEnabled || audioCtx.state === 'suspended') return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.type = type;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideFreq) {
    osc.frequency.exponentialRampToValueAtTime(slideFreq, audioCtx.currentTime + duration);
  }
  
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
  
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playNoise(duration, vol) {
  if (!soundEnabled || audioCtx.state === 'suspended') return;
  const bufferSize = audioCtx.sampleRate * duration;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1000;
  
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
  
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  
  noise.start();
}

const sfx = {
  laser: () => playTone(800 + Math.random() * 200, 'square', 0.1, 0.05, 200),
  hit: () => playNoise(0.15, 0.2),
  bossHit: () => { playNoise(0.2, 0.3); playTone(150, 'sawtooth', 0.2, 0.1); },
  explosion: () => { playNoise(0.5, 0.4); playTone(100, 'square', 0.5, 0.2, 20); },
  combo: (count) => playTone(300 + (count * 40), 'sine', 0.3, 0.1),
  gameOver: () => {
    playTone(300, 'sawtooth', 1.5, 0.2, 50);
    playNoise(1.5, 0.3);
  }
};


// --- CORE GAME LOGIC ---
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

canvas.width = 800;
canvas.height = 600;

let crosshairX = 400;
let crosshairY = 300;

let enemies = [];
let particles = [];
let lasers = []; 
let shockwaves = []; 
let floatingTexts = []; 

let score = 0;
let comboCount = 1;
let comboTimer = 0;
const MAX_COMBO_TIME = 150; 
let comboScale = 1.0;
let comboShake = 0;

let activeBoss = null;
let bossSpawnTimer = 0;
const BOSS_SPAWN_INTERVAL = 1800; 
let bossWarningTimer = 0;

let shootCooldown = 0;
let screenShake = 0; 

const AIM_SMOOTH = 0.4;
const AIM_ASSIST = 140;

class DynamicCrosshair {
  constructor() {
    this.pulseTime = 0;
    this.rotation = 0;
    this.recoil = 0;
    this.rings = [];
  }

  update(hasTarget) {
    this.pulseTime += 0.05;
    if (hasTarget) this.rotation += 0.04; 
    if (this.recoil > 0) {
      this.recoil -= 0.1; 
      if (this.recoil < 0) this.recoil = 0;
    }
    for (let r of this.rings) {
      r.radius += r.speed;
      r.alpha -= 0.08;
    }
    this.rings = this.rings.filter(r => r.alpha > 0);
  }

  fire() {
    this.recoil = 1.0; 
    this.rings.push({ radius: 15, speed: 6, alpha: 1.0 });
  }

  draw(x, y, hasTarget) {
    if (gameState !== "playing") return; 
    ctx.save();
    ctx.translate(x, y);

    let scale = 1 + (this.recoil * 0.4);
    if (!hasTarget && this.recoil === 0) scale += Math.sin(this.pulseTime) * 0.1; 
    ctx.scale(scale, scale);

    let color = hasTarget ? "#00ff9c" : "#aaff00"; 
    if (this.recoil > 0.8) color = "#ffffff"; 

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowBlur = hasTarget ? 20 : 10;
    ctx.shadowColor = color;

    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();

    if (hasTarget) {
      ctx.save();
      ctx.rotate(this.rotation);
      ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI / 2 - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 25, Math.PI, Math.PI * 1.5 - 0.2); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -32); ctx.lineTo(0, -22); ctx.moveTo(0, 32); ctx.lineTo(0, 22);   
      ctx.moveTo(-32, 0); ctx.lineTo(-22, 0); ctx.moveTo(32, 0); ctx.lineTo(22, 0);   
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.moveTo(-25, 0); ctx.lineTo(-15, 0); ctx.moveTo(25, 0); ctx.lineTo(15, 0);  
      ctx.moveTo(0, -25); ctx.lineTo(0, -15); ctx.moveTo(0, 25); ctx.lineTo(0, 15);  
      ctx.stroke();
    }

    ctx.shadowBlur = 0; 
    for (let r of this.rings) {
      ctx.beginPath();
      ctx.arc(0, 0, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 150, 0, ${r.alpha})`; 
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();
  }
}

const crosshair = new DynamicCrosshair();

function getEnemyTypeForScore(currentScore) {
  let availableTypes = ['red'];
  if (currentScore >= 100) availableTypes.push('yellow');
  if (currentScore >= 250) availableTypes.push('blue');
  if (currentScore >= 400 && Math.random() < 0.1) return 'purple';
  if (currentScore >= 600) availableTypes.push('black');
  return availableTypes[Math.floor(Math.random() * availableTypes.length)];
}

class FloatingText {
  constructor(x, y, text, color) {
    this.x = x; this.y = y; this.text = text; this.color = color;
    this.life = 1.0; this.vy = -1.5;
  }
  update() { this.y += this.vy; this.life -= 0.02; }
  draw() {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.font = "bold 20px 'Orbitron', Arial";
    ctx.shadowBlur = 10; ctx.shadowColor = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

class Boss {
  constructor() {
    this.x = canvas.width / 2; this.y = -80; 
    this.hp = 3; this.radius = 45;
    this.isHit = false; this.hitTimer = 0; this.dead = false;
    this.targetX = canvas.width / 2; this.targetY = 150;
    this.moveTimer = 0; this.pulse = 0; this.rotation = 0;
  }
  update() {
    if (this.isHit) {
      this.hitTimer--;
      if (this.hitTimer <= 0) this.isHit = false;
    }
    this.moveTimer--;
    if (this.moveTimer <= 0) {
      this.targetX = 100 + Math.random() * (canvas.width - 200);
      this.targetY = 80 + Math.random() * 250;
      this.moveTimer = 40 + Math.random() * 60; 
    }
    this.x += (this.targetX - this.x) * 0.03;
    this.y += (this.targetY - this.y) * 0.03;
    this.pulse += 0.1; this.rotation += 0.03;
  }
  takeDamage() {
    this.hp--; this.isHit = true; this.hitTimer = 10;
    floatingTexts.push(new FloatingText(this.x - 20, this.y - 50, "-1 HP", "#ffffff"));
    
    if (this.hp <= 0) {
      sfx.explosion();
      this.triggerExplosion();
    } else {
      sfx.bossHit();
    }
  }
  triggerExplosion() {
    shockwaves.push(new Shockwave(this.x, this.y, "#b026ff"));
    shockwaves.push(new Shockwave(this.x, this.y, "#ff3b3b"));
    for (let i = 0; i < 80; i++) particles.push(new Particle(this.x, this.y));
    screenShake = 25; this.dead = true;
  }
  draw() {
    ctx.save(); ctx.translate(this.x, this.y);
    let currentRadius = this.radius + Math.sin(this.pulse) * 4;
    if (this.isHit) {
      ctx.fillStyle = "#ffffff"; ctx.shadowBlur = 30; ctx.shadowColor = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, currentRadius, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(40, 0, 40, 0.8)"; ctx.strokeStyle = "#b026ff"; 
      ctx.lineWidth = 5; ctx.shadowBlur = 25; ctx.shadowColor = "#b026ff";
      ctx.beginPath(); ctx.arc(0, 0, currentRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.rotate(this.rotation); ctx.strokeStyle = "#ff3b3b"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, currentRadius + 18, 0, Math.PI - 0.5); ctx.stroke();
      ctx.rotate(-this.rotation * 2.5);
      ctx.beginPath(); ctx.arc(0, 0, currentRadius + 28, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    }
    ctx.restore();
    if (!this.isHit && !this.dead) {
      ctx.save();
      ctx.fillStyle = "#ff3b3b"; ctx.font = "bold 16px 'Orbitron', Arial"; ctx.textAlign = "center";
      ctx.shadowBlur = 10; ctx.shadowColor = "#ff3b3b";
      ctx.fillText(`Boss HP: ${this.hp}`, this.x, this.y - this.radius - 40);
      ctx.restore();
    }
  }
}

class Enemy {
  constructor(type) {
    this.type = type; this.pulse = Math.random() * Math.PI * 2; 
    this.isHit = false; this.hitTimer = 0; this.dead = false;  
    this.radius = 20; this.baseScore = 10; this.speedMult = 1.0;
    this.color = "#ff3b3b"; this.outlineColor = "#ff3b3b";
    
    if (this.type === 'yellow') { this.color = "#ffea00"; this.outlineColor = "#ffea00"; this.speedMult = 1.5; this.baseScore = 20; } 
    else if (this.type === 'blue') { this.color = "#00d0ff"; this.outlineColor = "#00d0ff"; this.baseScore = 25; } 
    else if (this.type === 'purple') { this.color = "#b026ff"; this.outlineColor = "#e68aff"; this.speedMult = 0.8; this.baseScore = 50; } 
    else if (this.type === 'black') { this.color = "#1a1a1a"; this.outlineColor = "#ff0000"; this.speedMult = 2.2; this.baseScore = 40; this.radius = 12; }
    this.spawn();
  }
  spawn() {
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) { this.baseX = Math.random() * 800; this.baseY = -20; } 
    else if (edge === 1) { this.baseX = 820; this.baseY = Math.random() * 600; } 
    else if (edge === 2) { this.baseX = Math.random() * 800; this.baseY = 620; } 
    else { this.baseX = -20; this.baseY = Math.random() * 600; }
    this.x = this.baseX; this.y = this.baseY;
    let angle = Math.atan2(300 - this.y, 400 - this.x);
    let speed = 2 * this.speedMult;
    this.vx = Math.cos(angle) * speed; this.vy = Math.sin(angle) * speed;
    this.perpAngle = angle + (Math.PI / 2);
  }
  update() {
    if (this.isHit) {
      this.hitTimer--;
      if (this.hitTimer <= 0) {
        sfx.hit();
        this.triggerExplosion();
      }
    } else {
      this.baseX += this.vx; this.baseY += this.vy; this.pulse += 0.1; 
      if (this.type === 'blue') {
        let wave = Math.sin(this.pulse * 2) * 40; 
        this.x = this.baseX + Math.cos(this.perpAngle) * wave; this.y = this.baseY + Math.sin(this.perpAngle) * wave;
      } else {
        this.x = this.baseX; this.y = this.baseY;
      }
    }
  }
  triggerExplosion() {
    shockwaves.push(new Shockwave(this.x, this.y, this.outlineColor));
    for (let i = 0; i < 30; i++) particles.push(new Particle(this.x, this.y));
    screenShake = 12; this.dead = true;
  }
  draw() {
    ctx.save();
    let currentRadius = this.radius + Math.sin(this.pulse) * 2;
    if (this.type === 'purple') currentRadius += Math.sin(this.pulse * 1.5) * 4;
    ctx.beginPath(); ctx.arc(this.x, this.y, currentRadius, 0, Math.PI * 2);
    if (this.isHit) {
      ctx.fillStyle = "#ffffff"; ctx.shadowBlur = 20; ctx.shadowColor = "#ffffff"; ctx.fill();
    } else {
      ctx.strokeStyle = this.outlineColor; ctx.lineWidth = this.type === 'black' ? 4 : 3;
      ctx.shadowBlur = this.type === 'purple' ? 25 : 15; ctx.shadowColor = this.outlineColor; ctx.stroke();
      ctx.beginPath(); ctx.arc(this.x, this.y, currentRadius * (this.type === 'black' ? 0.8 : 0.4), 0, Math.PI * 2);
      ctx.fillStyle = this.color; if (this.type !== 'black') ctx.globalAlpha = 0.5;
      ctx.fill(); ctx.globalAlpha = 1.0;
    }
    ctx.restore();
  }
}

class Shockwave {
  constructor(x, y, color = "#ff7700") {
    this.x = x; this.y = y; this.radius = 10; this.alpha = 1.0; this.growthRate = 8; this.color = color;
  }
  update() { this.radius += this.growthRate; this.alpha -= 0.05; }
  draw() {
    ctx.save(); ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.strokeStyle = this.color; ctx.lineWidth = 4; ctx.shadowBlur = 15; ctx.shadowColor = this.color;
    ctx.stroke(); ctx.restore();
  }
}

class Particle {
  constructor(x, y, isConfetti = false) {
    this.x = x; this.y = y;
    let angle = Math.random() * Math.PI * 2;
    let speed = Math.random() * 8 + 4; 
    this.vx = Math.cos(angle) * speed; 
    this.vy = Math.sin(angle) * speed;
    if (isConfetti) {
      this.vy = (Math.random() * -10) - 5; 
      this.vx = (Math.random() - 0.5) * 15;
    }
    this.life = 1.0; 
    this.decay = isConfetti ? Math.random() * 0.01 + 0.005 : Math.random() * 0.03 + 0.015; 
    this.size = Math.random() * 5 + 2;
    const colors = ["#ff0000", "#ff7700", "#ffea00", "#00d0ff", "#b026ff", "#ffffff"];
    this.color = colors[Math.floor(Math.random() * colors.length)];
    this.isSquare = Math.random() > 0.5;
    this.isConfetti = isConfetti;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    if (this.isConfetti) {
      this.vy += 0.2; 
      this.vx *= 0.95;
    } else {
      this.vx *= 0.90; this.vy *= 0.90;
    }
    this.life -= this.decay;
  }
  draw() {
    ctx.save(); ctx.globalAlpha = Math.max(0, this.life); ctx.fillStyle = this.color;
    ctx.shadowBlur = 10; ctx.shadowColor = this.color; ctx.beginPath();
    if (this.isSquare) ctx.rect(this.x - this.size/2, this.y - this.size/2, this.size, this.size);
    else ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
  }
}

class Laser {
  constructor(startX, startY, endX, endY) {
    this.startX = startX; this.startY = startY; this.endX = endX; this.endY = endY; this.life = 1.0;
  }
  update() { this.life -= 0.15; }
  draw() {
    ctx.save(); ctx.globalAlpha = Math.max(0, this.life); ctx.strokeStyle = "#00ff9c";
    ctx.lineWidth = 5; ctx.shadowBlur = 15; ctx.shadowColor = "#00ff9c";
    ctx.beginPath(); ctx.moveTo(this.startX, this.startY); ctx.lineTo(this.endX, this.endY); ctx.stroke();
    ctx.strokeStyle = "white"; ctx.lineWidth = 2; ctx.shadowBlur = 0; ctx.stroke();
    ctx.restore();
  }
}

function spawnEnemies() {
  let maxEnemies = activeBoss ? 3 : 5; 
  while (enemies.length < maxEnemies) { 
    enemies.push(new Enemy(getEnemyTypeForScore(score))); 
  }
}

function findClosestEnemy() {
  let best = null; let bestDist = AIM_ASSIST;
  if (activeBoss && !activeBoss.dead && !activeBoss.isHit) {
    let d = Math.hypot(activeBoss.x - crosshairX, activeBoss.y - crosshairY);
    if (d < AIM_ASSIST + 40) { bestDist = d; best = activeBoss; }
  }
  for (let e of enemies) {
    if (!e.isHit && !e.dead) {
      let d = Math.hypot(e.x - crosshairX, e.y - crosshairY);
      if (d < bestDist) { bestDist = d; best = e; }
    }
  }
  return best;
}

function shoot() {
  if (gameState !== "playing") return;

  let target = findClosestEnemy();
  
  // Play Laser Sound immediately on firing
  sfx.laser();
  crosshair.fire();

  if (target) {
    if (target === activeBoss) {
      activeBoss.takeDamage();
      lasers.push(new Laser(crosshairX, crosshairY, target.x, target.y));
      comboTimer = MAX_COMBO_TIME; 
    } else {
      score += target.baseScore * comboCount; 
      comboCount++; 
      
      // Play ascending combo tone
      sfx.combo(comboCount);
      
      comboTimer = MAX_COMBO_TIME; 
      comboScale = 1.6; comboShake = Math.min(comboCount * 1.5, 12); 
      target.isHit = true; target.hitTimer = 8; 
      lasers.push(new Laser(crosshairX, crosshairY, target.x, target.y));
    }
  } else {
    comboCount = 1; comboTimer = 0; comboScale = 1.0;
    lasers.push(new Laser(crosshairX, crosshairY, crosshairX, crosshairY - 50));
  }
}

function isPistolGesture(hand) {
  let indexTip = hand[8]; let indexPip = hand[6];
  let middleTip = hand[12]; let middlePip = hand[10];
  let ringTip = hand[16]; let ringPip = hand[14];
  let pinkyTip = hand[20]; let pinkyPip = hand[18];
  let thumbTip = hand[4]; let thumbIp = hand[3];

  return (indexTip.y < indexPip.y) && (middleTip.y > middlePip.y) && 
         (ringTip.y > ringPip.y) && (pinkyTip.y > pinkyPip.y) && (thumbTip.y < thumbIp.y);
}

// --- GAME OVER LOGIC ---
function triggerGameOver() {
  gameState = "gameover";
  sfx.gameOver(); // Play dramatic game over tone
  
  // High Score Logic
  let bestScore = localStorage.getItem("gestureShooterBestScore") || 0;
  let isNewRecord = false;
  
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("gestureShooterBestScore", bestScore);
    isNewRecord = true;
    for(let i=0; i<100; i++) particles.push(new Particle(canvas.width/2, canvas.height/2 + 100, true));
  }

  // Update UI Text
  document.getElementById("go-current-score").innerText = "0"; 
  document.getElementById("go-best-score").innerText = bestScore;
  document.getElementById("go-new-record").style.display = isNewRecord ? "block" : "none";

  // Show Screen
  gameOverScreen.style.display = "flex";
  void gameOverScreen.offsetWidth;
  gameOverScreen.style.opacity = "1";
  document.getElementById("go-panel").style.transform = "scale(1)";

  // Animate Score Count Up
  let currentDisplayScore = 0;
  let increment = Math.max(1, Math.floor(score / 50)); 
  const scoreInterval = setInterval(() => {
    currentDisplayScore += increment;
    if (currentDisplayScore >= score) {
      currentDisplayScore = score;
      clearInterval(scoreInterval);
    }
    document.getElementById("go-current-score").innerText = currentDisplayScore;
  }, 30);
}

async function setupHandTracking() {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
  );
  const handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-assets/hand_landmarker.task" },
    runningMode: "VIDEO", numHands: 1
  });

  navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => { video.srcObject = stream; });
  video.addEventListener("loadeddata", () => { detectHands(); });

  async function detectHands() {
    if (gameState === "playing") {
      let now = Date.now();
      let delta = (now - lastTime) / 1000;
      lastTime = now;
      gameTimeLeft -= delta;

      if (gameTimeLeft <= 0) {
        gameTimeLeft = 0;
        triggerGameOver();
      }
    }

    ctx.save(); ctx.scale(-1, 1); ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height); ctx.restore();

    ctx.fillStyle = "rgba(0, 0, 0, 0.6)"; ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (screenShake > 0) {
      let dx = (Math.random() - 0.5) * screenShake; let dy = (Math.random() - 0.5) * screenShake;
      ctx.translate(dx, dy); screenShake *= 0.85; if (screenShake < 0.5) screenShake = 0;
    }

    if (gameState === "playing") {
      if (!activeBoss && bossWarningTimer <= 0) {
        bossSpawnTimer++;
        if (bossSpawnTimer >= BOSS_SPAWN_INTERVAL) { bossWarningTimer = 120; bossSpawnTimer = 0; }
      }
      spawnEnemies();
    }

    const results = handLandmarker.detectForVideo(video, performance.now());
    let best = null; 

    if (results.landmarks.length > 0 && gameState === "playing") {
      const hand = results.landmarks[0];
      let targetX = (1 - hand[8].x) * canvas.width; let targetY = hand[8].y * canvas.height;
      crosshairX += (targetX - crosshairX) * AIM_SMOOTH; crosshairY += (targetY - crosshairY) * AIM_SMOOTH;
      best = findClosestEnemy();
      if (best) { crosshairX += (best.x - crosshairX) * 0.15; crosshairY += (best.y - crosshairY) * 0.15; }
      if (isPistolGesture(hand) && shootCooldown <= 0) { shoot(); shootCooldown = 20; }
    }

    if (shootCooldown > 0) shootCooldown--;

    if (gameState === "playing") {
      if (comboTimer > 0) { comboTimer--; if (comboTimer <= 0) comboCount = 1; }
      if (comboScale > 1.0) { comboScale -= 0.05; if (comboScale < 1.0) comboScale = 1.0; }
      if (comboShake > 0) { comboShake *= 0.8; if (comboShake < 0.5) comboShake = 0; }
    }

    ctx.globalCompositeOperation = "lighter";

    for (let l of lasers) { l.update(); l.draw(); }
    lasers = lasers.filter((l) => l.life > 0);

    for (let s of shockwaves) { s.update(); s.draw(); }
    shockwaves = shockwaves.filter((s) => s.alpha > 0);

    if (activeBoss) {
      if (gameState === "playing") activeBoss.update();
      activeBoss.draw();
      if (activeBoss.dead) {
        score += 150 * comboCount; 
        sfx.combo(comboCount + 2); // Play a massive tone for killing the boss
        floatingTexts.push(new FloatingText(activeBoss.x, activeBoss.y, `+${150 * comboCount}`, "#00ff9c"));
        comboCount++; comboTimer = MAX_COMBO_TIME; comboScale = 2.0; comboShake = 15;
        activeBoss = null;
      }
    }

    for (let e of enemies) { 
      if (gameState === "playing") e.update(); 
      e.draw(); 
    }
    enemies = enemies.filter((e) => !e.dead);

    for (let p of particles) { p.update(); p.draw(); }
    particles = particles.filter((p) => p.life > 0);
    
    for (let ft of floatingTexts) { ft.update(); ft.draw(); }
    floatingTexts = floatingTexts.filter((ft) => ft.life > 0);

    ctx.restore(); ctx.globalCompositeOperation = "source-over";

    if (gameState === "playing" && bossWarningTimer > 0) {
      bossWarningTimer--; ctx.save();
      ctx.fillStyle = "#ff3b3b"; ctx.font = "bold 48px 'Orbitron', Arial"; ctx.textAlign = "center";
      ctx.shadowBlur = 20; ctx.shadowColor = "#ff3b3b";
      ctx.globalAlpha = 0.5 + Math.abs(Math.sin(bossWarningTimer * 0.1)) * 0.5;
      ctx.fillText("⚠ BOSS INCOMING ⚠", canvas.width / 2, canvas.height / 2);
      ctx.restore();
      if (bossWarningTimer <= 0) activeBoss = new Boss();
    }

    const isLockedOn = (best !== null);
    crosshair.update(isLockedOn);
    crosshair.draw(crosshairX, crosshairY, isLockedOn);

    if (gameState === "playing" || gameState === "gameover") {
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 28px 'Orbitron', Arial";
      ctx.shadowBlur = 5; ctx.shadowColor = "#000000"; ctx.textAlign = "left";
      ctx.fillText("SCORE: " + score, 20, 40);

      let timeColor = gameTimeLeft <= 10 ? "#ff3b3b" : "#00d0ff";
      ctx.fillStyle = timeColor; ctx.textAlign = "right";
      ctx.fillText("TIME: " + Math.ceil(gameTimeLeft), canvas.width - 20, 40);
      ctx.textAlign = "left"; 

      if (comboCount > 1) {
        ctx.save();
        let comboText = `Combo x${comboCount}`; let color = "#ffffff"; let glow = "#ffffff";
        if (comboCount === 2) { color = "#ffff00"; glow = "#ffff00"; }
        else if (comboCount === 3) { color = "#ff7700"; glow = "#ff7700"; }
        else if (comboCount >= 4) { color = "#ff3b3b"; glow = "#ff3b3b"; comboText += " 🔥"; }
        ctx.globalAlpha = Math.max(0, comboTimer < 60 ? comboTimer / 60 : 1.0);
        let dx = (Math.random() - 0.5) * comboShake; let dy = (Math.random() - 0.5) * comboShake;
        ctx.translate(20 + dx, 80 + dy); ctx.scale(comboScale, comboScale);
        ctx.fillStyle = color; ctx.font = "bold 24px 'Orbitron', Arial";
        ctx.shadowBlur = 15; ctx.shadowColor = glow; ctx.fillText(comboText, 0, 0);
        ctx.restore();
      }
      ctx.shadowBlur = 0; 
    }

    requestAnimationFrame(detectHands);
  }
}