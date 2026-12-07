"use strict";

const networkMotionButtons = [...document.querySelectorAll("[data-network-motion]")];
const networkDialog = document.querySelector(".image-dialog");
const dialogNetwork = networkDialog?.querySelector("[data-network]");
const dialogMotionButton = networkDialog?.querySelector("[data-network-motion]");
const networkWorkspace = document.querySelector(".ai-workspace-zoom");
let networkMotionEnabled = !matchMedia("(prefers-reduced-motion: reduce)").matches;

const networkAnimations = [...document.querySelectorAll("[data-network]")].map(drawNetwork);

function syncNetworkMotion() {
    const label = networkMotionEnabled ? "Pause network" : "Play network";
    networkMotionButtons.forEach(button => { button.textContent = label; });
    networkAnimations.forEach(sync => sync?.());
}

for (const button of networkMotionButtons) {
    button.hidden = button.closest("dialog") !== null;
    button.addEventListener("click", () => {
        networkMotionEnabled = !networkMotionEnabled;
        syncNetworkMotion();
    });
}

networkWorkspace?.addEventListener("click", () => {
    if (!networkDialog?.open || !dialogNetwork) return;
    dialogNetwork.hidden = false;
    if (dialogMotionButton) dialogMotionButton.hidden = false;
    syncNetworkMotion();
});
networkDialog?.addEventListener("close", () => {
    if (dialogNetwork) dialogNetwork.hidden = true;
    if (dialogMotionButton) dialogMotionButton.hidden = true;
    syncNetworkMotion();
});
document.addEventListener("visibilitychange", syncNetworkMotion);
syncNetworkMotion();

function drawNetwork(canvas) {
    const context = canvas.getContext("2d");
    if (!context) return;
    const network = canvas.closest(".ai-release-banner")
        ? createBannerNetwork(context)
        : createWorkspaceNetwork(context, canvas.classList.contains("product-network"));
    if (!network) return;

    let frame = 0;
    let visible = false;
    let elapsed = 0;
    let lastDraw = null;
    let pointer = null;

    function tick(now) {
        if (lastDraw === null || now - lastDraw >= 30) {
            if (lastDraw !== null) elapsed += (now - lastDraw) / 1000;
            lastDraw = now;
            network.render(elapsed, pointer);
        }
        frame = requestAnimationFrame(tick);
    }

    function syncAnimation() {
        cancelAnimationFrame(frame);
        frame = 0;
        lastDraw = null;
        const inFront = Boolean(networkDialog?.open) === (canvas === dialogNetwork);
        if (visible && inFront && !document.hidden && networkMotionEnabled) {
            frame = requestAnimationFrame(tick);
        }
    }

    const banner = canvas.closest(".ai-release-banner, .ai-workspace-zoom, .dialog-artwork, .product-visual");
    banner?.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse" || !networkMotionEnabled) return;
        const bounds = canvas.getBoundingClientRect();
        pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    }, { passive: true });
    banner?.addEventListener("pointerleave", () => { pointer = null; });

    new ResizeObserver(() => {
        const bounds = canvas.getBoundingClientRect();
        const ratio = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(bounds.width * ratio);
        canvas.height = Math.round(bounds.height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        network.resize(bounds.width, bounds.height, ratio, elapsed);
        network.render(elapsed, pointer);
    }).observe(canvas);

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncAnimation();
    }).observe(canvas);
    return syncAnimation;
}

