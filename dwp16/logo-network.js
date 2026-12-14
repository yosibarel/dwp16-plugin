// A small animated DWP mark. Coordinates are in a 72 by 60 design space.
export function createLogoNetwork(ctx) {
    const tau = 2 * Math.PI;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const dots = Array.from({ length: 16 }, (_, index) => ({ offset: index / 16 }));
    const stops = 48;
    const wave = new Float32Array(stops + 1);
    let width, height;

    function resize(w, h) {
        width = w;
        height = h;
    }

    function dot(x, y, radius, color, alpha) {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, tau);
        ctx.fill();
    }

    function orbit(front) {
        for (const d of dots) {
            if ((d.depth > 0) !== front) continue;
            const light = (1 + d.depth) / 2;
            const radius = 1.55 + .85 * light;
            dot(d.x, d.y, radius * 1.65, '#60daff', d.fade * (.055 + .09 * light));
            dot(d.x, d.y, radius, '#adf0fc', d.fade * (.54 + .46 * light));
            dot(d.x - .33, d.y - .42, radius * .46, '#edffff', d.fade * .7 * light);
        }
    }

    function drawArrow(t) {
        // Match the solid wave and triangular tip of ic_logo.png at two-fifths scale.
        const phase = tau * t / 3.8;
        const start = 5, base = 51, tip = 68;
        const halfWidth = 2;
        const step = (base - start) / stops;
        for (let i = 0; i <= stops; i++) {
            wave[i] = 30 - 1.9 * Math.cos(2 * tau * i / stops - phase);
        }
        const headY = wave[stops];
        // The back row of beads fades at the edges. Keep the arrow independent.
        ctx.globalAlpha = 1;
        const drift = tau * t / 7;
        ctx.save();
        ctx.translate(36 + 5 * Math.sin(drift), 30 + .5 * (headY - 30));
        ctx.scale(1, .48);
        const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
        haze.addColorStop(0, 'rgba(74, 189, 212, .13)');
        haze.addColorStop(1, 'rgba(74, 189, 212, 0)');
        ctx.fillStyle = haze;
        ctx.fillRect(-30, -30, 60, 60);
        ctx.restore();

        ctx.beginPath();
        ctx.moveTo(start, wave[0] - halfWidth);
        for (let i = 1; i <= stops; i++) ctx.lineTo(start + i * step, wave[i] - halfWidth);
        ctx.lineTo(base, headY - 8);
        ctx.lineTo(tip, headY);
        ctx.lineTo(base, headY + 8);
        for (let i = stops; i >= 0; i--) ctx.lineTo(start + i * step, wave[i] + halfWidth);
        ctx.closePath();
        // Begin and end the soft reflection beyond the outline for a seamless loop.
        const span = 24;
        const light = start - span + ((t / 5.6 + .36) % 1) * (tip - start + 2 * span);
        const slate = ctx.createLinearGradient(light - span, 0, light + span, 0);
        slate.addColorStop(0, '#5d6070');
        slate.addColorStop(.5, '#7c9ca9');
        slate.addColorStop(1, '#5d6070');
        ctx.fillStyle = slate;
        ctx.fill();
        ctx.lineWidth = .45;
        ctx.strokeStyle = 'rgba(188, 191, 210, .34)';
        ctx.stroke();
    }

    function render(seconds) {
        if (!width || !height) return;
        const t = reduced.matches ? seconds * .65 : seconds;
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.scale(width / 72, height / 60);
        // Separate the forward motion of each bead from the wave's phase velocity.
        for (const d of dots) {
            const u = (d.offset + t / 6.4 + .03125) % 1;
            const angle = tau * (u - t / 10.5);
            d.x = 2.6 + 64.8 * u;
            d.y = 30 + 24 * Math.sin(angle);
            d.depth = Math.cos(angle);
            const edge = Math.min(1, Math.min(u, 1 - u) * 18);
            d.fade = edge * edge * (3 - 2 * edge);
        }
        orbit(false);
        drawArrow(t);
        orbit(true);
        ctx.restore();
    }
    return { resize, render };
}
