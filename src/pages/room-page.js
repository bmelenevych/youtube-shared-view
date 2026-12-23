import "./room-page.css";
import { getRoom } from "../features/rooms/get-room.js";
import { RoomConnection } from "../features/rooms/room-connection.js";
import {
    loadYouTubeIframeApi,
    extractYouTubeId,
} from "../shared/youtube.js";
import {
    getRoomPassword,
    setRoomPassword,
    clearRoomPassword,
} from "../shared/room-password.js";

const USERNAME_KEY = "username";
const YT_PLAYING = 1;
const YT_PAUSED = 2;

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

export function roomPage() {
    return `
        <div class="room">
            <header class="room__header">
                <a href="/" data-link class="btn room__back">← Leave</a>
                <div class="room__heading">
                    <h1 id="room-title">Room</h1>
                    <div class="room__meta">
                        <span class="room__id" id="room-id"></span>
                        <span class="room__user">Playing as <strong id="room-username"></strong></span>
                    </div>
                </div>
            </header>

            <p class="room__fatal" id="room-fatal" hidden></p>

            <div class="room__layout">
                <div class="room__main">
                    <section class="room__members">
                        <h2>In room <span class="room__members-count" id="members-count">0</span></h2>
                        <ul class="room__member-list" id="member-list"></ul>
                    </section>

                    <section class="room__stage">
                        <form class="room__host-form" id="video-form" novalidate hidden>
                            <input type="url" name="url" placeholder="Paste a YouTube video URL" autocomplete="off" />
                        </form>
                        <p class="room__error" id="video-error" hidden></p>
                        <div class="room__player" id="room-player">
                            <p class="room__player-empty">No video selected yet.</p>
                        </div>
                    </section>
                </div>

                <section class="room__chat">
                    <h2>Comments</h2>
                    <p class="room__comments-empty" id="comments-empty">No comments yet. Be the first!</p>
                    <ul class="room__comment-list" id="comment-list"></ul>
                    <form class="room__comment-form" id="comment-form">
                        <div class="room__comment-input">
                            <input type="text" name="text" maxlength="500" placeholder="Write a comment..." autocomplete="off" required />
                            <button type="submit" class="room__send" aria-label="Send comment" title="Send">
                                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                                    <path fill="currentColor" d="M2 21l21-9L2 3v7l15 2-15 2z"></path>
                                </svg>
                            </button>
                        </div>
                    </form>
                    <p class="room__hint" id="chat-hint"></p>
                </section>
            </div>

            <dialog class="room__dialog" id="room-username-dialog">
                <form class="room__dialog-form" id="room-username-form">
                    <h2>Join the room</h2>
                    <p>Enter the name other members will see.</p>
                    <input type="text" name="username" maxlength="30" placeholder="Your username" autocomplete="nickname" required />
                    <p class="room__error" id="room-username-error" hidden></p>
                    <button type="submit" class="btn btn--primary">Join</button>
                </form>
            </dialog>

            <dialog class="room__dialog" id="room-password-dialog">
                <form class="room__dialog-form" id="room-password-form">
                    <h2>Password required</h2>
                    <p id="room-password-message">This room is locked. Enter the password to join.</p>
                    <input type="password" name="password" maxlength="64" placeholder="Room password" autocomplete="off" required />
                    <p class="room__error" id="room-password-error" hidden></p>
                    <button type="submit" class="btn btn--primary">Join room</button>
                </form>
            </dialog>
        </div>
    `;
}

