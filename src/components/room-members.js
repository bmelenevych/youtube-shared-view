import { escapeHtml } from "../shared/html.js";

export function roomMembersSection() {
    return `
                    <section class="room__members">
                        <h2>In room <span class="room__members-count" id="members-count">0</span></h2>
                        <ul class="room__member-list" id="member-list"></ul>
                    </section>
    `;
}

export function renderRoomMembers({
    memberList,
    membersCount,
    room,
    currentUserId,
    isHost: isCurrentUserHost,
}) {
    const members = room.members ?? [];
    membersCount.textContent = members.length;
    memberList.innerHTML = members
        .map((member) => {
            const isYou = member.id === currentUserId;
            const isHost = member.id === room.host.id;
            const viewOnly = room.viewOnlyMembers.includes(member.id);
            const canToggle = isCurrentUserHost && member.id !== room.host.id;
            const tag = canToggle ? "button" : "div";
            const toggleAttrs = canToggle
                ? ` type="button" data-member-id="${member.id}" title="${
                      viewOnly ? "Click to unmute actions" : "Click to mute actions"
                  }"`
                : "";
            const toggleClass = canToggle ? " room__member--toggle" : "";

            return `
                    <li>
                        <${tag} class="room__member${isYou ? " room__member--you" : ""}${toggleClass}"${toggleAttrs}>
                            <span class="room__avatar">${escapeHtml(member.name.slice(0, 1).toUpperCase())}</span>
                            <span class="room__member-name">${escapeHtml(member.name)}${isYou ? " (you)" : ""}</span>
                            ${isHost ? `<span class="room__badge room__badge--host">Host</span>` : ""}
                            ${viewOnly ? `<span class="room__badge">View only</span>` : ""}
                        </${tag}>
                    </li>
                `;
        })
        .join("");
}
