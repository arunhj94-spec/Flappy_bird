const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const gameOverScreen = document.getElementById('game-over');
const title = document.getElementById('title');
const finalScoreElement = document.getElementById('final-score');
const gameContainer = document.getElementById('game-container');

// Set canvas resolution to match its CSS size
function resizeCanvas() {
    canvas.width = gameContainer.clientWidth;
    canvas.height = gameContainer.clientHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Game state
let isPlaying = false;
let isGameOver = false;
let score = 0;
let frameCount = 0;
let animationId;

// Game objects
const bird = {
    x: 80,
    y: 0,   // set properly after canvas is sized
    radius: 15,
    velocity: 0,
    gravity: 0.4,
    jump: -7,
    color: '#FFD700'
};

let pipes = [];
let feathers = [];

// ── Theme system ──────────────────────────────────────────────────────────────
const THEMES = [
    {
        name: 'day',
        sky1: '#87CEEB', sky2: '#a0d8ef',
        groundBase: '#8B4513', groundTop: '#228B22',
        pipe1: '#2ecc71',  pipe2: '#27ae60',
        pipeStroke: '#1e8449'
    },
    {
        name: 'night',
        sky1: '#020b18', sky2: '#0d1b2a',
        groundBase: '#080f1a', groundTop: '#0f3020',
        pipe1: '#2d7a8a',  pipe2: '#1d5c6a',
        pipeStroke: '#0e3d4a'
    },
    {
        name: 'volcano',
        sky1: '#0d0000', sky2: '#3b0a00',
        groundBase: '#1a0000', groundTop: '#c0390a',
        pipe1: '#5c2d00',  pipe2: '#3d1a00',
        pipeStroke: '#8B4513'
    },
    {
        name: 'waterfall',
        sky1: '#0a2a1a', sky2: '#1a6040',
        groundBase: '#1a3a2a', groundTop: '#29b6f6',
        pipe1: '#4a7a30',  pipe2: '#2d5a1a',
        pipeStroke: '#1b3a10'
    }
];
let themeIndex   = 0;
let flashAlpha   = 0;   // white flash overlay on theme change

// Stars (night theme) — pre-generated once
const STARS = Array.from({ length: 80 }, () => ({
    x: Math.random(),   // stored as fraction of canvas width
    y: Math.random() * 0.75,
    r: 0.5 + Math.random() * 1.8,
    twinkle: Math.random() * Math.PI * 2
}));

// Ember particles (volcano theme)
let embers = [];
function spawnEmbers() {
    if (Math.random() < 0.4) {
        embers.push({
            x: Math.random() * canvas.width,
            y: canvas.height - 15,
            vx: (Math.random() - 0.5) * 1.5,
            vy: -(1.5 + Math.random() * 2.5),
            alpha: 1,
            size: 1.5 + Math.random() * 2.5,
            color: Math.random() < 0.5 ? '#ff6600' : '#ffcc00'
        });
    }
}
function updateEmbers() {
    spawnEmbers();
    for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.x  += e.vx;
        e.y  += e.vy;
        e.vy += 0.04;   // slight gravity
        e.alpha -= 0.012;
        if (e.alpha <= 0) embers.splice(i, 1);
    }
}
function drawEmbers() {
    for (const e of embers) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, e.alpha);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fillStyle = e.color;
        ctx.fill();
        ctx.restore();
    }
}

// Water drop / streak particles (waterfall theme)
let waterDrops = [];
function createWaterDrop(randomY = false) {
    return {
        x:      Math.random() * canvas.width,
        y:      randomY ? Math.random() * canvas.height : -20,
        vy:     5 + Math.random() * 6,
        length: 10 + Math.random() * 18,
        alpha:  0.35 + Math.random() * 0.45,
        width:  0.8 + Math.random() * 1.4
    };
}
function initWaterDrops() {
    waterDrops = [];
    for (let i = 0; i < 70; i++) waterDrops.push(createWaterDrop(true));
}
function updateWaterDrops() {
    if (themeIndex !== 3) return;
    if (waterDrops.length === 0) initWaterDrops();
    for (let i = 0; i < waterDrops.length; i++) {
        waterDrops[i].y += waterDrops[i].vy;
        if (waterDrops[i].y - waterDrops[i].length > canvas.height) {
            waterDrops[i] = createWaterDrop(false); // respawn at top
        }
    }
}
function drawWaterDrops() {
    ctx.save();
    for (const d of waterDrops) {
        ctx.globalAlpha  = d.alpha;
        ctx.strokeStyle  = '#aeeeff';
        ctx.lineWidth    = d.width;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - d.length);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
    }
    ctx.restore();
}

