"use strict";

// Independent DWP-16 homepage interactions; no checkout or other product code.
document.querySelectorAll(".guide-image > img").forEach(image => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "image-zoom";
    button.dataset.zoom = "";
    button.setAttribute("aria-label", `Enlarge ${image.alt || "guide illustration"}`);
    image.before(button);
    button.append(image);
    image.loading = "lazy";
});
const dwpImageDialog = document.querySelector(".image-dialog");
if (dwpImageDialog && typeof dwpImageDialog.showModal === "function") {
    const image = dwpImageDialog.querySelector(".dialog-image");
    const caption = dwpImageDialog.querySelector(".dialog-caption");
    document.querySelectorAll("[data-zoom]").forEach(button => {
        button.addEventListener("click", () => {
            const source = button.querySelector("img");
            image.src = source.currentSrc || source.src;
            image.alt = source.alt;
            caption.textContent = source.alt;
            dwpImageDialog.showModal();
            document.body.classList.add("dialog-open");
        });
    });
    dwpImageDialog.querySelector(".dialog-close").addEventListener("click", () => dwpImageDialog.close());
    dwpImageDialog.addEventListener("click", event => {
        const bounds = dwpImageDialog.getBoundingClientRect();
        if (event.target === dwpImageDialog && (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom)) dwpImageDialog.close();
    });
    dwpImageDialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
} else {
    document.querySelectorAll("[data-zoom]").forEach(button => {
        button.addEventListener("click", () => window.open(button.querySelector("img").src, "_blank", "noopener"));
    });
}
document.querySelectorAll(".products-menu").forEach(menu => {
    document.addEventListener("click", event => {
        if (!menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            menu.open = false;
            menu.querySelector("summary").focus();
        }
    });
});
// Load the player only after a deliberate click. Keep playback independent of analytics.
function trackDwpVideo(link, action, percent) {
    if (typeof window.gtag !== "function") return;
    const params = { product: "DWP-16", video_id: link.dataset.videoId,
        video_title: link.dataset.videoTitle, placement: link.dataset.placement };
    if (percent !== undefined) params.video_percent = percent;
    try { window.gtag("event", "dwp16_video_" + action, params); } catch {}
}

let dwpYoutubeReady;
function monitorDwpVideo(link, iframe) {
    if (!window.gtag) return;
    if (!dwpYoutubeReady) {
        dwpYoutubeReady = new Promise(resolve => {
            if (window.YT?.Player) return resolve(window.YT);
            const previous = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = () => {
                resolve(window.YT);
                if (typeof previous === "function") previous();
            };
            const script = document.createElement("script");
            script.src = "https://www.youtube.com/iframe_api";
            document.head.appendChild(script);
        });
    }
    dwpYoutubeReady.then(YT => {
        let timer, started = false, completed = false;
        const seen = new Set();
        const stop = () => clearInterval(timer);
        function state({target}) {
            stop();
            const current = target.getPlayerState();
            if (current === YT.PlayerState.PLAYING) {
                if (!started) trackDwpVideo(link, "start", 0);
                started = true;
                timer = setInterval(() => {
                    const duration = target.getDuration();
                    if (!(duration > 0)) return;
                    const percent = 100 * target.getCurrentTime() / duration;
                    for (const point of [25, 50, 75]) {
                        if (percent >= point && !seen.has(point)) {
                            seen.add(point);
                            trackDwpVideo(link, "progress", point);
                        }
                    }
                }, 1000);
            } else if (started && !completed && current === YT.PlayerState.ENDED) {
                completed = true;
                trackDwpVideo(link, "complete", 100);
            }
        }
        new YT.Player(iframe, { events: { onReady: state, onStateChange: state,
            onError: () => { stop(); trackDwpVideo(link, "error"); } } });
        window.addEventListener("pagehide", stop, {once:true});
    }).catch(() => {});
}

document.querySelectorAll(".lesson-video [data-video-id]").forEach(link => {
    const external = link.closest(".lesson-video").querySelector(".watch-external");
    external.addEventListener("click", () => trackDwpVideo(link, "youtube"));
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.intersectionRatio >= 0.5)) {
                trackDwpVideo(link, "impression");
                observer.disconnect();
            }
        }, {threshold: 0.5});
        observer.observe(link);
    }
});
document.querySelectorAll("[data-video-id]").forEach(link => {
    link.addEventListener("click", event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const player = document.createElement("iframe");
        player.src = `https://www.youtube-nocookie.com/embed/${link.dataset.videoId}?autoplay=1&playsinline=1`;
        player.title = link.dataset.videoTitle || "DWP-16 demonstration";
        if (link.dataset.placement) {
            player.id = "player-" + link.dataset.placement;
            player.src += "&enablejsapi=1&origin=" + encodeURIComponent(location.origin);
            trackDwpVideo(link, "click");
        }
        player.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        player.allowFullscreen = true;
        player.referrerPolicy = "strict-origin-when-cross-origin";
        link.replaceWith(player);
        player.focus();
        if (link.dataset.placement) monitorDwpVideo(link, player);
    });
});
document.querySelectorAll("[data-download-platform]").forEach(link => {
    link.addEventListener("click", () => {
        if (typeof window.gtag === "function") window.gtag("event", "downloadBinary", {
            event_category: "Download", event_label: link.dataset.downloadPlatform,
            transport_type: "beacon"
        });
    });
});
const guideLinks = [...document.querySelectorAll(".manual-contents a")];
if (guideLinks.length) {
    const chapters = [...document.querySelectorAll(".guide-section")];
    let scheduled = false;
    const updateGuideChapter = () => {
        scheduled = false;
        let current = chapters[0];
        chapters.forEach(chapter => {
            if (chapter.getBoundingClientRect().top <= 160) current = chapter;
        });
        guideLinks.forEach(link => {
            if (current && link.hash === `#${current.id}`) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        });
    };
    const scheduleGuideUpdate = () => {
        if (!scheduled) {
            scheduled = true;
            requestAnimationFrame(updateGuideChapter);
        }
    };
    window.addEventListener("scroll", scheduleGuideUpdate, { passive: true });
    window.addEventListener("resize", scheduleGuideUpdate);
    updateGuideChapter();
}
// Preserve the existing Google property in production; do not track local QA.
if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && location.protocol !== "file:") {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", "G-9KQHGHMQ9Q");
    const googleTag = document.createElement("script");
    googleTag.async = true;
    googleTag.src = "https://www.googletagmanager.com/gtag/js?id=G-9KQHGHMQ9Q";
    document.head.appendChild(googleTag);
}
