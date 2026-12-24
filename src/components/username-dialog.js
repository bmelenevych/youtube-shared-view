import { getStoredUsername, saveUsername } from "../shared/username.js";

export function usernameDialogMarkup({
    dialogId,
    formId,
    errorId,
    dialogClass,
    formClass,
    errorClass,
    title,
    description,
    submitLabel,
}) {
    return `
            <dialog class="${dialogClass}" id="${dialogId}">
                <form class="${formClass}" id="${formId}">
                    <h2>${title}</h2>
                    <p>${description}</p>
                    <input type="text" name="username" maxlength="30" placeholder="Your username" autocomplete="nickname" required />
                    <p class="${errorClass}" id="${errorId}" hidden></p>
                    <button type="submit" class="btn btn--primary">${submitLabel}</button>
                </form>
            </dialog>
    `;
}

export function initUsernameDialog({ dialogId, formId, errorId, onSave }) {
    const dialog = document.querySelector(`#${dialogId}`);
    const form = document.querySelector(`#${formId}`);
    const input = form.querySelector('[name="username"]');
    const error = document.querySelector(`#${errorId}`);

    let username = getStoredUsername();
    input.value = username;

    dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
    });

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const value = input.value.trim();
        if (!value) {
            error.textContent = "Username is required.";
            error.hidden = false;
            return;
        }
        username = saveUsername(value);
        error.hidden = true;
        dialog.close();
        onSave(username);
    });

    function open({ select = true } = {}) {
        error.hidden = true;
        if (!dialog.open) dialog.showModal();
        input.focus();
        if (select) input.select();
    }

    return {
        dialog,
        form,
        input,
        error,
        getUsername: () => username,
        open,
    };
}
