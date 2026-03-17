// Canvas elementini va rasm chizish vositalarini sozlab olamiz
const canvas = document.querySelector("#c");
const ctx = canvas.getContext("2d");

// O'yin maydonining o'lchamlari (15x15 katak)
const COLS = 15;
const ROWS = 15; 
const CELL = canvas.width / COLS; // Bitta katakning pikseldagi o'lchamini aniqlash uchun

// O'yinning holat o'zgaruvchilari
let snake, dir, nextDir, food, score, hiScore, level, speed, loop, paused, running;

// Avvalgi eng yuqori ballni brauzer xotirasidan yuklab olamiz
hiScore = parseInt(localStorage.getItem("snake_hi") || "0");
document.querySelector("#hi").textContent = hiScore;

// ---- WEB AUDIO (Ovozli effektlar) ----
let audioCtx = null;

// Audio tizimini ishga tushirish funksiyasi
function getAudio() {
  if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  
  return audioCtx;
}

// Olma yeganda chiqadigan "pip" ovozi
function playEat(level) {
  const ac  = getAudio();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  
  const freq = 520 + level * 40; // Daraja oshgan sari ovoz o'zgaradi
  
  osc.connect(gain);
  gain.connect(ac.destination);
  
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.6, ac.currentTime + 0.08);
  
  gain.gain.setValueAtTime(0.35, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.18);
  
  osc.start(ac.currentTime);
  osc.stop(ac.currentTime + 0.18);
}

// Daraja oshganda chiqadigan musiqa
function playLevelUp() {
  const ac = getAudio();
  const notes = [523, 659, 784]; // 3 xil nota
  notes.forEach((freq, i) => {
    const osc  = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    const t = ac.currentTime + i * 0.13;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.start(t);
    osc.stop(t + 0.15);
  });
}

// Game over bo'lganda chiqadigan g'amgin ovoz
function playGameOver() {
  const ac  = getAudio();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(300, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(60, ac.currentTime + 0.6);
  gain.gain.setValueAtTime(0.3, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.65);
  osc.start(ac.currentTime);
  osc.stop(ac.currentTime + 0.65);
}

// O'yin ranglari palitrasini belgilaymiz
const C = {
  head:     '#00ff9d',
  body:     '#00cc7a',
  bodyDim: '#009959',
  eye:      '#0a0a12',
  food:     '#de0101',
  foodGlow:'rgba(255,45,120,0.3)',
  grid:     'rgba(255,255,255,0.025)',
  bg:       '#12121e',
};

// O'yin parametrlarini boshlang'ich holatga qaytarish funksiyasi
function initGame() {
  snake = [
    {x: 10, y: 10},
    {x: 9, y: 10},
    {x: 8, y: 10},
  ];
  
  dir = {x: 1, y: 0}; // Ilk harakat yo'nalishi (o'ngga)
  nextDir = {x: 1, y: 0};
  score = 0;
  level = 1;
  speed = 150;
  paused = false;
  running = true;
  placeFood();  // Birinchi ovqatni joylashtirish
  updateUI();  // Ekranni yangilash
  
}

// Tasodifiy bo'sh katakka ovqat joylashtirish funksiyasi
function placeFood() {
  let pos;
  do {
    pos = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS)
    }
  } while(snake.some( s => s.x === pos.x && s.y === pos.y)) // Ilon ustiga tushib qolsa qaytadan tanlaydi
  food = pos;
}

// Ekrandagi yozuvlarni yangilovchi funksiya
function updateUI() {
  document.getElementById('score').textContent  = score;
  document.getElementById('hi').textContent     = hiScore;
  document.getElementById('level').textContent  = level;
  
  const pct = Math.min(((level - 1) / 9) * 100 , 100);
  document.getElementById('speedbar').style.width = (10 + pct*0.9) + '%';
}

// ---- CHIZISH FUNKSIYALARI ----

// Maydon to'rini chizish
function drawGrid() {
  ctx.strokeStyle = C.grid;
  ctx.lineWidth   = 0.5;
  for (let i = 0; i <= COLS; i++) {
    ctx.beginPath();
    ctx.moveTo(i*CELL, 0);
    ctx.lineTo(i*CELL, canvas.height);
    ctx.stroke();
  }
  for (let j = 0; j <= ROWS; j++) {
    ctx.beginPath();
    ctx.moveTo(0, j*CELL);
    ctx.lineTo(canvas.width, j*CELL);
    ctx.stroke();
  }
}