function getTheme() { return THEMES[themeIndex]; }

function triggerThemeChange(newIndex) {
    themeIndex = newIndex;
    flashAlpha = 1;
    embers     = [];
    if (newIndex === 3) initWaterDrops(); else waterDrops = [];
}

function updateTheme() {
    const wanted = Math.min(THEMES.length - 1, Math.floor(score / 20));
    if (wanted !== themeIndex) triggerThemeChange(wanted);
}
// ─────────────────────────────────────────────────────────────────────────────
const pipeWidth = 60;
const pipeGap = 190;
const pipeSpeed = 3.5;
const PIPE_SPACING = 380; // fixed pixel distance between pipe spawns
let nextPipeX = 0;        // x position at which the next pipe will spawn

function resetGame() {
    // Place bird at ~30% height so it doesn't overlap the start button
    bird.y = canvas.height * 0.30;
    bird.velocity = 0;
    pipes    = [];
    feathers = [];
    embers      = [];
    waterDrops  = [];
    score      = 0;
    frameCount = 0;
    themeIndex = 0;
    flashAlpha = 0;
    nextPipeX = canvas.width + 80; // first pipe appears 80px off screen right
    scoreElement.innerText = `Score: ${score}`;
    isGameOver = false;
    gameOverScreen.classList.add('hidden');
}

function spawnPipe() {
    const minHeight = 50;
    const maxHeight = canvas.height - pipeGap - minHeight;
    const topHeight = Math.floor(Math.random() * (maxHeight - minHeight + 1) + minHeight);
    
    pipes.push({
        x: canvas.width,
        topHeight: topHeight,
        passed: false
    });
}

