"use strict";

const networkDialog = document.querySelector(".image-dialog");
const dialogNetwork = networkDialog?.querySelector("[data-network]");
const networkWorkspace = document.querySelector(".ai-workspace-zoom");

const networkAnimations = [];
document.querySelectorAll("[data-network]").forEach(canvas => {
    if (canvas.dataset.network === "logo") {
        import("./logo-network.js?v=6").then(({ createLogoNetwork }) => {
            const sync = drawNetwork(canvas, createLogoNetwork);
            if (!sync) return;
            networkAnimations.push(sync);
            canvas.hidden = false;
            canvas.previousElementSibling.hidden = true;
        }).catch(() => { /* Keep the original icon if the animation is unavailable. */ });
    } else {
        networkAnimations.push(drawNetwork(canvas, canvas.closest(".ai-release-banner")
            ? createBannerNetwork : createWorkspaceNetwork));
    }
});

function syncNetworkMotion() {
    networkAnimations.forEach(sync => sync?.());
}

networkWorkspace?.addEventListener("click", () => {
    if (!networkDialog?.open || !dialogNetwork) return;
    dialogNetwork.hidden = false;
    syncNetworkMotion();
});
networkDialog?.addEventListener("close", () => {
    if (dialogNetwork) dialogNetwork.hidden = true;
    syncNetworkMotion();
});
if (networkDialog) new MutationObserver(syncNetworkMotion).observe(networkDialog, { attributeFilter: ["open"] });
document.addEventListener("visibilitychange", syncNetworkMotion);
syncNetworkMotion();

function drawNetwork(canvas, factory) {
    const context = canvas.getContext("2d");
    if (!context) return;
    const network = factory(context);
    if (!network) return;

    let frame = 0;
    let visible = false;
    let elapsed = 0;
    let lastDraw = null;
    let pointer = null;

    function tick(now) {
        if (lastDraw === null || now - lastDraw >= 30) {
            if (lastDraw !== null) elapsed += Math.min(.1, (now - lastDraw) / 1000);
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
        if (visible && inFront && !document.hidden) {
            frame = requestAnimationFrame(tick);
        }
    }

    const banner = canvas.closest(".ai-release-banner, .ai-workspace-zoom, .dialog-artwork, .product-visual");
    banner?.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse") return;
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
        if (!visible) pointer = null;
        syncAnimation();
    }).observe(canvas);
    return syncAnimation;
}

// Shared light falloff for the instrument overlay and the banner.
function glow(context, x, y, radius, strength, warm = false) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    const color = warm ? "255,209,105" : "60,234,253";
    gradient.addColorStop(0, "rgba(" + color + "," + strength + ")");
    gradient.addColorStop(.32, "rgba(" + color + "," + strength * .36 + ")");
    gradient.addColorStop(1, "rgba(" + color + ",0)");
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

