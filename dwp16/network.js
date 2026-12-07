"use strict";

const reducedNetworkMotion = matchMedia("(prefers-reduced-motion: reduce)");
const networkMotionButtons = [...document.querySelectorAll("[data-network-motion]")];
const networkDialog = document.querySelector(".image-dialog");
const dialogNetwork = networkDialog.querySelector("[data-network]");
const networkWorkspace = document.querySelector(".ai-workspace-zoom");
let networkMotionOverride = null;

function isNetworkMotionEnabled() {
    return networkMotionOverride ?? !reducedNetworkMotion.matches;
}

const networkAnimations = [...document.querySelectorAll("[data-network]")].map(drawNetwork);

function syncNetworkMotion() {
    const label = isNetworkMotionEnabled() ? "Pause network" : "Play network";
    networkMotionButtons.forEach(button => { button.textContent = label; });
    networkAnimations.forEach(sync => sync?.());
}

for (const button of networkMotionButtons) {
    button.hidden = button.closest("dialog") !== null;
    button.addEventListener("click", () => {
        networkMotionOverride = !isNetworkMotionEnabled();
        syncNetworkMotion();
    });
}

networkWorkspace.addEventListener("click", () => {
    if (!networkDialog.open) return;
    dialogNetwork.hidden = false;
    networkDialog.querySelector("[data-network-motion]").hidden = false;
    syncNetworkMotion();
});
networkDialog.addEventListener("close", () => {
    dialogNetwork.hidden = true;
    networkDialog.querySelector("[data-network-motion]").hidden = true;
    syncNetworkMotion();
});
reducedNetworkMotion.addEventListener("change", syncNetworkMotion);
document.addEventListener("visibilitychange", syncNetworkMotion);
syncNetworkMotion();