// Burchaklari yumaloq kvadrat chizish uchun yordamchi funksiya
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.lineTo(x+w-r, y);
  ctx.quadraticCurveTo(x+w, y, x+w, y+r);
  ctx.lineTo(x+w, y+h-r);
  ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  ctx.lineTo(x+r, y+h);
  ctx.quadraticCurveTo(x, y+h, x, y+h-r);
  ctx.lineTo(x, y+r);
  ctx.quadraticCurveTo(x, y, x+r, y);
  ctx.closePath();
}

// Ilonni ekranga chizish
function drawSnake() {
  const pad = 2, r = 5;
  snake.forEach((seg, i) => {
    const x = seg.x * CELL + pad;
    const y = seg.y * CELL + pad;
    const s = CELL - pad*2;
    
    if (i === 0) {
      // Ilon boshining nuri (glow)
      ctx.save();
      ctx.shadowColor = C.head;
      ctx.shadowBlur  = 12;
      ctx.fillStyle   = C.head;
      roundRect(x, y, s, s, r);
      ctx.fill();
      ctx.restore();
      
      // Ilon ko'zlari (yo'nalishga qarab joylashadi)
      const ex = dir.x, ey = dir.y;
      const cx = seg.x*CELL + CELL/2;
      const cy = seg.y*CELL + CELL/2;
      const eyeOff = 4;
      const eyeDist = 4;
      
      ctx.fillStyle = C.eye;
      if (ex === 1) { // O'ngga
        ctx.beginPath(); ctx.arc(cx+eyeDist, cy-eyeOff, 2, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx+eyeDist, cy+eyeOff, 2, 0, Math.PI*2); ctx.fill();
      } else if (ex === -1) { // Chapga
        ctx.beginPath(); ctx.arc(cx-eyeDist, cy-eyeOff, 2, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx-eyeDist, cy+eyeOff, 2, 0, Math.PI*2); ctx.fill();
      } else if (ey === -1) { // Tepaga
        ctx.beginPath(); ctx.arc(cx-eyeOff, cy-eyeDist, 2, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx+eyeOff, cy-eyeDist, 2, 0, Math.PI*2); ctx.fill();
      } else { // Pastga
        ctx.beginPath(); ctx.arc(cx-eyeOff, cy+eyeDist, 2, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx+eyeOff, cy+eyeDist, 2, 0, Math.PI*2); ctx.fill();
      }
      
    } else {
      // Ilon tanasi bo'laklari
      const t = i / snake.length;
      ctx.fillStyle = t < 0.5 ? C.body : C.bodyDim;
      roundRect(x+1, y+1, s-2, s-2, r-1);
      ctx.fill();
    }
  });
}

// Ovqatni chizish
function drawFood() {
  const cx = food.x * CELL + CELL/2;
  const cy = food.y * CELL + CELL/2;
  const r  = CELL/2 - 3;
  
  // Ovqat nuri
  ctx.save();
  ctx.shadowColor = C.foodGlow;
  ctx.shadowBlur  = 16;
  ctx.fillStyle   = C.food;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI*2);
  ctx.fill();
  ctx.restore();
  
  // Ovqat ustidagi yaltirash (shine) effekti
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.arc(cx - r*0.3, cy - r*0.3, r*0.3, 0, Math.PI*2);
  ctx.fill();
}

// Umumiy rasm chizish funksiyasi
function draw() {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawFood();
  drawSnake();
  
  // Pauza holatida ekranni xiralashtirish va yozuv chiqarish
  if (paused && running) {
    ctx.fillStyle = 'rgba(10,10,18,0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#e0e0f0';
    ctx.font = "bold 14px 'Press Start 2P'";
    ctx.textAlign = 'center';
    ctx.fillText('PAUZA', canvas.width/2, canvas.height/2);
    ctx.font = "10px 'Rajdhani'";
    ctx.fillStyle = '#555570';
    ctx.fillText("davom etish uchun P bosing", canvas.width/2, canvas.height/2 + 28);
  }
}