function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    
    // Rotate bird based on velocity
    let rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (bird.velocity * 0.1)));
    ctx.rotate(rotation);

    // Body
    ctx.beginPath();
    ctx.arc(0, 0, bird.radius, 0, Math.PI * 2);
    ctx.fillStyle = bird.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#333';
    ctx.stroke();
    
    // Eye
    ctx.beginPath();
    ctx.arc(6, -5, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -5, 2, 0, Math.PI * 2);
    ctx.fillStyle = 'black';
    ctx.fill();
    
    // Wing
    ctx.beginPath();
    ctx.ellipse(-5, 0, 8, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFA500';
    ctx.fill();
    ctx.stroke();

    // Beak
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(20, 2);
    ctx.lineTo(10, 5);
    ctx.fillStyle = '#FF4500';
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

function drawPipes() {
    const t = getTheme();
    for (let pipe of pipes) {
        const grad = ctx.createLinearGradient(pipe.x, 0, pipe.x + pipeWidth, 0);
        grad.addColorStop(0,   t.pipe1);
        grad.addColorStop(0.5, t.pipe2);
        grad.addColorStop(1,   t.pipe1);

        ctx.fillStyle   = grad;
        ctx.strokeStyle = t.pipeStroke;
        ctx.lineWidth   = 2;

        // Top pipe
        ctx.fillRect  (pipe.x, 0, pipeWidth, pipe.topHeight);
        ctx.strokeRect(pipe.x, 0, pipeWidth, pipe.topHeight);
        // Cap top
        ctx.fillRect  (pipe.x - 5, pipe.topHeight - 20, pipeWidth + 10, 20);
        ctx.strokeRect(pipe.x - 5, pipe.topHeight - 20, pipeWidth + 10, 20);

        // Bottom pipe
        const bottomY      = pipe.topHeight + pipeGap;
        const bottomHeight = canvas.height - bottomY;
        ctx.fillRect  (pipe.x, bottomY, pipeWidth, bottomHeight);
        ctx.strokeRect(pipe.x, bottomY, pipeWidth, bottomHeight);
        // Cap bottom
        ctx.fillRect  (pipe.x - 5, bottomY, pipeWidth + 10, 20);
        ctx.strokeRect(pipe.x - 5, bottomY, pipeWidth + 10, 20);
    }
}

function update() {
    if (!isPlaying) return;

    bird.velocity += bird.gravity;
    bird.y += bird.velocity;

    // Floor collision
    if (bird.y + bird.radius >= canvas.height) {
        gameOver();
    }
    
    // Ceiling collision
    if (bird.y - bird.radius <= 0) {
        bird.y = bird.radius;
        bird.velocity = 0;
    }

    // Pipe logic — spawn when the last pipe has moved far enough
    if (pipes.length === 0 || pipes[pipes.length - 1].x <= nextPipeX - PIPE_SPACING) {
        spawnPipe();
    }

    for (let i = pipes.length - 1; i >= 0; i--) {
        let pipe = pipes[i];
        pipe.x -= pipeSpeed;

        // Collision detection (circle vs rectangle)
        let testX = bird.x;
        let testYTop = bird.y;
        let testYBottom = bird.y;

        // Top pipe collision
        if (bird.x < pipe.x) testX = pipe.x;
        else if (bird.x > pipe.x + pipeWidth) testX = pipe.x + pipeWidth;

        if (bird.y > pipe.topHeight) testYTop = pipe.topHeight;

        let distXTop = bird.x - testX;
        let distYTop = bird.y - testYTop;
        let distanceTop = Math.sqrt((distXTop * distXTop) + (distYTop * distYTop));

        // Bottom pipe collision
        let bottomY = pipe.topHeight + pipeGap;
        if (bird.y < bottomY) testYBottom = bottomY;

        let distXBottom = bird.x - testX;
        let distYBottom = bird.y - testYBottom;
        let distanceBottom = Math.sqrt((distXBottom * distXBottom) + (distYBottom * distYBottom));

        if (distanceTop <= bird.radius || distanceBottom <= bird.radius) {
            gameOver();
        }

        // Score tracking
        if (pipe.x + pipeWidth < bird.x - bird.radius && !pipe.passed) {
            score++;
            scoreElement.innerText = `Score: ${score}`;
            pipe.passed = true;
            playScoreSound();   // 🔔 ding!
            updateTheme();      // check if we crossed a 50-point milestone

            // Visual pop on score
            scoreElement.style.transform = 'scale(1.5)';
            setTimeout(() => scoreElement.style.transform = 'scale(1)', 100);
        }

        // Remove off-screen pipes
        if (pipe.x + pipeWidth < 0) {
            pipes.splice(i, 1);
        }
    }

    frameCount++;
}

// ── Web Audio SFX ────────────────────────────────────────────────────────────
let audioCtx = null;

function getAudioCtx() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (browser autoplay policy)
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

/** Pleasant two-note ascending ding — played when bird passes a pole */
function playScoreSound() {
    const ac = getAudioCtx();
    const notes = [523.25, 880];   // C5 → A5
    notes.forEach((freq, i) => {
        const osc  = ac.createOscillator();
        const gain = ac.createGain();
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.type = 'sine';
        const t = ac.currentTime + i * 0.11;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.35, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.start(t);
        osc.stop(t + 0.25);
    });
}

/** Short wing-flap whoosh — played on every jump */
function playFlapSound() {
    const ac = getAudioCtx();
    const osc  = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, ac.currentTime + 0.09);
    gain.gain.setValueAtTime(0.18, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.11);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + 0.13);
}

/** Gritty descending thud — played on collision */
function playDeathSound() {
    const ac = getAudioCtx();
    // Low thud
    const osc  = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + 0.35);
    gain.gain.setValueAtTime(0.55, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.4);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + 0.45);
}
// ─────────────────────────────────────────────────────────────────────────────

// ── Feather particle system ──────────────────────────────────────────────────
const FEATHER_COLORS = ['#FFD700', '#FFA500', '#FFFACD', '#FF8C00', '#FFEC8B', '#ffffff'];