function createBannerNetwork(context) {
    const backdrop = document.createElement("canvas");
    const backdropContext = backdrop.getContext("2d");
    if (!backdropContext) return;

    const columns = 23;
    const rows = 9;
    let width = 0;
    let height = 0;
    let grid = [];
    let baseGrid = [];
    let scale = 1;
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
        const moving = networkMotionEnabled;
        const radius = 148 * scale;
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
                    const attraction = Math.max(0, 1 - Math.hypot(dx, dy) / radius) ** 2 * .45 * edge;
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

    function render(seconds, cursor) {
        if (!width || !height || !grid.length) return;
        pointer = cursor;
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

    function resize(newWidth, newHeight, ratio) {
        width = newWidth;
        height = newHeight;
        backdrop.width = Math.round(width * ratio);
        backdrop.height = Math.round(height * ratio);
        backdropContext.setTransform(ratio, 0, 0, ratio, 0, 0);
        if (width && height) rebuildBackdrop();
    }

    return { resize, render };
}

function createWorkspaceNetwork(context, prominent) {
    const movement = prominent ? 1.4 : 1;
    const driftDistance = prominent ? 18 : 10;
    const pointerDistance = prominent ? 25 : 16;
    const meshNodes = [
        [.08, .25], [.27, .15], [.45, .33], [.65, .20], [.87, .29],
        [.71, .54], [.90, .75], [.53, .79], [.31, .64], [.11, .80],
    ];
    const meshLinks = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
        [6, 7], [7, 8], [8, 9], [9, 0], [2, 8], [5, 7],
    ];
    const cornerNodes = [[5, 4], [26, 5], [9, 24], [36, 21]];
    const cornerLinks = [[0, 1], [0, 2], [1, 3], [2, 3]];
    const meshCorners = [0, 4, 9, 6];
    const nodes = [];
    const links = [];
    const signals = [];
    let width = 0;
    let height = 0;
    let scale = 1;
    let elapsed = 0;
    let pointer = null;

    function placeNetwork() {
        nodes.length = 0;
        links.length = 0;
        signals.length = 0;
        scale = Math.min(1, width / 420, height / 280);
        for (const [x, y] of meshNodes) {
            nodes.push({ x: x * width, y: y * height, neighbors: [] });
        }
        links.push(...meshLinks);
        for (const [from, to] of links) {
            nodes[from].neighbors.push(to);
            nodes[to].neighbors.push(from);
        }
        meshCorners.forEach((target, corner) => {
            const offset = nodes.length;
            for (const [x, y] of cornerNodes) {
                const dx = x * 1.35 * scale;
                const dy = y * 1.35 * scale;
                nodes.push({ x: corner & 1 ? width - dx : dx, y: corner & 2 ? height - dy : dy });
            }
            for (const [from, to] of cornerLinks) links.push([offset + from, offset + to]);
            const from = offset + cornerNodes.length - 1;
            links.push([from, target]);
            signals.push({ from, to: target, startedAt: elapsed, duration: (.64 + corner * .11) / movement, step: 0 });
        });
    }

    function positionNodes() {
        const radius = 148 * scale;
        nodes.forEach((node, i) => {
            const inMesh = i < meshNodes.length;
            const drift = (inMesh ? driftDistance : 1.4) * scale;
            const phase = elapsed * movement;
            const x = node.x + drift * Math.sin(phase * (.92 + .19 * (i % 3)) + i * 2.13);
            const y = node.y + drift * Math.cos(phase * (1.02 + .17 * (i % 4)) + i * 1.71);
            const dx = pointer ? pointer.x - x : 0;
            const dy = pointer ? pointer.y - y : 0;
            const distance = Math.hypot(dx, dy);
            const proximity = Math.max(0, 1 - distance / radius);
            const limit = (inMesh ? pointerDistance : 2.5) * scale;
            const pull = proximity ** 2 * Math.min(.52, limit / Math.max(distance, 1));
            node.drawX = x + dx * pull;
            node.drawY = y + dy * pull;
        });
    }

    function point(x, y, radius, alpha) {
        context.beginPath();
        context.arc(x, y, radius * scale, 0, 2 * Math.PI);
        context.globalAlpha = alpha;
        context.fill();
    }

    function render(seconds, cursor) {
        if (!nodes.length) return;
        elapsed = seconds;
        pointer = cursor;
        positionNodes();
        context.clearRect(0, 0, width, height);
        context.strokeStyle = context.fillStyle = "#4de6fd";
        context.lineWidth = (prominent ? 1.15 : .8) * scale;
        context.globalAlpha = prominent ? .64 : .42;
        context.beginPath();
        for (const [from, to] of links) {
            context.moveTo(nodes[from].drawX, nodes[from].drawY);
            context.lineTo(nodes[to].drawX, nodes[to].drawY);
        }
        context.stroke();
        nodes.forEach(({drawX, drawY}, i) => {
            const beat = .5 + .5 * Math.sin(elapsed * 2.8 - i * .81);
            point(drawX, drawY, 2.7, .14 * beat);
            point(drawX, drawY, 1.2 + beat * .72, .57 + .39 * beat);
        });
        signals.forEach((signal, corner) => {
            while (elapsed >= signal.startedAt + signal.duration) {
                const next = signal.to;
                const neighbors = nodes[next].neighbors.filter(node => node !== signal.from);
                signal.startedAt += signal.duration;
                signal.duration = (.92 + corner * .16) / movement;
                signal.from = next;
                signal.to = neighbors[(signal.step++ + corner) % neighbors.length];
            }
            const from = nodes[signal.from];
            const to = nodes[signal.to];
            const progress = (elapsed - signal.startedAt) / signal.duration;
            const x = from.drawX + (to.drawX - from.drawX) * progress;
            const y = from.drawY + (to.drawY - from.drawY) * progress;
            if (prominent) {
                context.shadowColor = "#4de6fd";
                context.shadowBlur = 10 * scale;
                point(x, y, 5, .35);
                context.shadowBlur = 0;
                point(x, y, 2.7, 1);
            } else {
                point(x, y, 4, .15);
                point(x, y, 2, .95);
            }
        });
        context.globalAlpha = 1;
    }

    function resize(newWidth, newHeight, _ratio, seconds) {
        width = newWidth;
        height = newHeight;
        elapsed = seconds;
        if (width > 4 && height > 4) placeNetwork();
        else nodes.length = 0;
    }

    return { resize, render };
}
