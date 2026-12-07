"use strict";

const networkMotionButtons = [...document.querySelectorAll("[data-network-motion]")];
const networkDialog = document.querySelector(".image-dialog");
const dialogNetwork = networkDialog.querySelector("[data-network]");
const networkWorkspace = document.querySelector(".ai-workspace-zoom");
let networkMotionEnabled = true;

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
document.addEventListener("visibilitychange", syncNetworkMotion);
syncNetworkMotion();

function drawNetwork(canvas) {
    const context = canvas.getContext("2d");
    if (!context) return;

    const columns = 5;
    const rows = 4;
    const meshCount = columns * rows;
    const cornerNodes = [[9, 1], [31, 2], [56, 1], [3, 17], [19, 12], [6, 39], [34, 15]];
    const cornerLinks = [[0, 1], [1, 2], [0, 3], [0, 4], [1, 4], [3, 4], [3, 5], [4, 6], [2, 6]];
    const meshCorners = [0, columns - 1, meshCount - columns, meshCount - 1];
    const nodes = [];
    const links = [];
    const signals = [];
    let width = 0;
    let height = 0;
    let scale = 1;
    let spacing = 0;
    let frame = 0;
    let visible = false;
    let elapsed = 0;
    let lastDraw = null;
    let pointer = null;

    function placeNetwork() {
        nodes.length = 0;
        links.length = 0;
        signals.length = 0;
        scale = Math.min(1, width / 420, height / 280);
        const insetX = 102 * scale;
        const insetY = 72 * scale;
        const stepX = (width - 2 * insetX) / (columns - 1);
        const stepY = (height - 2 * insetY) / (rows - 1);
        spacing = Math.min(stepX, stepY);
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < columns; col++) {
                const index = row * columns + col;
                nodes.push({ x: insetX + col * stepX, y: insetY + row * stepY, neighbors: [] });
                if (col) links.push([index - 1, index]);
                if (row) links.push([index - columns, index]);
                if (col && row) {
                    links.push((row + col) % 3 === 0
                        ? [index - columns, index - 1]
                        : [index - columns - 1, index]);
                }
            }
        }
        for (const [from, to] of links) {
            nodes[from].neighbors.push(to);
            nodes[to].neighbors.push(from);
        }
        meshCorners.forEach((target, corner) => {
            const offset = nodes.length;
            for (const [x, y] of cornerNodes) {
                const dx = (x + 4) * 1.6 * scale;
                const dy = (y + 4) * 1.6 * scale;
                nodes.push({ x: corner & 1 ? width - dx : dx, y: corner & 2 ? height - dy : dy });
            }
            for (const [from, to] of cornerLinks) links.push([offset + from, offset + to]);
            const from = offset + 6;
            links.push([from, target]);
            signals.push({ from, to: target, startedAt: elapsed, duration: .85, step: 0 });
        });
    }

    function positionNodes() {
        const radius = 148 * scale;
        nodes.forEach((node, i) => {
            const inMesh = i < meshCount;
            const drift = inMesh ? Math.min(5 * scale, spacing * .09) : .7 * scale;
            const x = node.x + drift * Math.sin(elapsed * .56 + i * 2.13);
            const y = node.y + drift * Math.cos(elapsed * .67 + i * 1.71);
            const dx = pointer ? pointer.x - x : 0;
            const dy = pointer ? pointer.y - y : 0;
            const distance = Math.hypot(dx, dy);
            const proximity = Math.max(0, 1 - distance / radius);
            const limit = inMesh ? Math.min(12 * scale, spacing * .18) : 2 * scale;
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

    function render() {
        if (!nodes.length) return;
        positionNodes();
        context.clearRect(0, 0, width, height);
        context.strokeStyle = context.fillStyle = "#4de6fd";
        context.lineWidth = .85 * scale;
        context.globalAlpha = .24;
        context.beginPath();
        context.roundRect(2, 2, width - 4, height - 4, 7 * scale);
        context.stroke();
        context.globalAlpha = .46;
        context.beginPath();
        for (const [from, to] of links) {
            context.moveTo(nodes[from].drawX, nodes[from].drawY);
            context.lineTo(nodes[to].drawX, nodes[to].drawY);
        }
        context.stroke();
        nodes.forEach(({drawX, drawY}, i) => {
            const beat = .5 + .5 * Math.sin(elapsed * 2.8 - i * .81);
            point(drawX, drawY, 2.7, .14 * beat);
            point(drawX, drawY, 1.15 + beat * .75, .5 + .42 * beat);
        });
        signals.forEach((signal, corner) => {
            while (elapsed >= signal.startedAt + signal.duration) {
                const next = signal.to;
                const neighbors = nodes[next].neighbors.filter(node => node !== signal.from);
                signal.startedAt += signal.duration;
                signal.duration = 1.35 + corner * .17;
                signal.from = next;
                signal.to = neighbors[(signal.step++ + corner) % neighbors.length];
            }
            const from = nodes[signal.from];
            const to = nodes[signal.to];
            const progress = (elapsed - signal.startedAt) / signal.duration;
            const x = from.drawX + (to.drawX - from.drawX) * progress;
            const y = from.drawY + (to.drawY - from.drawY) * progress;
            point(x, y, 4, .15);
            point(x, y, 2, .95);
        });
        context.globalAlpha = 1;
    }

    function tick(now) {
        if (lastDraw === null || now - lastDraw >= 30) {
            if (lastDraw !== null) elapsed += (now - lastDraw) / 1000;
            lastDraw = now;
            render();
        }
        frame = requestAnimationFrame(tick);
    }

    function syncAnimation() {
        cancelAnimationFrame(frame);
        frame = 0;
        lastDraw = null;
        const inFront = networkDialog.open === (canvas === dialogNetwork);
        if (visible && inFront && !document.hidden && networkMotionEnabled) {
            frame = requestAnimationFrame(tick);
        }
    }

    const banner = canvas.closest(".ai-release-banner, .ai-workspace-zoom, .dialog-artwork");
    banner?.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse" || !networkMotionEnabled) return;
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
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        if (width > 4 && height > 4) {
            placeNetwork();
            render();
        } else {
            nodes.length = 0;
        }
    }).observe(canvas);

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncAnimation();
    }).observe(canvas);
    return syncAnimation;
}
