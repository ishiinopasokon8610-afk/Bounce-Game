// --- 効果音用のオーディオ管理 ---
let audioCtx = null;

function initAudio() {
    try {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) {
                audioCtx = new AudioContextClass();
            }
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    } catch (e) {
        console.log("オーディオがサポートされていません");
    }
}

function playSound(type) {
    if (!audioCtx) return;
    try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;

        if (type === 'paddle') {
            // パドルに当たったときの音
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === 'block') {
            // ブロックを壊したときの音
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(587.33, now);
            osc.frequency.setValueAtTime(880, now + 0.05);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.start(now);
            osc.stop(now + 0.12);
        } else if (type === 'gameover') {
            // ゲームオーバー音
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.linearRampToValueAtTime(100, now + 0.4);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
            osc.start(now);
            osc.stop(now + 0.4);
        } else if (type === 'clear') {
            // クリア時のファンファーレ風
            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, index) => {
                const noteOsc = audioCtx.createOscillator();
                const noteGain = audioCtx.createGain();
                noteOsc.connect(noteGain);
                noteGain.connect(audioCtx.destination);
                noteOsc.frequency.setValueAtTime(freq, now + index * 0.1);
                noteGain.gain.setValueAtTime(0.1, now + index * 0.1);
                noteGain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.1 + 0.2);
                noteOsc.start(now + index * 0.1);
                noteOsc.stop(now + index * 0.1 + 0.2);
            });
        }
    } catch (e) {}
}

// --- ゲームの各要素をクラスで定義 ---

// パドル（自機）クラス
class Paddle {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = 100;
        this.height = 12;
        this.x = (canvas.width - this.width) / 2;
        this.y = canvas.height - this.height - 10;
        this.color = '#00e5ff';
        this.speed = 7;
        this.isMovingLeft = false;
        this.isMovingRight = false;
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.width, this.height, 6);
        ctx.fill();
    }

    update() {
        if (this.isMovingLeft && this.x > 0) {
            this.x -= this.speed;
        }
        if (this.isMovingRight && this.x < this.canvas.width - this.width) {
            this.x += this.speed;
        }
    }
}

// ボールクラス
class Ball {
    constructor(canvas, paddle) {
        this.canvas = canvas;
        this.paddle = paddle;
        this.radius = 8;
        this.reset();
        this.color = '#ffff00';
    }

    reset() {
        this.x = this.canvas.width / 2;
        this.y = this.canvas.height - 40;
        const angle = (Math.random() * Math.PI / 2) - (Math.PI / 4); 
        const speed = 5;
        this.dx = speed * Math.sin(angle);
        this.dy = -speed * Math.cos(angle);
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;

        // 壁との当たり判定（左右）
        if (this.x + this.dx > this.canvas.width - this.radius || this.x + this.dx < this.radius) {
            this.dx = -this.dx;
        }
        // 壁との当たり判定（上）
        if (this.y + this.dy < this.radius) {
            this.dy = -this.dy;
        }
        
        // パドルとの当たり判定
        if (
            this.y + this.dy > this.paddle.y - this.radius && 
            this.y + this.dy < this.paddle.y + this.paddle.height &&
            this.x > this.paddle.x && 
            this.x < this.paddle.x + this.paddle.width
        ) {
            this.dy = -this.dy;
            let hitPoint = this.x - (this.paddle.x + this.paddle.width / 2);
            this.dx = hitPoint * 0.15; 
            playSound('paddle');
        }
    }
}

// ブロッククラス
class Block {
    constructor(x, y, width, height, color) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;
        this.status = 1;
    }

    draw(ctx) {
        if (this.status === 1) {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.roundRect(this.x, this.y, this.width, this.height, 4);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.fillRect(this.x, this.y, this.width, this.height / 3);
        }
    }
}

