import { escapeHtml } from "../shared/html.js";

export function roomCard(room) {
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
