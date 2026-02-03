const CANVAS_W = 1200;
const CANVAS_H = 800;

const START_MARGIN_X = 90;
const START_MARGIN_Y = 90;
const MAME_RADIUS = 8;
const MAME_DRAW_SIZE = 28;
const ONI_RADIUS = 24;

const SHOT_POWER = 8.5;
const BOUNCE_DAMPING = 0.8; // 反射するたびに減速
const HIT_DRAG_PER_SEC = 0.8; // 最初に鬼へ当たった後、徐々に減速（1秒あたり）
const MIN_SPEED_TO_STOP = 0.35;

const BG_COLOR = [255, 250, 235]; // 黄色がかった白

let mameImg;
let oniImg;

let shots = 0;
let state = "ready"; // ready | flying | clear

let stage = 1;
let oniPositions = [];
let oniAlive = [];

let mamePos;
let mameVel;
let slowAfterFirstHit;

function preload() {
    mameImg = loadImage("data/mame.svg");
    oniImg = loadImage("data/oni.svg");
}

function setup() {
    createCanvas(CANVAS_W, CANVAS_H);
    imageMode(CENTER);
    textFont("Zen Kaku Gothic New, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial");
    startStage(1);
}

function draw() {
    background(BG_COLOR[0], BG_COLOR[1], BG_COLOR[2]);
    drawFrame();

    if (state === "ready") {
        drawAimGuide();
    } else if (state === "flying") {
        stepMame();
        checkHitOnis();
        if (countAliveOnis() === 0) {
            state = "clear";
            mameVel.mult(0);
        } else if (mameVel.mag() < MIN_SPEED_TO_STOP) {
            resetMame();
            state = "ready";
        }
    }

    drawOnis();
    drawMame();
    drawHud();
}

function mousePressed() {
    if (state === "clear") {
        startStage(stage + 1);
        return;
    }
    if (state !== "ready") {
        return;
    }
    shoot();
}

function keyPressed() {
    if (key === "r" || key === "R") {
        startStage(1);
    }
}

function startStage(nextStage) {
    stage = max(1, floor(nextStage));
    shots = 0;
    state = "ready";
    resetMame();
    placeOnisRandom(getOniCountForStage(stage));
}

function resetMame() {
    mamePos = createVector(START_MARGIN_X, height - START_MARGIN_Y);
    mameVel = createVector(0, 0);
    slowAfterFirstHit = false;
}

function getOniCountForStage(stageNumber) {
    return min(10, stageNumber);
}

function placeOnisRandom(count) {
    const margin = 60;
    const minDistFromStart = 240;
    const minDistBetweenOnis = 120;

    const startPos = createVector(START_MARGIN_X, height - START_MARGIN_Y);
    const placed = [];

    for (let i = 0; i < 2000 && placed.length < count; i++) {
        const x = random(margin, width - margin);
        const y = random(margin, height - margin);
        const candidate = createVector(x, y);

        if (candidate.dist(startPos) < minDistFromStart) {
            continue;
        }
        let ok = true;
        for (const p of placed) {
            if (candidate.dist(p) < minDistBetweenOnis) {
                ok = false;
                break;
            }
        }
        if (!ok) {
            continue;
        }
        placed.push(candidate);
    }

    if (placed.length === 0) {
        placed.push(createVector(width * 0.75, height * 0.35));
    }

    oniPositions = placed;
    oniAlive = placed.map(() => true);
}

function shoot() {
    const startX = START_MARGIN_X;
    const startY = height - START_MARGIN_Y;
    const aim = createVector(mouseX - startX, mouseY - startY);
    if (aim.mag() < 1) {
        return;
    }
    aim.normalize();
    mameVel = aim.mult(SHOT_POWER);
    mamePos = createVector(startX, startY);
    slowAfterFirstHit = false;
    shots += 1;
    state = "flying";
}

