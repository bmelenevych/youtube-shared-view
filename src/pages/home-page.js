import "./home-page.css";
import { loadRooms } from "../features/rooms/load-rooms.js";

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function roomCard(room) {
    return `
        <article class="room-card" data-status="${room.status}" data-title="${escapeHtml(room.title.toLowerCase())}">
            <div class="room-card__thumb">
                ${room.coverUrl ? `<img class="room-card__cover" src="${escapeHtml(room.coverUrl)}" alt="" loading="lazy" />` : ""}
                <span class="room-card__status room-card__status--${room.status}">${room.status === "live" ? "LIVE" : "IDLE"}</span>
                ${room.locked ? `<span class="room-card__lock" title="Password required">🔒</span>` : ""}
                <span class="room-card__viewers">${room.members.length} in room</span>
            </div>
            <div class="room-card__body">
                <h3 class="room-card__title">${escapeHtml(room.title)}</h3>
                <p class="room-card__host">by ${escapeHtml(room.host.name)}</p>
                <div class="room-card__meta">
                    <span class="room-card__tag">Room</span>
                    <span class="room-card__id">#${room.id}</span>
                </div>
                <button class="btn btn--join" data-join="${room.id}">Join room</button>
            </div>
        </article>
    `;
}

export function homePage() {
    return `
        <div class="home">
            <header class="home__header">
                <div class="home__brand">
                    <span class="home__logo">▶</span>
                    <div>
                        <h1>YouTube Shared View</h1>
                        <p>Watch together, synced in real time.</p>
                    </div>
                </div>
                <a href="/create-room" data-link class="btn btn--primary">+ Create room</a>
            </header>

            <section class="connect-panel">
                <h2>Connect by room ID</h2>
                <form class="connect-form" id="connect-form">
                    <input type="text" name="roomId" placeholder="Room ID" maxlength="6" inputmode="numeric" required />
                    <button type="submit" class="btn btn--primary">Connect</button>
                </form>
                <p class="connect-form__hint" id="connect-hint"></p>
            </section>

            <section class="rooms">
                <div class="rooms__toolbar">
                    <h2>Active rooms <span class="rooms__count" id="rooms-count">0</span></h2>
                    <div class="rooms__filters">
                        <input type="search" id="room-search" placeholder="Search rooms..." />
                        <select id="room-status">
                            <option value="all">Any status</option>
                            <option value="live">Live</option>
                            <option value="idle">Idle</option>
                        </select>
                    </div>
                </div>
                <div class="rooms__grid" id="rooms-grid"></div>
                <p class="rooms__empty" id="rooms-loading">Loading rooms...</p>
                <p class="rooms__empty" id="rooms-empty" hidden>No rooms match your filters.</p>
            </section>
        </div>
    `;
}

export function initHomePage() {
    const grid = document.querySelector("#rooms-grid");
    if (!grid) return;

    const search = document.querySelector("#room-search");
    const status = document.querySelector("#room-status");
    const count = document.querySelector("#rooms-count");
    const empty = document.querySelector("#rooms-empty");
    const loading = document.querySelector("#rooms-loading");

    let cards = [];
    let ready = false;

    function applyFilters() {
        const query = search.value.trim().toLowerCase();
        const stat = status.value;
        let visible = 0;

        cards.forEach((card) => {
            const matches =
                (!query || card.dataset.title.includes(query)) &&
                (stat === "all" || card.dataset.status === stat);
            card.hidden = !matches;
            if (matches) visible++;
        });

        count.textContent = visible;
        empty.hidden = !ready || visible > 0;
    }

    [search, status].forEach((el) => {
        el.addEventListener("input", applyFilters);
        el.addEventListener("change", applyFilters);
    });

    grid.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-join]");
        if (!btn) return;
        window.location.href = `/room?id=${btn.dataset.join}`;
    });

    const connectForm = document.querySelector("#connect-form");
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

    loadRooms()
        .then((rooms) => {
            grid.innerHTML = rooms.map(roomCard).join("");
            cards = [...grid.querySelectorAll(".room-card")];
            loading.hidden = true;
            ready = true;
            applyFilters();
        })
        .catch((err) => {
            loading.textContent = `Failed to load rooms: ${err.message}`;
        });
}
