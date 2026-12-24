import { escapeHtml } from "../shared/html.js";

export function roomChatSection() {
    return `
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
    `;
}

export function appendComment({ commentsEmpty, commentList }, { from, text, sentAt }) {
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

export function initCommentKeyboard({ roomEl, commentInput }) {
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

    return () => {
        commentInput.removeEventListener("focus", onCommentFocus);
        commentInput.removeEventListener("blur", onCommentBlur);
        window.removeEventListener("resize", onWindowResize);
        viewport?.removeEventListener("resize", updateKeyboardOpen);
        roomEl.classList.remove("room--keyboard-open");
        roomEl.style.removeProperty("--room-keyboard-height");
    };
}