function stepMame() {
    mamePos.add(mameVel);

    let bounced = false;
    if (mamePos.x - MAME_RADIUS <= 0) {
        mamePos.x = MAME_RADIUS;
        mameVel.x *= -1;
        bounced = true;
    } else if (mamePos.x + MAME_RADIUS >= width) {
        mamePos.x = width - MAME_RADIUS;
        mameVel.x *= -1;
        bounced = true;
    }

    if (mamePos.y - MAME_RADIUS <= 0) {
        mamePos.y = MAME_RADIUS;
        mameVel.y *= -1;
        bounced = true;
    } else if (mamePos.y + MAME_RADIUS >= height) {
        mamePos.y = height - MAME_RADIUS;
        mameVel.y *= -1;
        bounced = true;
    }

    if (bounced) {
        mameVel.mult(BOUNCE_DAMPING);
    }

    if (slowAfterFirstHit) {
        applyPerSecondDamping(mameVel, HIT_DRAG_PER_SEC);
    }
}

function applyPerSecondDamping(vec, perSecondFactor) {
    if (perSecondFactor >= 1) {
        return;
    }
    const dtSec = max(0, deltaTime) / 1000;
    const f = pow(perSecondFactor, dtSec);
    vec.mult(f);
}

function checkHitOnis() {
    let hitCount = 0;
    for (let i = 0; i < oniPositions.length; i++) {
        if (!oniAlive[i]) {
            continue;
        }
        if (mamePos.dist(oniPositions[i]) <= MAME_RADIUS + ONI_RADIUS * 0.75) {
            oniAlive[i] = false;
            hitCount += 1;
        }
    }
    if (hitCount > 0) {
        slowAfterFirstHit = true;
    }
    return hitCount;
}

function countAliveOnis() {
    let alive = 0;
    for (const a of oniAlive) {
        if (a) {
            alive += 1;
        }
    }
    return alive;
}

function drawFrame() {
    noFill();
    stroke(110);
    strokeWeight(2);
    rect(1, 1, width - 2, height - 2, 10);
}

function drawAimGuide() {
    const a = createVector(START_MARGIN_X, height - START_MARGIN_Y);
    const b = createVector(mouseX, mouseY);
    const dir = p5.Vector.sub(b, a);
    const len = constrain(dir.mag(), 0, 140);
    dir.normalize().mult(len);

    stroke(60);
    strokeWeight(2);
    line(a.x, a.y, a.x + dir.x, a.y + dir.y);

    noStroke();
    fill(60, 160);
    circle(a.x + dir.x, a.y + dir.y, 8);
}

function drawMame() {
    if (mameImg) {
        image(mameImg, mamePos.x, mamePos.y, MAME_DRAW_SIZE, MAME_DRAW_SIZE);
        return;
    }
    noStroke();
    fill(60);
    circle(mamePos.x, mamePos.y, MAME_RADIUS * 2);
}

function drawOnis() {
    const size = 72;
    for (let i = 0; i < oniPositions.length; i++) {
        if (!oniAlive[i]) {
            continue;
        }
        const p = oniPositions[i];
        if (oniImg) {
            image(oniImg, p.x, p.y, size, size);
        } else {
            noStroke();
            fill(255, 70, 70);
            circle(p.x, p.y, ONI_RADIUS * 2);
        }
    }
}

function drawHud() {
    noStroke();
    fill(40);
    textSize(14);
    textAlign(LEFT, TOP);
    text(`ショット: ${shots}`, 12, 10);
    text(`残り: ${countAliveOnis()}`, 12, 28);

    textAlign(RIGHT, TOP);
    text(`ステージ ${stage}`, width - 12, 10);
    textAlign(LEFT, TOP);

    if (state === "clear") {
        drawClearOverlay();
    }
}

function drawClearOverlay() {
    textAlign(CENTER, CENTER);
    fill(30);
    textSize(26);
    text("クリア！", width / 2, height / 2 - 10);
    textSize(14);
    text("クリックで次のステージ / Rで最初から", width / 2, height / 2 + 20);
}

