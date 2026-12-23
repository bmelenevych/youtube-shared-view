import "./create-room-page.css";
import { createRoom } from "../features/rooms/create-room.js";
import { setRoomPassword } from "../shared/room-password.js";

const USERNAME_KEY = "username";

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

            <dialog class="create-room__dialog" id="username-dialog">
                <form class="create-room__dialog-form" id="username-form">
                    <h2>What's your name?</h2>
                    <p>This name will be shown in the room.</p>
                    <input type="text" name="username" maxlength="30" placeholder="Your username" autocomplete="nickname" required />
                    <p class="create-room__error" id="username-error" hidden></p>
                    <button type="submit" class="btn btn--primary">Continue</button>
                </form>
            </dialog>
        </div>
    `;
}

export function initCreateRoomPage() {
    const dialog = document.querySelector("#username-dialog");
    const usernameForm = document.querySelector("#username-form");
    const usernameInput = usernameForm.querySelector('[name="username"]');
    const usernameError = document.querySelector("#username-error");
    const usernameDisplay = document.querySelector("#create-room-username");
    const changeUsernameBtn = document.querySelector("#change-username");

    const form = document.querySelector("#create-room-form");
    const titleInput = form.querySelector('[name="title"]');
    const passwordInput = form.querySelector('[name="password"]');
    const roomError = document.querySelector("#create-room-error");
    const submitBtn = form.querySelector('button[type="submit"]');

    let username = (localStorage.getItem(USERNAME_KEY) || "").trim();
    usernameInput.value = username;

    function renderUsername() {
        usernameDisplay.textContent = username || "—";
    }

    function openUsernameDialog() {
        usernameError.hidden = true;
        if (!dialog.open) dialog.showModal();
        usernameInput.focus();
        usernameInput.select();
    }

    dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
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
        renderUsername();
        usernameError.hidden = true;
        dialog.close();
        titleInput.focus();
    });

    changeUsernameBtn.addEventListener("click", openUsernameDialog);

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!username) {
            openUsernameDialog();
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
    openUsernameDialog();
}
