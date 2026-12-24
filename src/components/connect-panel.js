export function connectPanelMarkup() {
    return `
            <section class="connect-panel">
                <h2>Connect by room ID</h2>
                <form class="connect-form" id="connect-form">
                    <input type="text" name="roomId" placeholder="Room ID" maxlength="6" inputmode="numeric" required />
                    <button type="submit" class="btn btn--primary">Connect</button>
                </form>
                <p class="connect-form__hint" id="connect-hint"></p>
            </section>
    `;
}

export function initConnectPanel() {
    const connectForm = document.querySelector("#connect-form");
    if (!connectForm) return;

    connectForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const form = e.target;
        const id = form.roomId.value.trim();
        const hint = document.querySelector("#connect-hint");
        if (!/^\d{1,6}$/.test(id)) {
            hint.textContent = "Room ID must be 1-6 digits.";
            hint.className = "connect-form__hint connect-form__hint--warn";
            return;
        }
        hint.textContent = `Connecting to room ${id}...`;
        hint.className = "connect-form__hint";
        window.location.href = `/room?id=${id}`;
    });
}
