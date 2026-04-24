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
    y: 200,
    radius: 15,
    velocity: 0,
    gravity: 0.4,
    jump: -7,
    color: '#FFD700'
};

let pipes = [];
const pipeWidth = 60;
const pipeGap = 160;
const pipeSpeed = 3.5;
let framesPerPipe = 100;

function resetGame() {
    bird.y = canvas.height / 2;
    bird.velocity = 0;
    pipes = [];
    score = 0;
    frameCount = 0;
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
    for (let pipe of pipes) {
        // Draw using gradients for a 3D effect
        let gradientTop = ctx.createLinearGradient(pipe.x, 0, pipe.x + pipeWidth, 0);
        gradientTop.addColorStop(0, '#2ecc71');
        gradientTop.addColorStop(0.5, '#27ae60');
        gradientTop.addColorStop(1, '#2ecc71');

        ctx.fillStyle = gradientTop;
        ctx.strokeStyle = '#27ae60';
        ctx.lineWidth = 2;

        // Top pipe
        ctx.fillRect(pipe.x, 0, pipeWidth, pipe.topHeight);
        ctx.strokeRect(pipe.x, 0, pipeWidth, pipe.topHeight);
        
        // Pipe cap top
        ctx.fillRect(pipe.x - 5, pipe.topHeight - 20, pipeWidth + 10, 20);
        ctx.strokeRect(pipe.x - 5, pipe.topHeight - 20, pipeWidth + 10, 20);
        
        // Bottom pipe
        const bottomY = pipe.topHeight + pipeGap;
        const bottomHeight = canvas.height - bottomY;
        ctx.fillRect(pipe.x, bottomY, pipeWidth, bottomHeight);
        ctx.strokeRect(pipe.x, bottomY, pipeWidth, bottomHeight);
        
        // Pipe cap bottom
        ctx.fillRect(pipe.x - 5, bottomY, pipeWidth + 10, 20);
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

    // Pipe logic
    if (frameCount % framesPerPipe === 0) {
        spawnPipe();
    }

    for (let i = pipes.length - 1; i >= 0; i--) {
        let pipe = pipes[i];
        pipe.x -= pipeSpeed;

        // Collision detection
        // Circle to rectangle collision approach
        let testX = bird.x;
        let testYTop = bird.y;
        let testYBottom = bird.y;

        // Top pipe collision
        if (bird.x < pipe.x) testX = pipe.x; // Left edge
        else if (bird.x > pipe.x + pipeWidth) testX = pipe.x + pipeWidth; // Right edge

        if (bird.y > pipe.topHeight) testYTop = pipe.topHeight; // Bottom edge of top pipe

        let distXTop = bird.x - testX;
        let distYTop = bird.y - testYTop;
        let distanceTop = Math.sqrt((distXTop*distXTop) + (distYTop*distYTop));

        // Bottom pipe collision
        let bottomY = pipe.topHeight + pipeGap;
        if (bird.y < bottomY) testYBottom = bottomY; // Top edge of bottom pipe

        let distXBottom = bird.x - testX;
        let distYBottom = bird.y - testYBottom;
        let distanceBottom = Math.sqrt((distXBottom*distXBottom) + (distYBottom*distYBottom));

        if (distanceTop <= bird.radius || distanceBottom <= bird.radius) {
            gameOver();
        }

        // Score tracking
        if (pipe.x + pipeWidth < bird.x - bird.radius && !pipe.passed) {
            score++;
            scoreElement.innerText = `Score: ${score}`;
            pipe.passed = true;
            
            // Visual pop on score
            scoreElement.style.transform = 'scale(1.5)';
            setTimeout(() => scoreElement.style.transform = 'scale(1)', 100);

            // Make it slightly harder over time
            if (score % 5 === 0 && framesPerPipe > 60) {
                framesPerPipe -= 5;
            }
        }

        // Remove off-screen pipes
        if (pipe.x + pipeWidth < 0) {
            pipes.splice(i, 1);
        }
    }

    frameCount++;
}

// Background elements for scrolling effect
const clouds = [
    {x: 50, y: 100, scale: 1},
    {x: 250, y: 80, scale: 0.8},
    {x: 150, y: 200, scale: 1.2},
    {x: 350, y: 150, scale: 0.9}
];

function drawBackground() {
    // Fill solid sky color to be safe (though css has it too)
    ctx.fillStyle = '#a0d8ef';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw scrolling clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    
    for (let cloud of clouds) {
        if (isPlaying) {
            cloud.x -= 0.5 * cloud.scale; // Parallax effect
            if (cloud.x + 100 < 0) {
                cloud.x = canvas.width + 50;
                cloud.y = Math.random() * (canvas.height / 2);
            }
        }

        ctx.beginPath();
        ctx.arc(cloud.x, cloud.y, 30 * cloud.scale, 0, Math.PI * 2);
        ctx.arc(cloud.x + 40 * cloud.scale, cloud.y, 40 * cloud.scale, 0, Math.PI * 2);
        ctx.arc(cloud.x + 80 * cloud.scale, cloud.y, 30 * cloud.scale, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Draw ground line
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(0, canvas.height - 10, canvas.width, 10);
    ctx.fillStyle = '#228B22';
    ctx.fillRect(0, canvas.height - 15, canvas.width, 5);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    drawBackground();
    drawPipes();
    drawBird();
}

function gameLoop() {
    update();
    draw();
    
    if (!isGameOver) {
        animationId = requestAnimationFrame(gameLoop);
    }
}

function jump() {
    if (isGameOver) return;
    
    if (!isPlaying) {
        startGame();
    }
    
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
    gameOverScreen.classList.remove('hidden');
    
    // Draw one last time to ensure explosion/death state is rendered (if any)
    draw();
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
