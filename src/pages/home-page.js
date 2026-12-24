import "./home-page.css";
import { loadRooms } from "../features/rooms/load-rooms.js";
import { roomCard } from "../components/room-card.js";
import { connectPanelMarkup, initConnectPanel } from "../components/connect-panel.js";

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

            ${connectPanelMarkup()}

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

    initConnectPanel();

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
