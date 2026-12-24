export function roomHeader() {
    return `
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
    `;
}
