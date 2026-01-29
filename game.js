const canvas = document.getElementById('marioGame');
const ctx = canvas.getContext('2d');

// Размеры мира
const WORLD_WIDTH = 2000;
const WORLD_HEIGHT = 1500;

// Состояние игры
const keys = {};
let score = 0;
let isMenuOpen = false;
let gameOver = false;

// --- Управление ---
window.onkeydown = (e) => {
    if (e.code === 'Escape') toggleMenu();
    keys[e.code] = true;
};
window.onkeyup = (e) => keys[e.code] = false;

// ЛКМ для Красного танка
canvas.onmousedown = (e) => {
    if (e.button === 0 && !isMenuOpen && !gameOver) p2.shoot();
};

class Tank {
    constructor(x, y, color, controls, isPlayer = true) {
        this.x = x; this.y = y; this.color = color;
        this.angle = 0; this.speed = 4;
        this.bullets = []; this.lastShot = 0;
        this.hp = isPlayer ? 3 : 2;
        this.w = 40; this.h = 40;
        this.controls = controls;
        this.isPlayer = isPlayer;
        this.aiTimer = 0;
    }

    shoot() {
        if (this.hp > 0 && Date.now() - this.lastShot > 500) {
            this.bullets.push({ x: this.x, y: this.y, a: this.angle, s: 10 });
            this.lastShot = Date.now();
        }
    }

    update(walls, target = null) {
        if (this.hp <= 0 || isMenuOpen || gameOver) return;

        let mx = 0, my = 0;

        if (this.isPlayer) {
            // Игрок: только 4 направления
            if (keys[this.controls.up]) { my = -this.speed; this.angle = -Math.PI/2; }
            else if (keys[this.controls.down]) { my = this.speed; this.angle = Math.PI/2; }
            else if (keys[this.controls.left]) { mx = -this.speed; this.angle = Math.PI; }
            else if (keys[this.controls.right]) { mx = this.speed; this.angle = 0; }

            if (keys[this.controls.shoot]) this.shoot();
        } else if (target) {
            // ИИ: Честные повороты на 90 градусов
            if (Date.now() - this.aiTimer > 1000) {
                let dx = target.x - this.x;
                let dy = target.y - this.y;
                if (Math.abs(dx) > Math.abs(dy)) this.angle = dx > 0 ? 0 : Math.PI;
                else this.angle = dy > 0 ? Math.PI/2 : -Math.PI/2;
                this.aiTimer = Date.now();
            }
            mx = Math.cos(this.angle) * 2.5;
            my = Math.sin(this.angle) * 2.5;
            if (Math.random() < 0.015) this.shoot();
        }

        const ox = this.x, oy = this.y;
        this.x += mx; this.y += my;

        // Коллизии со стенами и границами мира
        let hit = (this.x < 20 || this.x > WORLD_WIDTH - 20 || this.y < 20 || this.y > WORLD_HEIGHT - 20);
        walls.forEach(w => {
            if (this.x < w.x + w.w && this.x + this.w > w.x && this.y < w.y + w.h && this.y + this.h > w.y) hit = true;
        });

        if (hit) { this.x = ox; this.y = oy; }

        // Обновление пуль
        this.bullets.forEach((b, i) => {
            b.x += Math.cos(b.a) * b.s; b.y += Math.sin(b.a) * b.s;
            if (b.x < 0 || b.x > WORLD_WIDTH || b.y < 0 || b.y > WORLD_HEIGHT) this.bullets.splice(i, 1);
        });
    }

    draw(ox, oy) {
        ctx.save();
        ctx.translate(this.x + ox, this.y + oy);
        ctx.rotate(this.angle);
        ctx.fillStyle = this.color;
        ctx.fillRect(-20, -20, 40, 40); // Корпус
        ctx.fillStyle = 'black';
        ctx.fillRect(10, -5, 20, 10);  // Дуло
        ctx.restore();

        this.bullets.forEach(b => {
            ctx.fillStyle = 'white';
            ctx.beginPath(); ctx.arc(b.x + ox, b.y + oy, 5, 0, 7); ctx.fill();
        });
    }
}

