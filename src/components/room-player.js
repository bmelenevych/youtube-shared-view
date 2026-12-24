import {
    loadYouTubeIframeApi,
    extractYouTubeId,
} from "../shared/youtube.js";

const YT_PLAYING = 1;
const YT_PAUSED = 2;

export function roomVideoStage() {
    return `
                    <section class="room__stage">
                        <form class="room__host-form" id="video-form" novalidate hidden>
                            <input type="url" name="url" placeholder="Paste a YouTube video URL" autocomplete="off" />
                        </form>
                        <p class="room__error" id="video-error" hidden></p>
                        <div class="room__player" id="room-player">
                            <p class="room__player-empty">No video selected yet.</p>
                        </div>
                    </section>
    `;
}

export function initRoomPlayer({ getConnection, isViewOnly, isHost }) {
    const videoForm = document.querySelector("#video-form");
    const videoInput = videoForm.querySelector('[name="url"]');
    const videoError = document.querySelector("#video-error");
    const playerEl = document.querySelector("#room-player");

    let player = null;
    let videoId = null;
    let videoUrl = null;
    let suppressBroadcastUntil = 0;
    let lastPlayerTime = null;
    let lastPollAt = 0;
    let pendingSync = null;
    let videoInputTimer = null;

    function resetPollBaseline() {
        lastPlayerTime = null;
        lastPollAt = 0;
    }

    function suppressBroadcastFor(ms) {
        suppressBroadcastUntil = Math.max(suppressBroadcastUntil, Date.now() + ms);
        resetPollBaseline();
    }

    function isBroadcastSuppressed() {
        return Date.now() < suppressBroadcastUntil;
    }

    function handlePlayerStateChange(event) {
        if (!player) return;
        if (event.data !== YT_PLAYING && event.data !== YT_PAUSED) return;
        if (isViewOnly()) return;
        if (isBroadcastSuppressed()) return;

        const time = player.getCurrentTime();
        if (typeof time !== "number" || !Number.isFinite(time)) return;

        getConnection()?.playerState(event.data === YT_PLAYING ? "playing" : "paused", time);
        resetPollBaseline();
    }

    function applyPendingSync() {
        const sync = pendingSync;
        pendingSync = null;
        if (!sync || !player || typeof player.seekTo !== "function") return;

        suppressBroadcastFor(1500);
        if (typeof sync.time === "number" && Number.isFinite(sync.time) && sync.time > 0) {
            player.seekTo(sync.time, true);
        }
        if (sync.playing) {
            player.playVideo();
        } else {
            player.pauseVideo();
        }
        resetPollBaseline();
    }

    function ensurePlayer(YT, id) {
        if (player) {
            suppressBroadcastFor(800);
            player.loadVideoById(id);
            resetPollBaseline();
            return;
        }

        playerEl.innerHTML = `<div id="yt-player"></div>`;
        suppressBroadcastFor(1500);
        player = new YT.Player("yt-player", {
            videoId: id,
            playerVars: { rel: 0 },
            events: {
                onReady: () => {
                    resetPollBaseline();
                    applyPendingSync();
                },
                onStateChange: handlePlayerStateChange,
            },
        });
    }

    async function applyVideo(url, sync = null) {
        const id = extractYouTubeId(url);
        if (!id) return false;
        if (videoId === id) {
            if (isHost()) videoInput.value = url;
            return true;
        }

        videoId = id;
        videoUrl = url;
        pendingSync = sync;
        if (isHost()) videoInput.value = url;

        try {
            const YT = await loadYouTubeIframeApi();
            if (videoId !== id) return true;
            ensurePlayer(YT, id);
        } catch (err) {
            videoError.textContent = err.message;
            videoError.hidden = false;
        }

        return true;
    }

    function applyRemoteState(data) {
        if (!player || typeof player.getPlayerState !== "function") return;

        suppressBroadcastFor(1000);

        if (
            typeof data.time === "number" &&
            Number.isFinite(data.time) &&
            typeof player.getCurrentTime === "function"
        ) {
            const current = player.getCurrentTime();
            if (Math.abs(current - data.time) > 1) {
                player.seekTo(Math.max(0, data.time), true);
            }
        }

        const currentState = player.getPlayerState();
        if (data.state === "playing" && currentState !== YT_PLAYING) {
            player.playVideo();
        } else if (data.state === "paused" && currentState !== YT_PAUSED) {
            player.pauseVideo();
        }

        resetPollBaseline();
    }

    function applyRemoteSeek(data) {
        if (!player || typeof player.seekTo !== "function") return;
        if (typeof data.time !== "number" || !Number.isFinite(data.time)) return;

        suppressBroadcastFor(1000);
        player.seekTo(Math.max(0, data.time), true);
        resetPollBaseline();
    }

    function poll() {
        if (!player || typeof player.getPlayerState !== "function") return;

        let playerState;
        let current;
        try {
            playerState = player.getPlayerState();
            if (playerState !== YT_PLAYING && playerState !== YT_PAUSED) {
                resetPollBaseline();
                return;
            }
            current = player.getCurrentTime();
        } catch {
            return;
        }

        if (typeof current !== "number" || !Number.isFinite(current)) return;

        const now = performance.now();

        if (isBroadcastSuppressed()) {
            lastPlayerTime = current;
            lastPollAt = now;
            return;
        }

        if (lastPlayerTime !== null) {
            const elapsed = (now - lastPollAt) / 1000;
            const expected = playerState === YT_PLAYING ? lastPlayerTime + elapsed : lastPlayerTime;
            const diff = Math.abs(current - expected);
            const threshold = playerState === YT_PLAYING ? 1.5 : 0.75;

            if (diff > threshold) {
                if (isViewOnly()) {
                    lastPlayerTime = current;
                    lastPollAt = now;
                    return;
                }
                suppressBroadcastFor(600);
                getConnection()?.seek(current);
                lastPlayerTime = current;
                lastPollAt = now;
                return;
            }
        }

        lastPlayerTime = current;
        lastPollAt = now;
    }

    function commitVideoInput({ showInvalid = false } = {}) {
        const url = videoInput.value.trim();
        if (!url) {
            videoError.hidden = true;
            return;
        }

        if (!extractYouTubeId(url)) {
            if (showInvalid) {
                videoError.textContent = "Enter a valid YouTube URL.";
                videoError.hidden = false;
            }
            return;
        }

        videoError.hidden = true;
        if (url === videoUrl) return;

        if (!getConnection()?.setVideo(url)) {
            videoError.textContent = "Not connected to the room.";
            videoError.hidden = false;
            return;
        }
        applyVideo(url);
    }

    function onVideoSubmit(e) {
        e.preventDefault();
        if (videoInputTimer !== null) {
            clearTimeout(videoInputTimer);
            videoInputTimer = null;
        }
        commitVideoInput({ showInvalid: true });
    }

    function onVideoInput() {
        if (videoInputTimer !== null) clearTimeout(videoInputTimer);
        videoInputTimer = setTimeout(() => {
            videoInputTimer = null;
            commitVideoInput();
        }, 400);
    }

    function onVideoChange() {
        if (videoInputTimer !== null) {
            clearTimeout(videoInputTimer);
            videoInputTimer = null;
        }
        commitVideoInput({ showInvalid: true });
    }

    videoForm.addEventListener("submit", onVideoSubmit);
    videoInput.addEventListener("input", onVideoInput);
    videoInput.addEventListener("change", onVideoChange);

    const pollTimer = setInterval(poll, 500);

    function setHostMode(isHostUser) {
        videoForm.hidden = !isHostUser;
    }

    function getSnapshot() {
        const time =
            player && typeof player.getCurrentTime === "function" ? player.getCurrentTime() : 0;
        const playing = Boolean(
            player &&
                typeof player.getPlayerState === "function" &&
                player.getPlayerState() === YT_PLAYING
        );
        return {
            time: typeof time === "number" && Number.isFinite(time) ? time : 0,
            playing,
        };
    }

    function destroy() {
        clearInterval(pollTimer);
        if (videoInputTimer !== null) {
            clearTimeout(videoInputTimer);
            videoInputTimer = null;
        }
        videoForm.removeEventListener("submit", onVideoSubmit);
        videoInput.removeEventListener("input", onVideoInput);
        videoInput.removeEventListener("change", onVideoChange);
        try {
            player?.destroy?.();
        } catch {
        }
        player = null;
    }

    return {
        applyVideo,
        applyRemoteState,
        applyRemoteSeek,
        getVideoUrl: () => videoUrl,
        setHostMode,
        getSnapshot,
        destroy,
    };
}