function drawNetwork(canvas) {
    const context = canvas.getContext("2d");
    const backdrop = document.createElement("canvas");
    const backdropContext = backdrop.getContext("2d");
    if (!context || !backdropContext) return;

    const columns = 23;
    const rows = 9;
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = false;
    let started = null;
    let grid = [];
    let baseGrid = [];
    let scale = 1;
    let lastDraw = -Infinity;
    let pointer = null;

    function noise(index) {
        const value = Math.sin(index * 78.233 + 4.281) * 43758.5453;
        return value - Math.floor(value);
    }

    function project(column, row) {
        const index = column * rows + row;
        const u = (column + (noise(index) - .5) * .6) / (columns - 1);
        const v = (row + (noise(index + 89) - .5) * .54) / (rows - 1) * 2 - 1;
        const shape = Math.sin(Math.PI * Math.max(0, Math.min(1, u))) ** .76;
        const twist = (u * 1.42 - .12) * Math.PI;
        const center = .46 + .125 * Math.sin(u * Math.PI * 2.64 + .45) - u * .06;
        return {
            x: width * (.035 + u * .91 + v * shape * .059 * Math.sin(twist)),
            y: height * (center + v * (.04 + .215 * shape) * Math.cos(twist)
                + .073 * v * v * shape * Math.sin(twist)),
            depth: .4 + .6 * Math.min(1, Math.abs(Math.sin(twist)) + (v + 1) * .11),
        };
    }

    function line(target, from, to, opacity, warm = false) {
        target.beginPath();
        target.moveTo(from.x, from.y);
        target.lineTo(to.x, to.y);
        target.strokeStyle = warm ? `rgba(255, 219, 133, ${opacity})` : `rgba(105, 235, 240, ${opacity})`;
        target.stroke();
    }

    function point(target, position, radius, opacity, warm = false) {
        target.beginPath();
        target.arc(position.x, position.y, radius, 0, 2 * Math.PI);
        target.fillStyle = warm ? `rgba(255, 229, 160, ${opacity})` : `rgba(157, 255, 253, ${opacity})`;
        target.fill();
    }

    function halo(target, position, radius, strength, warm = false) {
        const glow = target.createRadialGradient(position.x, position.y, 0, position.x, position.y, radius);
        glow.addColorStop(0, warm ? `rgba(255, 214, 120, ${strength})` : `rgba(65, 232, 248, ${strength})`);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        target.fillStyle = glow;
        target.fillRect(position.x - radius, position.y - radius, radius * 2, radius * 2);
    }

    function rebuildBackdrop() {
        baseGrid = Array.from({ length: columns }, (_, col) =>
            Array.from({ length: rows }, (_, row) => project(col, row)));
        grid = baseGrid.map(column => column.map(vertex => ({ ...vertex })));
        scale = Math.max(.5, Math.min(1.15, width / 770));
        backdropContext.clearRect(0, 0, width, height);
        halo(backdropContext, grid[9][3], 125 * scale, .17);
        halo(backdropContext, grid[17][6], 120 * scale, .15);
    }

    function positionMesh(seconds) {
        const moving = isNetworkMotionEnabled();
        const radius = 124 * scale;
        for (let col = 0; col < columns; col++) {
            const u = col / (columns - 1);
            const edge = Math.sin(u * Math.PI);
            for (let row = 0; row < rows; row++) {
                const base = baseGrid[col][row];
                const vertex = grid[col][row];
                const phase = u * 9 - seconds * 1.15 + row * .28;
                let x = base.x + (moving ? 3 * scale * edge * Math.sin(phase) : 0);
                let y = base.y + (moving ? 9 * scale * edge * Math.cos(phase) : 0);
                if (moving && pointer) {
                    const dx = pointer.x - x;
                    const dy = pointer.y - y;
                    const attraction = Math.max(0, 1 - Math.hypot(dx, dy) / radius) ** 2 * .34 * edge;
                    x += dx * attraction;
                    y += dy * attraction;
                }
                vertex.x += (x - vertex.x) * (moving ? .24 : 1);
                vertex.y += (y - vertex.y) * (moving ? .24 : 1);
            }
        }
    }

    function drawMesh(target) {
        const corner = [
            { x: width * .18, y: height * .18, column: 8, row: 1 },
            { x: width * .82, y: height * .15, column: 18, row: 6 },
            { x: width * .91, y: height * .72, column: 20, row: 4 },
            { x: width * .43, y: height * .76, column: 8, row: 6 },
        ];
        target.lineWidth = .8;
        for (let col = 0; col < columns; col++) {
            for (let row = 0; row < rows; row++) {
                const p = grid[col][row];
                if (row + 1 < rows) line(target, p, grid[col][row + 1], .06 + p.depth * .18);
                if (col + 1 < columns) line(target, p, grid[col + 1][row], .1 + p.depth * .25);
                if (col + 1 < columns && row + 1 < rows && noise(col * rows + row) > .34) {
                    line(target, p, grid[col + 1][row + 1], .06 + p.depth * .14);
                }
            }
        }
        corner.forEach((anchor, i) => {
            const p = grid[anchor.column][anchor.row];
            const q = grid[anchor.column + 1][anchor.row - 1];
            line(target, anchor, p, .26, i === 1);
            line(target, anchor, q, .14);
            halo(target, anchor, 16 * scale, .32, i === 1);
            point(target, anchor, 2.3 * scale, .94, i === 1);
        });
        grid.forEach((column, index) => column.forEach((p, row) => {
            const bright = noise(111 + index * rows + row) > .93;
            point(target, p, (bright ? 2.1 : 1.15) * scale, bright ? .9 : .3 + p.depth * .32);
        }));
    }

    function render(seconds) {
        if (!width || !height || !grid.length) return;
        context.clearRect(0, 0, width, height);
        context.drawImage(backdrop, 0, 0, width, height);
        positionMesh(seconds);
        drawMesh(context);
        const routes = [
            { row: 2, time: .13, speed: .118 },
            { row: 5, time: .46, speed: .144 },
            { row: 7, time: .76, speed: .096 },
        ];
        routes.forEach(({ row, time, speed }, index) => {
            const progress = ((time + seconds * speed) % 1) * (columns - 1);
            const head = Math.floor(progress);
            const start = grid[head][row];
            const end = grid[head + 1][row];
            const part = progress - head;
            const position = { x: start.x + part * (end.x - start.x), y: start.y + part * (end.y - start.y) };
            const warm = index === 1;
            context.lineWidth = 1.2;
            line(context, start, position, .87, warm);
            if (head > 0) line(context, grid[head - 1][row], start, .43, warm);
            halo(context, position, 27 * scale, .6, warm);
            point(context, position, 2.7 * scale, 1, warm);
        });
    }

    function tick(now) {
        if (started === null) started = now;
        if (now - lastDraw >= 30) {
            render((now - started) / 1000);
            lastDraw = now;
        }
        frame = requestAnimationFrame(tick);
    }

    function syncAnimation() {
        cancelAnimationFrame(frame);
        frame = 0;
        const inFront = networkDialog.open === (canvas === dialogNetwork);
        if (visible && inFront && !document.hidden && isNetworkMotionEnabled()) {
            frame = requestAnimationFrame(tick);
        } else if (visible && inFront) {
            render(0);
        }
    }

    const banner = canvas.closest(".ai-release-banner, .ai-workspace-zoom, .dialog-artwork");
    banner?.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse" || !isNetworkMotionEnabled()) return;
        const bounds = canvas.getBoundingClientRect();
        pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    }, { passive: true });
    banner?.addEventListener("pointerleave", () => { pointer = null; });

    new ResizeObserver(() => {
        const bounds = canvas.getBoundingClientRect();
        const ratio = Math.min(devicePixelRatio || 1, 2);
        width = bounds.width;
        height = bounds.height;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        backdrop.width = canvas.width;
        backdrop.height = canvas.height;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        backdropContext.setTransform(ratio, 0, 0, ratio, 0, 0);
        if (width && height) rebuildBackdrop();
        render(0);
    }).observe(canvas);

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncAnimation();
    }).observe(canvas);
    return syncAnimation;
}
