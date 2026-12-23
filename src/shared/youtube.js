let apiPromise = null;

export function extractYouTubeId(url) {
    if (typeof url !== "string" || !url.trim()) return null;

    let parsed;
    try {
        parsed = new URL(url.trim());
    } catch {
        return null;
    }

    const host = parsed.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
        return parsed.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
        const v = parsed.searchParams.get("v");
        if (v) return v;

        const parts = parsed.pathname.split("/").filter(Boolean);
        if (["embed", "shorts", "live"].includes(parts[0])) {
            return parts[1] || null;
        }
    }

    return null;
}

export function youtubeThumbnailUrl(url) {
    const id = extractYouTubeId(url);
    if (!id) return "";
    return `https://img.youtube.com/vi/${encodeURIComponent(id)}/sddefault.jpg`;
}

export function loadYouTubeIframeApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;

    apiPromise = new Promise((resolve, reject) => {
        const previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (typeof previous === "function") previous();
            resolve(window.YT);
        };

        const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
        if (existing) return;

        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.onerror = () => {
            apiPromise = null;
            reject(new Error("Failed to load the YouTube player"));
        };
        document.head.appendChild(script);
    });

    return apiPromise;
}
