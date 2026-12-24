export function passwordDialogMarkup() {
    return `
            <dialog class="room__dialog" id="room-password-dialog">
                <form class="room__dialog-form" id="room-password-form">
                    <h2>Password required</h2>
                    <p id="room-password-message">This room is locked. Enter the password to join.</p>
                    <input type="password" name="password" maxlength="64" placeholder="Room password" autocomplete="off" required />
                    <p class="room__error" id="room-password-error" hidden></p>
                    <button type="submit" class="btn btn--primary">Join room</button>
                </form>
            </dialog>
    `;
}

export function initPasswordDialog({ onSubmit, onCancel }) {
    const dialog = document.querySelector("#room-password-dialog");
    const form = document.querySelector("#room-password-form");
    const messageEl = document.querySelector("#room-password-message");
    const input = form.querySelector('[name="password"]');
    const error = document.querySelector("#room-password-error");

    dialog.addEventListener("cancel", () => {
        onCancel();
    });

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const value = input.value;
        if (!value) {
            error.textContent = "Password is required.";
            error.hidden = false;
            return;
        }
        error.hidden = true;
        dialog.close();
        onSubmit(value);
    });

    function ask(message) {
        messageEl.textContent =
            message || "This room is locked. Enter the password to join.";
        error.hidden = true;
        input.value = "";
        if (!dialog.open) dialog.showModal();
        input.focus();
    }

    return {
        dialog,
        form,
        input,
        error,
        messageEl,
        ask,
    };
}