function spawnFeathers(x, y) {
    for (let i = 0; i < 22; i++) {
        feathers.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 7,          // spread left/right
            vy: -(Math.random() * 4 + 1),            // initial upward burst
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.25,
            alpha: 1,
            fadeRate: 0.016 + Math.random() * 0.01,  // different fade speeds
            size: 5 + Math.random() * 6,
            color: FEATHER_COLORS[Math.floor(Math.random() * FEATHER_COLORS.length)],
            gravity: 0.13
        });
    }
}

function updateFeathers() {
    for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i];
        f.vy += f.gravity;   // gravity pulls down
        f.vx *= 0.98;        // gentle air resistance
        f.x += f.vx;
        f.y += f.vy;
        f.rotation += f.rotationSpeed;
        f.alpha -= f.fadeRate;
        if (f.alpha <= 0) feathers.splice(i, 1);
    }
}

function drawFeathers() {
    for (const f of feathers) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.alpha);
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rotation);

        // Feather body — slim ellipse
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size * 0.28, f.size, 0, 0, Math.PI * 2);
        ctx.fillStyle = f.color;
        ctx.fill();

        // Central quill
        ctx.beginPath();
        ctx.moveTo(0, -f.size);
        ctx.lineTo(0,  f.size);
        ctx.strokeStyle = `rgba(160, 100, 0, ${f.alpha})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();

        ctx.restore();
    }
}
// ─────────────────────────────────────────────────────────────────────────────

// Background elements for scrolling effect
const clouds = [
    { x: 60,  y: 70,  scale: 1.0 },
    { x: 310, y: 50,  scale: 0.8 },
    { x: 570, y: 90,  scale: 1.2 },
    { x: 820, y: 60,  scale: 0.9 }
];

function drawCloud(cx, cy, scale, color = 'rgba(255,255,255,0.88)') {
    ctx.fillStyle = color;
    // Left puff
    ctx.beginPath();
    ctx.arc(cx, cy, 28 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Centre puff (taller)
    ctx.beginPath();
    ctx.arc(cx + 38 * scale, cy - 8 * scale, 36 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Right puff
    ctx.beginPath();
    ctx.arc(cx + 76 * scale, cy, 28 * scale, 0, Math.PI * 2);
    ctx.fill();
}

function drawBackground() {
    const t = getTheme();

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGrad.addColorStop(0,   t.sky1);
    skyGrad.addColorStop(1,   t.sky2);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // ── Night theme extras: stars + moon ─────────────────────────────────────
    if (themeIndex === 1) {
        const tw = frameCount * 0.04;
        for (const s of STARS) {
            const alpha = 0.5 + 0.5 * Math.sin(tw + s.twinkle);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(s.x * canvas.width, s.y * canvas.height, s.r, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.restore();
        }
        // Moon
        const mx = canvas.width * 0.78, my = canvas.height * 0.12, mr = 28;
        const moonGlow = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 1.6);
        moonGlow.addColorStop(0,   'rgba(255,255,220,0.25)');
        moonGlow.addColorStop(1,   'rgba(255,255,220,0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fillStyle = '#fffde0';
        ctx.fill();
    }

    // ── Volcano theme extras: lava glow at horizon ───────────────────────────
    if (themeIndex === 2) {
        const lavaGrad = ctx.createLinearGradient(0, canvas.height * 0.6, 0, canvas.height);
        lavaGrad.addColorStop(0, 'rgba(200,40,0,0)');
        lavaGrad.addColorStop(1, 'rgba(255,80,0,0.35)');
        ctx.fillStyle = lavaGrad;
        ctx.fillRect(0, canvas.height * 0.6, canvas.width, canvas.height * 0.4);
    }

    // ── Waterfall theme extras: pool shimmer at ground ───────────────────────────
    if (themeIndex === 3) {
        // Pool glow at the bottom
        const poolGrad = ctx.createLinearGradient(0, canvas.height * 0.7, 0, canvas.height);
        poolGrad.addColorStop(0, 'rgba(30,160,220,0)');
        poolGrad.addColorStop(1, 'rgba(30,200,255,0.4)');
        ctx.fillStyle = poolGrad;
        ctx.fillRect(0, canvas.height * 0.7, canvas.width, canvas.height * 0.3);
        // Shimmer ripple lines on pool surface
        const rippleY = canvas.height - 20;
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(frameCount * 0.08);
        ctx.strokeStyle = '#7ee8fa';
        ctx.lineWidth   = 1;
        for (let rx = 0; rx < canvas.width; rx += 18) {
            ctx.beginPath();
            ctx.moveTo(rx, rippleY);
            ctx.lineTo(rx + 9 + 6 * Math.sin(frameCount * 0.05 + rx), rippleY);
            ctx.stroke();
        }
        ctx.restore();
    }

    // Scrolling clouds (day=white, night=dim blue, volcano=smoke, waterfall=mist)
    const cloudColor = themeIndex === 0 ? 'rgba(255,255,255,0.88)'
        : themeIndex === 1 ? 'rgba(80,110,160,0.45)'
        : themeIndex === 2 ? 'rgba(60,20,0,0.55)'
        :                    'rgba(200,245,255,0.35)';
    for (let cloud of clouds) {
        if (isPlaying) {
            cloud.x -= 0.5 * cloud.scale;
            if (cloud.x + 120 * cloud.scale < 0) {
                cloud.x = canvas.width + 80;
                cloud.y = 30 + Math.random() * (canvas.height * 0.35);
            }
        }
        drawCloud(cloud.x, cloud.y, cloud.scale, cloudColor);
    }

    // Ground
    ctx.fillStyle = t.groundBase;
    ctx.fillRect(0, canvas.height - 10, canvas.width, 10);
    ctx.fillStyle = t.groundTop;
    ctx.fillRect(0, canvas.height - 15, canvas.width, 5);

    // ── White flash overlay on theme transition ───────────────────────────────
    if (flashAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle   = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        flashAlpha = Math.max(0, flashAlpha - 0.04);
    }

    // ── Theme label banner (fades in then out) ────────────────────────────────
    if (flashAlpha > 0.01) {
        const labels = ['☀️  Day Mode', '🌙  Night Mode', '🌋  Volcano Mode', '🌊  Waterfall Mode'];
        ctx.save();
        ctx.globalAlpha = Math.min(1, flashAlpha * 3);
        ctx.font        = 'bold 22px Segoe UI, sans-serif';
        ctx.textAlign   = 'center';
        ctx.fillStyle   = '#333';
        ctx.fillText(labels[themeIndex], canvas.width / 2, canvas.height / 2);
        ctx.restore();
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground();
    if (themeIndex === 3) drawWaterDrops(); // waterfall streaks behind pipes
    if (themeIndex === 2) drawEmbers();     // volcano embers behind pipes
    drawPipes();
    drawBird();
    drawFeathers();   // feathers render on top of everything
}

function gameLoop() {
    updateFeathers();                           // always update particles
    if (themeIndex === 2) updateEmbers();       // volcano embers
    if (themeIndex === 3) updateWaterDrops();   // waterfall drops
    update();
    draw();

    // Keep loop alive while feathers are still animating
    if (!isGameOver || feathers.length > 0) {
        animationId = requestAnimationFrame(gameLoop);
    }
}

function jump() {
    if (isGameOver) return;

    if (!isPlaying) {
        startGame();
    }

    playFlapSound();     // 🪶 whoosh on every flap
    bird.velocity = bird.jump;
}

function startGame() {
    if(isPlaying) return;
    
    isPlaying = true;
    startBtn.classList.add('hidden');
    title.style.opacity = '0';
    
    // Stop any existing animation loop to prevent double loops
    if(animationId) cancelAnimationFrame(animationId);
    
    gameLoop();
}

function gameOver() {
    isGameOver = true;
    isPlaying = false;
    finalScoreElement.innerText = score;

    playDeathSound();        // 💥 thud on collision

    // 🪶 Burst feathers at bird position before stopping
    spawnFeathers(bird.x, bird.y);

    // Delay game-over screen slightly so feathers + sound play first
    setTimeout(() => {
        gameOverScreen.classList.remove('hidden');
    }, 600);
}

// Event Listeners
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // prevent jumping immediately
    resetGame();
    startGame();
});

// Jump controls
canvas.addEventListener('mousedown', jump);
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault(); // Prevent default touch actions like scrolling
    jump();
}, { passive: false });

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
        jump();
        e.preventDefault();
    }
});

// Initial draw
resetGame();
draw();