// ---- O'YIN QADAMI (Harakat mantiqi) ----
function step() {
  if (paused || !running) return;
  
  dir = { ...nextDir }; // Navbatdagi yo'nalishga o'tamiz
  
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  
  // Devorlar bilan to'qnashuv — Portal effekti (qarshi tomondan chiqib keladi)
  head.x = (head.x + COLS) % COLS;
  head.y = (head.y + ROWS) % ROWS;
  
  // O'z tanasi bilan to'qnashuvni tekshirish
  if (snake.some(s => s.x === head.x && s.y === head.y)) {
    gameOver();
    return;
  }
  
  snake.unshift(head); // Boshing yangi joyga suriladi
  
  // Ovqat yeyish mantiqi
  if (head.x === food.x && head.y === food.y) {
    score += level * 10;
    if (score > hiScore) {
      hiScore = score;
      localStorage.setItem('snake_hi', hiScore);
    }
    
    // Har 5 ta ovqatdan keyin daraja va tezlik oshadi
    const newLevel = Math.min(Math.floor(snake.length / 5) + 1, 10);
    if (newLevel > level) {
      level = newLevel;
      speed = Math.max(60, 150 - (level-1)*10);
      restartLoop();
      playLevelUp();
    } else {
      playEat(level);
    }
    
    placeFood();
    updateUI();
  } else {
    snake.pop(); // Agar ovqat yemasa, dumini o'chiradi (harakat effekti)
  }
  
  draw();
}

// Taymerni (intervalni) yangilash funksiyasi
function restartLoop() {
  clearInterval(loop);
  loop = setInterval(step, speed);
}

// O'yin tugaganda natijalarni ko'rsatuvchi funksiya
function gameOver() {
  running = false;
  clearInterval(loop);
  playGameOver();
  
  const isNew = score >= hiScore && score > 0;
  
  const ov    = document.getElementById('overlay');
  const title = document.getElementById('ov-title');
  const sc    = document.getElementById('ov-score');
  const btn   = document.getElementById('start-btn');
  
  title.className = 'overlay-title gameover';
  title.textContent = 'GAME OVER';
  sc.innerHTML = `Ball: <span>${score}</span><br>Eng yaxshi: <span>${hiScore}</span>${isNew ? '<br><br><span style="color:#f7c948;font-size:9px">✦ YANGI REKORD ✦</span>' : ''}`;
  btn.textContent = 'QAYTA BOSHLASH';
  ov.style.display = 'flex';
  
  draw();
}

// O'yinni boshlash tugmasi bosilganda ishlaydi
function startGame() {
  document.getElementById('overlay').style.display = 'none';
  initGame();
  draw();
  restartLoop();
}

// ---- BOSHQARUV TIZIMI ----
document.addEventListener('keydown', e => {
  switch(e.key) {
    case 'ArrowUp':    case 'w': case 'W':
    if (dir.y !== 1)  nextDir = {x:0, y:-1};
    e.preventDefault(); break;
    case 'ArrowDown':  case 's': case 'S':
    if (dir.y !== -1) nextDir = {x:0, y:1};
    e.preventDefault(); break;
    case 'ArrowLeft':  case 'a': case 'A':
    if (dir.x !== 1)  nextDir = {x:-1, y:0};
    e.preventDefault(); break;
    case 'ArrowRight': case 'd': case 'D':
    if (dir.x !== -1) nextDir = {x:1, y:0};
    e.preventDefault(); break;
    case 'p': case 'P':
    if (running) paused = !paused;
    if (!paused) draw();
    break;
  }
});

// Boshlash tugmasini bog'lash
document.getElementById('start-btn').addEventListener('click', startGame);

// Mobil telefonlar uchun DPAD tugmalarini bog'lash
document.getElementById('btn-up').addEventListener('click',    () => { if(dir.y!==1)  nextDir={x:0,y:-1}; });
document.getElementById('btn-down').addEventListener('click',  () => { if(dir.y!==-1) nextDir={x:0,y:1};  });
document.getElementById('btn-left').addEventListener('click',  () => { if(dir.x!==1)  nextDir={x:-1,y:0}; });
document.getElementById('btn-right').addEventListener('click', () => { if(dir.x!==-1) nextDir={x:1,y:0};  });

// O'yin ochilganda dastlabki tasvirni chizib qo'yish
ctx.fillStyle = C.bg;
ctx.fillRect(0, 0, canvas.width, canvas.height);
drawGrid();