// --- Инициализация объектов ---
const p1 = new Tank(150, 150, 'yellow', { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', shoot: 'Space' });
const p2 = new Tank(1850, 1350, 'red', { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' });
let enemies = [];
const walls = [
    {x: 800, y: 600, w: 400, h: 50},
    {x: 400, y: 200, w: 50, h: 400},
    {x: 1400, y: 800, w: 100, h: 300},
    {x: 1000, y: 1200, w: 500, h: 40}
];

function toggleMenu() {
    if (gameOver) return;
    isMenuOpen = !isMenuOpen;
    document.getElementById('gameMenu').style.display = isMenuOpen ? 'flex' : 'none';
}

function spawn() {
    if (enemies.length < 6 && !isMenuOpen && !gameOver) {
        let ex = Math.random() * WORLD_WIDTH, ey = Math.random() * WORLD_HEIGHT;
        // Чтобы не спавнились на игроке
        if (Math.hypot(ex - p1.x, ey - p1.y) > 400) enemies.push(new Tank(ex, ey, 'green', {}, false));
    }
}
setInterval(spawn, 2500);

// --- ГЛАВНАЯ ОТРИСОВКА ---
function drawView(player, xPos, yPos, width, height) {
    ctx.save();

    // 1. Ограничиваем область рисования для камеры (чтобы не "рисовали" за край)
    ctx.beginPath();
    ctx.rect(xPos, yPos, width, height);
    ctx.clip();

    // 2. Очищаем фон камеры (черный за границами мира)
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(xPos, yPos, width, height);

    // 3. Двигаем камеру
    ctx.translate(xPos + width/2 - player.x, yPos + height/2 - player.y);

    // 4. Рисуем пол мира
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Сетка
    ctx.strokeStyle = '#34495e';
    for(let i=0; i<=WORLD_WIDTH; i+=100) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, WORLD_HEIGHT); ctx.stroke(); }
    for(let i=0; i<=WORLD_HEIGHT; i+=100) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(WORLD_WIDTH, i); ctx.stroke(); }

    // 5. Рисуем стены
    ctx.fillStyle = '#1a1a1a';
    walls.forEach(w => ctx.fillRect(w.x, w.y, w.w, w.h));

    // 6. Рисуем танки и врагов
    if (p1.hp > 0) p1.draw(0, 0);
    if (p2.hp > 0) p2.draw(0, 0);
    enemies.forEach(e => e.draw(0, 0));

    ctx.restore();
}

function loop() {
    if (!isMenuOpen && !gameOver) {
        p1.update(walls);
        p2.update(walls);
        enemies.forEach(e => e.update(walls, p1.hp > 0 ? p1 : p2));

        // Коллизии пуль
        [p1, p2, ...enemies].forEach(attacker => {
            attacker.bullets.forEach((b, bi) => {
                [p1, p2, ...enemies].forEach(target => {
                    if (target !== attacker && target.hp > 0 && Math.hypot(b.x - target.x, b.y - target.y) < 30) {
                        target.hp--;
                        attacker.bullets.splice(bi, 1);
                        if (!target.isPlayer && target.hp <= 0) score++;
                    }
                });
            });
        });

        enemies = enemies.filter(e => e.hp > 0);

        // Проверка смерти
        if (p1.hp <= 0 || p2.hp <= 0) {
            gameOver = true;
            document.getElementById('menuTitle').innerText = "ИГРА ОКОНЧЕНА";
            document.getElementById('btnContinue').style.display = 'none';
            document.getElementById('gameMenu').style.display = 'flex';
        }
    }

    // Отрисовка двух камер
    drawView(p1, 0, 0, canvas.width/2, canvas.height);
    drawView(p2, canvas.width/2, 0, canvas.width/2, canvas.height);

    // Разделительная линия
    ctx.fillStyle = "white";
    ctx.fillRect(canvas.width/2 - 2, 0, 4, canvas.height);

    // Текст интерфейса
    document.getElementById('hp1').innerText = Math.max(0, p1.hp);
    document.getElementById('hp2').innerText = Math.max(0, p2.hp);
    document.getElementById('score').innerText = score;

    if (score >= 50) {
        gameOver = true;
        document.getElementById('menuTitle').innerText = "ПОБЕДА! 50 ОЧКОВ!";
        document.getElementById('gameMenu').style.display = 'flex';
    }

    requestAnimationFrame(loop);
}

loop();
