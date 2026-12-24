import "./room-page.css";
import { getRoom } from "../features/rooms/get-room.js";
import { RoomConnection } from "../features/rooms/room-connection.js";
import {
    getRoomPassword,
    setRoomPassword,
    clearRoomPassword,
} from "../shared/room-password.js";
import { roomHeader } from "../components/room-header.js";
import {
    roomMembersSection,
    renderRoomMembers,
} from "../components/room-members.js";
import {
    roomVideoStage,
    initRoomPlayer,
} from "../components/room-player.js";
import {
    roomChatSection,
    appendComment,
    initCommentKeyboard,
} from "../components/room-chat.js";
import {
    usernameDialogMarkup,
    initUsernameDialog,
} from "../components/username-dialog.js";
import {
    passwordDialogMarkup,
    initPasswordDialog,
} from "../components/password-dialog.js";

export function roomPage() {
    return `
        <div class="room">
            ${roomHeader()}

            <p class="room__fatal" id="room-fatal" hidden></p>

            <div class="room__layout">
                <div class="room__main">
                    ${roomMembersSection()}
                    ${roomVideoStage()}
                </div>

                ${roomChatSection()}
            </div>

            ${usernameDialogMarkup({
                dialogId: "room-username-dialog",
                formId: "room-username-form",
                errorId: "room-username-error",
                dialogClass: "room__dialog",
                formClass: "room__dialog-form",
                errorClass: "room__error",
                title: "Join the room",
                description: "Enter the name other members will see.",
                submitLabel: "Join",
            })}

            ${passwordDialogMarkup()}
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

    const player = document.querySelector("#room-player");

    const commentsEmpty = document.querySelector("#comments-empty");
    const commentList = document.querySelector("#comment-list");
    const commentForm = document.querySelector("#comment-form");
    const commentInput = commentForm.querySelector('[name="text"]');
    const commentButton = commentForm.querySelector('button[type="submit"]');
    const chatHint = document.querySelector("#chat-hint");

    const roomEl = document.querySelector(".room");

    const state = {
        room: null,
        user: null,
        isHost: false,
        connected: false,
    };

    let connection = null;
    let username = "";
    let roomPassword = getRoomPassword(roomId) || "";
    let roomInfo = null;

    function showFatal(message) {
        fatalEl.textContent = message;
        fatalEl.hidden = false;
    }

    function renderRoomMeta(room) {
        titleEl.textContent = room.title;
        roomIdEl.textContent = `#${room.id}`;
        roomPlayer.setHostMode(state.isHost);
    }

    function isCurrentUserViewOnly() {
        return Boolean(
            state.room && state.user && state.room.viewOnlyMembers.includes(state.user.id)
        );
    }

    function renderMembers() {
        const room = state.room;
        if (!room) return;

        renderRoomMembers({
            memberList,
            membersCount,
            room,
            currentUserId: state.user?.id,
            isHost: state.isHost,
        });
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

            if (state.isHost) {
                const url = roomPlayer.getVideoUrl();
                if (url) {
                    const { time, playing } = roomPlayer.getSnapshot();
                    conn.setVideo(url, { time, playing });
                }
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
                    appendComment(
                        { commentsEmpty, commentList },
                        { from: message.from, text: data.text, sentAt: message.sentAt }
                    );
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
                    roomPlayer.applyVideo(data.url, sync);
                    break;
                }
                case "PLAYER_STATE":
                    if (fromSelf || fromViewOnly) return;
                    roomPlayer.applyRemoteState(data);
                    break;
                case "PLAYER_SEEK":
                    if (fromSelf || fromViewOnly) return;
                    roomPlayer.applyRemoteSeek(data);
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
                passwordDialog.ask(wasIncorrect ? "Incorrect password. Try again." : "");
                return;
            }

            showFatal(err.message);
        }
    }

    const roomPlayer = initRoomPlayer({
        getConnection: () => connection,
        isViewOnly: isCurrentUserViewOnly,
        isHost: () => state.isHost,
    });

    const passwordDialog = initPasswordDialog({
        onSubmit: (value) => {
            roomPassword = value;
            start();
        },
        onCancel: () => {
            showFatal("Room password is required to join this room.");
        },
    });

    const usernameDialog = initUsernameDialog({
        dialogId: "room-username-dialog",
        formId: "room-username-form",
        errorId: "room-username-error",
        onSave: (value) => {
            username = value;
            usernameDisplay.textContent = username;
            start();
        },
    });

    username = usernameDialog.getUsername();
    usernameDisplay.textContent = username || "—";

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

    const cleanupKeyboard = initCommentKeyboard({ roomEl, commentInput });

    if (username) {
        start();
    } else {
        usernameDialog.open({ select: false });
    }

    return () => {
        cleanupKeyboard();
        connection?.close();
        connection = null;
        roomPlayer.destroy();
    };
}
