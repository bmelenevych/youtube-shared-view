import "./create-room-page.css";
import { createRoom } from "../features/rooms/create-room.js";
import { setRoomPassword } from "../shared/room-password.js";
import {
    usernameDialogMarkup,
    initUsernameDialog,
} from "../components/username-dialog.js";

export function createRoomPage() {
    return `
        <div class="create-room">
            <header class="create-room__header">
                <a href="/" data-link class="btn create-room__back">← Back</a>
                <span class="create-room__user">
                    Playing as <strong id="create-room-username"></strong>
                    <button type="button" class="create-room__change" id="change-username">Change</button>
                </span>
            </header>

            <main class="create-room__card">
                <h1>Create a room</h1>
                <p>Pick a title and invite people with the room ID.</p>
                <form class="create-room__form" id="create-room-form">
                    <label class="create-room__field">
                        Room title
                        <input type="text" name="title" maxlength="80" placeholder="e.g. Lo-fi beats to code to" required />
                    </label>
                    <label class="create-room__field">
                        Password (optional)
                        <input type="password" name="password" maxlength="64" placeholder="Leave empty for an open room" autocomplete="new-password" />
                    </label>
                    <p class="create-room__error" id="create-room-error" hidden></p>
                    <button type="submit" class="btn btn--primary">Create room</button>
                </form>
            </main>

            ${usernameDialogMarkup({
                dialogId: "username-dialog",
                formId: "username-form",
                errorId: "username-error",
                dialogClass: "create-room__dialog",
                formClass: "create-room__dialog-form",
                errorClass: "create-room__error",
                title: "What's your name?",
                description: "This name will be shown in the room.",
                submitLabel: "Continue",
            })}
        </div>
    `;
}

export function initCreateRoomPage() {
    const usernameDisplay = document.querySelector("#create-room-username");
    const changeUsernameBtn = document.querySelector("#change-username");

    const form = document.querySelector("#create-room-form");
    const titleInput = form.querySelector('[name="title"]');
    const passwordInput = form.querySelector('[name="password"]');
    const roomError = document.querySelector("#create-room-error");
    const submitBtn = form.querySelector('button[type="submit"]');

    let username = "";

    function renderUsername() {
        usernameDisplay.textContent = username || "—";
    }

    const usernameDialog = initUsernameDialog({
        dialogId: "username-dialog",
        formId: "username-form",
        errorId: "username-error",
        onSave: (value) => {
            username = value;
            renderUsername();
            titleInput.focus();
        },
    });

    username = usernameDialog.getUsername();

    changeUsernameBtn.addEventListener("click", () => usernameDialog.open());

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!username) {
            usernameDialog.open();
            return;
        }

        const title = titleInput.value.trim();
        if (!title) return;

        roomError.hidden = true;
        submitBtn.disabled = true;

        try {
            const room = await createRoom({
                title,
                hostName: username,
                password: passwordInput.value,
            });
            setRoomPassword(room.id, passwordInput.value);
            window.location.href = `/room?id=${room.id}`;
        } catch (err) {
            roomError.textContent = err.message;
            roomError.hidden = false;
            submitBtn.disabled = false;
        }
    });

    renderUsername();
    usernameDialog.open();
}