export function initRoomPage() {
    const roomId = new URLSearchParams(window.location.search).get("id");

    const titleEl = document.querySelector("#room-title");
    const roomIdEl = document.querySelector("#room-id");
    const usernameDisplay = document.querySelector("#room-username");
    const fatalEl = document.querySelector("#room-fatal");

    const membersCount = document.querySelector("#members-count");
    const memberList = document.querySelector("#member-list");

    const videoForm = document.querySelector("#video-form");
    const videoInput = videoForm.querySelector('[name="url"]');
    const videoError = document.querySelector("#video-error");
    const player = document.querySelector("#room-player");

    const commentsEmpty = document.querySelector("#comments-empty");
    const commentList = document.querySelector("#comment-list");
    const commentForm = document.querySelector("#comment-form");
    const commentInput = commentForm.querySelector('[name="text"]');
    const commentButton = commentForm.querySelector('button[type="submit"]');
    const chatHint = document.querySelector("#chat-hint");

    const usernameDialog = document.querySelector("#room-username-dialog");
    const usernameForm = document.querySelector("#room-username-form");
    const usernameInput = usernameForm.querySelector('[name="username"]');
    const usernameError = document.querySelector("#room-username-error");

    const passwordDialog = document.querySelector("#room-password-dialog");
    const passwordForm = document.querySelector("#room-password-form");
    const passwordMessage = document.querySelector("#room-password-message");
    const passwordInput = passwordForm.querySelector('[name="password"]');
    const passwordError = document.querySelector("#room-password-error");

    const roomEl = document.querySelector(".room");

    const state = {
        room: null,
        user: null,
        isHost: false,
        connected: false,
        videoId: null,
        videoUrl: null,
        player: null,
    };

    let connection = null;
    let suppressBroadcastUntil = 0;
    let lastPlayerTime = null;
    let lastPollAt = 0;
    let pollTimer = null;
    let videoInputTimer = null;
    let pendingSync = null;

    let username = (localStorage.getItem(USERNAME_KEY) || "").trim();
    let roomPassword = getRoomPassword(roomId) || "";
    let roomInfo = null;
    usernameInput.value = username;
    usernameDisplay.textContent = username || "—";

    function showFatal(message) {
        fatalEl.textContent = message;
        fatalEl.hidden = false;
    }

    function renderRoomMeta(room) {
        titleEl.textContent = room.title;
        roomIdEl.textContent = `#${room.id}`;
        videoForm.hidden = !state.isHost;
    }

    function isCurrentUserViewOnly() {
        return Boolean(
            state.room && state.user && state.room.viewOnlyMembers.includes(state.user.id)
        );
    }

    function renderMembers() {
        const room = state.room;
        if (!room) return;

        const members = room.members ?? [];
        membersCount.textContent = members.length;
        memberList.innerHTML = members
            .map((member) => {
                const isYou = member.id === state.user?.id;
                const isHost = member.id === room.host.id;
                const viewOnly = room.viewOnlyMembers.includes(member.id);
                const canToggle = state.isHost && member.id !== room.host.id;
                const tag = canToggle ? "button" : "div";
                const toggleAttrs = canToggle
                    ? ` type="button" data-member-id="${member.id}" title="${
                          viewOnly ? "Click to unmute actions" : "Click to mute actions"
                      }"`
                    : "";
                const toggleClass = canToggle ? " room__member--toggle" : "";

                return `
                    <li>
                        <${tag} class="room__member${isYou ? " room__member--you" : ""}${toggleClass}"${toggleAttrs}>
                            <span class="room__avatar">${escapeHtml(member.name.slice(0, 1).toUpperCase())}</span>
                            <span class="room__member-name">${escapeHtml(member.name)}${isYou ? " (you)" : ""}</span>
                            ${isHost ? `<span class="room__badge room__badge--host">Host</span>` : ""}
                            ${viewOnly ? `<span class="room__badge">View only</span>` : ""}
                        </${tag}>
                    </li>
                `;
            })
            .join("");
    }

    function updateChatAvailability() {
        const viewOnly = isCurrentUserViewOnly();
        const disabled = !state.connected;

        commentInput.disabled = disabled;
        commentButton.disabled = disabled;
        player.classList.toggle("room__player--locked", viewOnly);

        if (!state.connected) {
            chatHint.textContent = "Not connected to the room.";
        } else if (viewOnly) {
            chatHint.textContent = "View-only mode: player actions are disabled, comments are still available.";
        } else {
            chatHint.textContent = "";
        }
    }

    function appendComment({ from, text, sentAt }) {
        commentsEmpty.hidden = true;

        const time = sentAt
            ? new Date(sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "";

        const item = document.createElement("li");
        item.className = "room__comment";
        item.innerHTML = `
            <div class="room__comment-head">
                <strong>${escapeHtml(from?.name ?? "Unknown")}</strong>
                <span>${escapeHtml(time)}</span>
            </div>
            <p>${escapeHtml(text)}</p>
        `;

        commentList.appendChild(item);
        commentList.scrollTop = commentList.scrollHeight;
        requestAnimationFrame(() => {
            commentList.scrollTop = commentList.scrollHeight;
        });
    }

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
        const yt = state.player;
        if (!yt) return;
        if (event.data !== YT_PLAYING && event.data !== YT_PAUSED) return;
        if (isCurrentUserViewOnly()) return;
        if (isBroadcastSuppressed()) return;

        const time = yt.getCurrentTime();
        if (typeof time !== "number" || !Number.isFinite(time)) return;

        connection?.playerState(event.data === YT_PLAYING ? "playing" : "paused", time);
        resetPollBaseline();
    }

    function applyPendingSync() {
        const sync = pendingSync;
        pendingSync = null;
        const yt = state.player;
        if (!sync || !yt || typeof yt.seekTo !== "function") return;

        suppressBroadcastFor(1500);
        if (typeof sync.time === "number" && Number.isFinite(sync.time) && sync.time > 0) {
            yt.seekTo(sync.time, true);
        }
        if (sync.playing) {
            yt.playVideo();
        } else {
            yt.pauseVideo();
        }
        resetPollBaseline();
    }

    function ensurePlayer(YT, videoId) {
        if (state.player) {
            suppressBroadcastFor(800);
            state.player.loadVideoById(videoId);
            resetPollBaseline();
            return;
        }

        player.innerHTML = `<div id="yt-player"></div>`;
        suppressBroadcastFor(1500);
        state.player = new YT.Player("yt-player", {
            videoId,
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
        if (state.videoId === id) {
            if (state.isHost) videoInput.value = url;
            return true;
        }

        state.videoId = id;
        state.videoUrl = url;
        pendingSync = sync;
        if (state.isHost) videoInput.value = url;

        try {
            const YT = await loadYouTubeIframeApi();
            if (state.videoId !== id) return true;
            ensurePlayer(YT, id);
        } catch (err) {
            videoError.textContent = err.message;
            videoError.hidden = false;
        }

        return true;
    }

    function applyRemoteState(data) {
        const yt = state.player;
        if (!yt || typeof yt.getPlayerState !== "function") return;

        suppressBroadcastFor(1000);

        if (
            typeof data.time === "number" &&
            Number.isFinite(data.time) &&
            typeof yt.getCurrentTime === "function"
        ) {
            const current = yt.getCurrentTime();
            if (Math.abs(current - data.time) > 1) {
                yt.seekTo(Math.max(0, data.time), true);
            }
        }

        const currentState = yt.getPlayerState();
        if (data.state === "playing" && currentState !== YT_PLAYING) {
            yt.playVideo();
        } else if (data.state === "paused" && currentState !== YT_PAUSED) {
            yt.pauseVideo();
        }

        resetPollBaseline();
    }

    function applyRemoteSeek(data) {
        const yt = state.player;
        if (!yt || typeof yt.seekTo !== "function") return;
        if (typeof data.time !== "number" || !Number.isFinite(data.time)) return;

        suppressBroadcastFor(1000);
        yt.seekTo(Math.max(0, data.time), true);
        resetPollBaseline();
    }

    function pollPlayer() {
        const yt = state.player;
        if (!yt || typeof yt.getPlayerState !== "function") return;

        let playerState;
        let current;
        try {
            playerState = yt.getPlayerState();
            if (playerState !== YT_PLAYING && playerState !== YT_PAUSED) {
                resetPollBaseline();
                return;
            }
            current = yt.getCurrentTime();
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
                if (isCurrentUserViewOnly()) {
                    lastPlayerTime = current;
                    lastPollAt = now;
                    return;
                }
                suppressBroadcastFor(600);
                connection?.seek(current);
                lastPlayerTime = current;
                lastPollAt = now;
                return;
            }
        }

        lastPlayerTime = current;
        lastPollAt = now;
    }

    function bindConnection(conn) {
        conn.on("joined", ({ user, room }) => {
            state.user = user;
            state.room = room;
            state.isHost = room.host.id === user.id;
            state.connected = true;

            if (room.locked) {
                setRoomPassword(roomId, roomPassword);
            } else {
                clearRoomPassword(roomId);
            }

            renderRoomMeta(room);
            renderMembers();
            updateChatAvailability();
        });

        conn.on("room-updated", (room) => {
            state.room = room;
            renderRoomMeta(room);
            renderMembers();
            updateChatAvailability();

            if (state.isHost && state.videoUrl) {
                const yt = state.player;
                const time =
                    yt && typeof yt.getCurrentTime === "function" ? yt.getCurrentTime() : 0;
                const playing =
                    yt &&
                    typeof yt.getPlayerState === "function" &&
                    yt.getPlayerState() === YT_PLAYING;

                conn.setVideo(state.videoUrl, {
                    time: typeof time === "number" && Number.isFinite(time) ? time : 0,
                    playing: Boolean(playing),
                });
            }
        });

        conn.on("message", (message) => {
            const data = message.data;
            if (!data || typeof data !== "object") return;

            const fromSelf = message.from?.id === state.user?.id;
            const fromViewOnly = Boolean(
                message.from && state.room?.viewOnlyMembers.includes(message.from.id)
            );

            switch (data.type) {
                case "CHAT":
                    if (typeof data.text !== "string" || !data.text.trim()) return;
                    appendComment({ from: message.from, text: data.text, sentAt: message.sentAt });
                    break;
                case "SET_VIDEO": {
                    if (fromSelf) return;
                    if (message.from?.id !== state.room?.host?.id) return;
                    if (typeof data.url !== "string") return;
                    const hasSync =
                        typeof data.time === "number" && Number.isFinite(data.time);
                    const sync = hasSync
                        ? { time: data.time, playing: Boolean(data.playing) }
                        : null;
                    applyVideo(data.url, sync);
                    break;
                }
                case "PLAYER_STATE":
                    if (fromSelf || fromViewOnly) return;
                    applyRemoteState(data);
                    break;
                case "PLAYER_SEEK":
                    if (fromSelf || fromViewOnly) return;
                    applyRemoteSeek(data);
                    break;
            }
        });

        conn.on("error", (message) => {
            chatHint.textContent = message;
        });

        conn.on("close", () => {
            if (connection !== conn) return;
            state.connected = false;
            updateChatAvailability();
        });
    }

    function askPassword(message) {
        passwordMessage.textContent =
            message || "This room is locked. Enter the password to join.";
        passwordError.hidden = true;
        passwordInput.value = "";
        if (!passwordDialog.open) passwordDialog.showModal();
        passwordInput.focus();
    }

    async function start() {
        if (!roomId || !/^\d+$/.test(roomId)) {
            showFatal("Room id is missing or invalid.");
            return;
        }

        try {
            if (!roomInfo) {
                roomInfo = await getRoom(roomId);
                titleEl.textContent = roomInfo.title;
                roomIdEl.textContent = `#${roomInfo.id}`;
            }

            const hostUser = roomInfo.host?.name === username ? roomInfo.host : null;

            connection?.close();
            connection = new RoomConnection({
                roomId,
                username,
                userId: hostUser?.id,
                password: roomPassword,
            });
            bindConnection(connection);
            await connection.join();
        } catch (err) {
            connection?.close();
            connection = null;

            if (
                err.message === "Room password required" ||
                err.message === "Incorrect room password"
            ) {
                const wasIncorrect = err.message === "Incorrect room password";
                roomPassword = "";
                clearRoomPassword(roomId);
                askPassword(wasIncorrect ? "Incorrect password. Try again." : "");
                return;
            }

            showFatal(err.message);
        }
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
        if (url === state.videoUrl) return;

        if (!connection?.setVideo(url)) {
            videoError.textContent = "Not connected to the room.";
            videoError.hidden = false;
            return;
        }
        applyVideo(url);
    }

    videoForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (videoInputTimer !== null) {
            clearTimeout(videoInputTimer);
            videoInputTimer = null;
        }
        commitVideoInput({ showInvalid: true });
    });

    videoInput.addEventListener("input", () => {
        if (videoInputTimer !== null) clearTimeout(videoInputTimer);
        videoInputTimer = setTimeout(() => {
            videoInputTimer = null;
            commitVideoInput();
        }, 400);
    });

    videoInput.addEventListener("change", () => {
        if (videoInputTimer !== null) {
            clearTimeout(videoInputTimer);
            videoInputTimer = null;
        }
        commitVideoInput({ showInvalid: true });
    });

    memberList.addEventListener("click", (e) => {
        const target = e.target.closest("[data-member-id]");
        if (!target || !state.isHost || !connection || !state.room) return;

        const memberId = Number(target.dataset.memberId);
        if (memberId === state.room.host.id) return;

        const viewOnly = state.room.viewOnlyMembers.includes(memberId);
        connection.setViewOnly(memberId, !viewOnly);
    });

    commentForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = commentInput.value.trim();
        if (!text) return;

        if (!connection?.chat(text)) {
            chatHint.textContent = "Not connected to the room.";
            return;
        }
        commentInput.value = "";
        commentInput.blur();
    });

    const viewport = window.visualViewport;
    const mobileLayout = window.matchMedia("(max-width: 860px)");
    let viewportBaseHeight = viewport ? viewport.height : window.innerHeight;

    function updateKeyboardOpen() {
        const focused = document.activeElement === commentInput;
        if (!focused && viewport) viewportBaseHeight = viewport.height;
        const keyboardOpen = Boolean(
            focused &&
                mobileLayout.matches &&
                viewport &&
                viewportBaseHeight - viewport.height > 120
        );
        roomEl.classList.toggle("room--keyboard-open", keyboardOpen);
        if (keyboardOpen) {
            roomEl.style.setProperty("--room-keyboard-height", `${viewport.height}px`);
        } else {
            roomEl.style.removeProperty("--room-keyboard-height");
        }
    }

    function onCommentFocus() {
        if (!roomEl.classList.contains("room--keyboard-open")) {
            viewportBaseHeight = viewport ? viewport.height : window.innerHeight;
        }
        updateKeyboardOpen();
    }

    function onCommentBlur() {
        roomEl.classList.remove("room--keyboard-open");
        roomEl.style.removeProperty("--room-keyboard-height");
    }

    function onWindowResize() {
        if (document.activeElement !== commentInput) {
            viewportBaseHeight = viewport ? viewport.height : window.innerHeight;
        }
        updateKeyboardOpen();
    }

    commentInput.addEventListener("focus", onCommentFocus);
    commentInput.addEventListener("blur", onCommentBlur);
    window.addEventListener("resize", onWindowResize);
    viewport?.addEventListener("resize", updateKeyboardOpen);

    usernameDialog.addEventListener("cancel", (e) => {
        e.preventDefault();
    });

    passwordDialog.addEventListener("cancel", () => {
        showFatal("Room password is required to join this room.");
    });

    passwordForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const value = passwordInput.value;
        if (!value) {
            passwordError.textContent = "Password is required.";
            passwordError.hidden = false;
            return;
        }
        roomPassword = value;
        passwordError.hidden = true;
        passwordDialog.close();
        start();
    });

    usernameForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const value = usernameInput.value.trim();
        if (!value) {
            usernameError.textContent = "Username is required.";
            usernameError.hidden = false;
            return;
        }

        username = value;
        localStorage.setItem(USERNAME_KEY, username);
        usernameDisplay.textContent = username;
        usernameError.hidden = true;
        usernameDialog.close();
        start();
    });

    if (username) {
        start();
    } else {
        usernameDialog.showModal();
        usernameInput.focus();
    }

    pollTimer = setInterval(pollPlayer, 500);

    return () => {
        commentInput.removeEventListener("focus", onCommentFocus);
        commentInput.removeEventListener("blur", onCommentBlur);
        window.removeEventListener("resize", onWindowResize);
        viewport?.removeEventListener("resize", updateKeyboardOpen);
        roomEl.classList.remove("room--keyboard-open");
        roomEl.style.removeProperty("--room-keyboard-height");
        if (pollTimer !== null) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
        if (videoInputTimer !== null) {
            clearTimeout(videoInputTimer);
            videoInputTimer = null;
        }
        connection?.close();
        connection = null;
        try {
            state.player?.destroy?.();
        } catch {
        }
        state.player = null;
    };
}