// --- ゲーム全体を統括するメインクラス ---
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.isRunning = false;
        this.score = 0;
        
        this.scoreElement = document.getElementById('score');
        this.startButton = document.getElementById('startButton');
        this.messageElement = document.getElementById('message');

        this.paddle = new Paddle(this.canvas);
        this.ball = new Ball(this.canvas, this.paddle);
        this.blocks = [];
        
        this.initBlocks();

        this.startButton.addEventListener('click', () => this.startGame());
        
        document.addEventListener('keydown', (e) => this.keyDownHandler(e));
        document.addEventListener('keyup', (e) => this.keyUpHandler(e));
        
        this.canvas.addEventListener('mousemove', (e) => this.mouseMoveHandler(e));
        this.canvas.addEventListener('touchmove', (e) => this.touchMoveHandler(e), {passive: false});

        this.draw();
    }

    initBlocks() {
        this.blocks = [];
        const rowCount = 5;
        const colCount = 8;
        const blockWidth = 60;
        const blockHeight = 20;
        const padding = 10;
        const offsetTop = 40;
        const offsetLeft = (this.canvas.width - (colCount * (blockWidth + padding) - padding)) / 2;

        const colors = ['#ff5252', '#ff4081', '#e040fb', '#7c4dff', '#536dfe'];

        for (let c = 0; c < colCount; c++) {
            this.blocks[c] = [];
            for (let r = 0; r < rowCount; r++) {
                let blockX = (c * (blockWidth + padding)) + offsetLeft;
                let blockY = (r * (blockHeight + padding)) + offsetTop;
                this.blocks[c][r] = new Block(blockX, blockY, blockWidth, blockHeight, colors[r]);
            }
        }
    }

    keyDownHandler(e) {
        if (e.key === "Right" || e.key === "ArrowRight") {
            this.paddle.isMovingRight = true;
        } else if (e.key === "Left" || e.key === "ArrowLeft") {
            this.paddle.isMovingLeft = true;
        }
    }

    keyUpHandler(e) {
        if (e.key === "Right" || e.key === "ArrowRight") {
            this.paddle.isMovingRight = false;
        } else if (e.key === "Left" || e.key === "ArrowLeft") {
            this.paddle.isMovingLeft = false;
        }
    }

    mouseMoveHandler(e) {
        let relativeX = e.clientX - this.canvas.getBoundingClientRect().left;
        if (relativeX > 0 && relativeX < this.canvas.width) {
            this.paddle.x = relativeX - this.paddle.width / 2;
        }
    }

    touchMoveHandler(e) {
        e.preventDefault();
        let relativeX = e.touches[0].clientX - this.canvas.getBoundingClientRect().left;
        if (relativeX > 0 && relativeX < this.canvas.width) {
            this.paddle.x = relativeX - this.paddle.width / 2;
        }
    }

    collisionDetection() {
        for (let c = 0; c < this.blocks.length; c++) {
            for (let r = 0; r < this.blocks[c].length; r++) {
                let b = this.blocks[c][r];
                if (b.status === 1) {
                    if (this.ball.x > b.x && this.ball.x < b.x + b.width && 
                        this.ball.y > b.y && this.ball.y < b.y + b.height) {
                        this.ball.dy = -this.ball.dy;
                        b.status = 0;
                        this.score += 10;
                        this.scoreElement.textContent = this.score;
                        playSound('block');

                        let isClear = true;
                        for(let i=0; i<this.blocks.length; i++){
                            for(let j=0; j<this.blocks[i].length; j++){
                                if(this.blocks[i][j].status === 1) isClear = false;
                            }
                        }
                        if(isClear) {
                            this.gameClear();
                        }
                    }
                }
            }
        }
    }

    startGame() {
        initAudio();
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.score = 0;
        this.scoreElement.textContent = this.score;
        this.startButton.textContent = "リスタート";
        this.messageElement.textContent = "ゲーム中...！🔥";
        
        this.initBlocks();
        this.ball.reset();
        this.paddle.x = (this.canvas.width - this.paddle.width) / 2;

        this.update();
    }

    gameOver() {
        this.isRunning = false;
        this.messageElement.textContent = "ゲームオーバー！😭 もう一回やろ！";
        this.startButton.textContent = "もう一回プレイ";
        playSound('gameover');
    }

    gameClear() {
        this.isRunning = false;
        this.messageElement.textContent = "マジ神！✨ ゲームクリア！🎉";
        this.startButton.textContent = "もう一回プレイ";
        playSound('clear');
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.paddle.draw(this.ctx);
        this.ball.draw(this.ctx);
        
        for (let c = 0; c < this.blocks.length; c++) {
            for (let r = 0; r < this.blocks[c].length; r++) {
                this.blocks[c][r].draw(this.ctx);
            }
        }
    }

    update() {
        if (!this.isRunning) {
            this.draw();
            return;
        }

        this.paddle.update();
        this.ball.update();
        this.collisionDetection();

        if (this.ball.y + this.ball.dy > this.canvas.height - this.ball.radius) {
            this.gameOver();
            return;
        }

        this.draw();

        requestAnimationFrame(() => this.update());
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
});