function createBannerNetwork(context) {
    const backdrop = document.createElement("canvas");
    const backdropContext = backdrop.getContext("2d");
    if (!backdropContext) return;

    const columns = 31;
    const rows = 11;
    const routes = [
        { row: 2, time: .16, speed: .123 },
        { row: 5, time: .53, speed: .096, warm: true },
        { row: 8, time: .83, speed: .139 },
    ];
    let width = 0;
    let height = 0;
    let grid = [];
    let scale = 1;

    function noise(index) {
        const value = Math.sin(index * 78.233 + 4.281) * 43758.5453;
        return value - Math.floor(value);
    }

    function vertex(column, row) {
        const index = column * rows + row;
        const u = (column + (noise(index) - .5) * .36) / (columns - 1);
        const v = (row + (noise(index + 89) - .5) * .40) / (rows - 1) * 2 - 1;
        const edge = Math.sin(Math.PI * Math.max(0, Math.min(1, u)));
        return {
            u, v, edge, x: 0, y: 0, pullX: 0, pullY: 0, heat: 0,
            bright: noise(index + 111) > .94,
            diagonal: noise(index) > .47,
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

    function rebuildBackdrop() {
        grid = Array.from({ length: columns }, (_, col) =>
            Array.from({ length: rows }, (_, row) => vertex(col, row)));
        connectRelays();
        scale = Math.max(.64, Math.min(1.15, width / 740));
        backdropContext.clearRect(0, 0, width, height);
        glow(backdropContext, width * .66, height * .38, height * .54, .16);
        glow(backdropContext, width * .38, height * .61, height * .47, .12);
    }

    function positionMesh(seconds, pointer) {
        const radius = 162 * scale;
        for (const column of grid) {
            for (const p of column) {
                const { u, v, edge } = p;
                const phase = u * 8.2 - seconds * 1.19;
                const twist = (u * 1.42 - .12) * Math.PI + .29 * Math.sin(phase * .63);
                const center = .49 + .125 * Math.sin(u * 8.3 + .45) + edge * .046 * Math.sin(phase);
                const span = .029 + .254 * edge;
                const x = width * (.03 + u * .925 + v * edge * .062 * Math.sin(twist));
                const y = height * (center + v * span * Math.cos(twist)
                    + .085 * v * v * edge * Math.sin(twist) + .022 * edge * Math.sin(phase + v * 4));
                const dx = pointer ? pointer.x - x : 0;
                const dy = pointer ? pointer.y - y : 0;
                const near = pointer ? Math.max(0, 1 - Math.hypot(dx, dy) / radius) : 0;
                const pull = near * near * .79 * edge;
                p.pullX += (dx * pull - p.pullX) * .22;
                p.pullY += (dy * pull - p.pullY) * .22;
                p.heat += (near - p.heat) * .18;
                p.x = x + p.pullX;
                p.y = y + p.pullY;
                p.depth = .5 + .5 * v * Math.sin(twist);
                p.light = (.5 + .5 * Math.cos(phase * 1.4 + v * 1.8)) ** 5;
            }
        }
    }

    function drawMesh() {
        context.lineWidth = .85;
        for (let col = 0; col < columns; col++) {
            for (let row = 0; row < rows; row++) {
                const p = grid[col][row];
                const next = grid[col + 1];
                const across = grid[col][row + 1];
                if (across) line(context, p, across, .06 + p.depth * .18 + .25 * p.heat);
                if (next) line(context, p, next[row], .13 + p.depth * .27 + .18 * p.light + .33 * p.heat);
                if (next && across && p.diagonal) line(context, p, next[row + 1], .06 + p.depth * .15);
            }
        }
        for (const column of grid) {
            for (const p of column) {
                const light = p.light * .63 + p.heat;
                if (p.bright || p.heat > .57) glow(context, p.x, p.y, 11 * scale, .18 + .19 * light);
                point(context, p, scale * ((p.bright ? 1.9 : .92) + .43 * light),
                    p.bright ? .95 : Math.min(1, .24 + p.depth * .41 + light * .43));
            }
        }
    }

    // Use the actual mesh vertices, including their current pointer displacement.
    // Each signal follows existing edges so it stays on the folds of the wave.
    const junctions = [
        [5, 5], [8, 2], [9, 8], [12, 5], [14, 9], [15, 1],
        [18, 6], [20, 2], [22, 8], [24, 4], [26, 1], [27, 7], [29, 5],
    ];
    const branches = [
        [0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [3, 6],
        [4, 6], [5, 7], [6, 7], [6, 8], [7, 9], [8, 9], [8, 11],
        [9, 10], [9, 11], [10, 12], [11, 12],
    ];
    let relays = [];
    let paths = [];

    function connectRelays() {
        relays = junctions.map(([col, row]) => grid[col][row]);
        paths = branches.map(([a, b]) => {
            const [start, first] = junctions[a];
            const [end, last] = junctions[b];
            const points = [relays[a]];
            let row = first;
            for (let col = start + 1; col <= end; col++) {
                const target = Math.round(first + (last - first) * (col - start) / (end - start));
                if (target > row && grid[col - 1][row].diagonal) row++;
                points.push(grid[col][row]);
                while (row !== target) {
                    row += Math.sign(target - row);
                    points.push(grid[col][row]);
                }
            }
            return { points, duration: (end - start) / (columns + 1) };
        });
    }

    function drawRelays(seconds) {
        const clock = seconds / 5.4;
        relays.forEach((node, i) => {
            node.phase = (clock + 1 - junctions[i][0] / (columns + 1)) % 1;
            node.pulse = Math.exp(-node.phase * 18);
        });
        context.lineWidth = 1.15;
        for (const { points, duration } of paths) {
            const travel = points[0].phase / duration;
            const progress = travel * (points.length - 1);
            for (let i = 0; i < points.length - 1; i++) {
                const from = points[i], to = points[i + 1];
                const near = Math.max(from.heat, to.heat);
                line(context, from, to, .23 + .4 * near);
                const t = progress - i;
                if (t < 0 || t >= 1) continue;
                const spot = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
                line(context, from, spot, .75);
                glow(context, spot.x, spot.y, 11 * scale, .46);
                point(context, spot, 1.65 * scale, .99);
            }
        }
        for (const node of relays) {
            const energy = Math.min(1, node.pulse + node.heat);
            const warm = node === relays[9];
            const radius = (2.45 + 1.25 * energy) * scale;
            glow(context, node.x, node.y, (20 + 15 * energy) * scale, .48 + .39 * energy, warm);
            context.beginPath();
            context.arc(node.x, node.y, radius * 2.2 + 3 * energy, 0, 2 * Math.PI);
            context.strokeStyle = warm ? "#ffda826e" : "#94faff63";
            context.stroke();
            point(context, node, radius, .99, warm);
        }
    }

    function render(seconds, cursor) {
        if (!width || !height || !grid.length) return;
        context.clearRect(0, 0, width, height);
        context.drawImage(backdrop, 0, 0, width, height);
        positionMesh(seconds, cursor);
        drawMesh();
        drawRelays(seconds);
        for (const { row, time, speed, warm } of routes) {
            const progress = ((time + seconds * speed) % 1) * (columns - 1);
            const head = Math.floor(progress);
            const start = grid[head][row];
            const end = grid[head + 1][row];
            const part = progress - head;
            const position = { x: start.x + part * (end.x - start.x), y: start.y + part * (end.y - start.y) };
            context.globalAlpha = Math.min(1, progress, columns - 1 - progress);
            context.lineWidth = 1.45;
            line(context, start, position, .96, warm);
            for (let i = 1; i <= Math.min(5, head); i++) {
                const tail = grid[head - i][row];
                const energy = Math.exp(-.63 * (i - 1 + part));
                line(context, tail, grid[head - i + 1][row], .83 * energy, warm);
                point(context, tail, 1.75 * scale, energy, warm);
            }
            glow(context, position.x, position.y, 34 * scale, .62, warm);
            glow(context, position.x, position.y, 9 * scale, .97, warm);
            point(context, position, 2.65 * scale, 1, warm);
            context.globalAlpha = 1;
        }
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

function createWorkspaceNetwork(context) {
    const meshNodes = [
        [.08, .25], [.27, .15], [.45, .33], [.65, .20], [.87, .29],
        [.73, .55], [.91, .77], [.55, .80], [.31, .61], [.09, .78],
        [.16, .45], [.83, .46], [.51, .57],
    ];
    const meshLinks = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
        [6, 7], [7, 8], [8, 9], [9, 0], [2, 8], [5, 7],
        [0, 10], [10, 8], [9, 10], [4, 11], [11, 6], [11, 5], [2, 12], [12, 5], [12, 7],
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
            nodes.push({ x: x * width, y: y * height, neighbors: [], heat: 0, pulse: 0, pullX: 0, pullY: 0 });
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
                nodes.push({ x: corner & 1 ? width - dx : dx, y: corner & 2 ? height - dy : dy, heat: 0, pulse: 0, pullX: 0, pullY: 0 });
            }
            for (const [from, to] of cornerLinks) links.push([offset + from, offset + to]);
            const from = offset + cornerNodes.length - 1;
            links.push([from, target]);
            signals.push({ from, to: target, startedAt: elapsed, duration: .64 + corner * .11, step: 0 });
        });
    }

    function positionNodes() {
        const radius = Math.min(width * .29, 178 * scale);
        nodes.forEach((node, i) => {
            const inMesh = i < meshNodes.length;
            const drift = inMesh ? Math.min(17, width * .02) : 1.4 * scale;
            const x = node.x + drift * Math.sin(elapsed * (.92 + .19 * (i % 3)) + i * 2.13);
            const y = node.y + drift * Math.cos(elapsed * (1.02 + .17 * (i % 4)) + i * 1.71);
            const dx = pointer ? pointer.x - x : 0;
            const dy = pointer ? pointer.y - y : 0;
            const near = pointer ? Math.max(0, 1 - Math.hypot(dx, dy) / radius) : 0;
            const pull = near ** 2 * (inMesh ? .98 : .1);
            node.pullX += (dx * pull - node.pullX) * .26;
            node.pullY += (dy * pull - node.pullY) * .26;
            node.heat += (near - node.heat) * .21;
            node.pulse *= .89;
            node.drawX = x + node.pullX;
            node.drawY = y + node.pullY;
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
        context.strokeStyle = "#57eaff";
        context.lineWidth = .86 * scale;
        for (const [from, to] of links) {
            const a = nodes[from], b = nodes[to];
            context.globalAlpha = .49 + .44 * Math.max(a.heat, b.heat);
            context.beginPath();
            context.moveTo(a.drawX, a.drawY);
            context.lineTo(b.drawX, b.drawY);
            context.stroke();
        }
        nodes.forEach(({drawX, drawY, pulse, heat}, i) => {
            const beat = .5 + .5 * Math.sin(elapsed * 2.8 - i * .81);
            const light = Math.min(1, pulse + heat);
            context.globalAlpha = 1;
            glow(context, drawX, drawY, (10 + 12 * light) * scale, .19 + .55 * light);
            context.fillStyle = "#90f7ff";
            point(drawX, drawY, 1.75 + beat * .78 + light, .65 + .27 * beat);
            if (pulse > .09) {
                context.globalAlpha = pulse * .57;
                context.beginPath();
                context.arc(drawX, drawY, (4 + 12 * (1 - pulse)) * scale, 0, 2 * Math.PI);
                context.stroke();
            }
        });
        signals.forEach((signal, corner) => {
            while (elapsed >= signal.startedAt + signal.duration) {
                const next = signal.to;
                const neighbors = nodes[next].neighbors.filter(node => node !== signal.from);
                signal.startedAt += signal.duration;
                signal.duration = .92 + corner * .16;
                nodes[next].pulse = 1;
                signal.from = next;
                signal.to = neighbors[(signal.step++ + corner) % neighbors.length];
            }
            const from = nodes[signal.from];
            const to = nodes[signal.to];
            const progress = (elapsed - signal.startedAt) / signal.duration;
            const x = from.drawX + (to.drawX - from.drawX) * progress;
            const y = from.drawY + (to.drawY - from.drawY) * progress;
            const length = Math.hypot(to.drawX - from.drawX, to.drawY - from.drawY);
            const trail = Math.min(progress, 66 * scale / Math.max(1, length));
            const tx = x - (to.drawX - from.drawX) * trail;
            const ty = y - (to.drawY - from.drawY) * trail;
            const gradient = context.createLinearGradient(tx, ty, x, y);
            gradient.addColorStop(0, "#5deeff00");
            gradient.addColorStop(1, "#8afaff");
            context.globalAlpha = 1;
            context.strokeStyle = gradient;
            context.lineWidth = 1.55 * scale;
            context.beginPath();
            context.moveTo(tx, ty);
            context.lineTo(x, y);
            context.stroke();
            glow(context, x, y, 16 * scale, .69);
            context.fillStyle = "#d2ffff";
            point(x, y, 2.45, 1);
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
