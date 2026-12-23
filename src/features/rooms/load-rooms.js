import { api } from "../../shared/api.js";
import { youtubeThumbnailUrl } from "../../shared/youtube.js";

export async function loadRooms() {
    const rooms = await api.getRooms();

    return rooms.map((room) => ({
        id: room.id,
        title: room.title,
        locked: Boolean(room.locked),
        host: room.host,
        members: room.members,
        viewOnlyMembers: room.viewOnlyMembers,
        videoUrl: room.videoUrl ?? "",
        coverUrl: youtubeThumbnailUrl(room.videoUrl),
        status: room.members.length > 0 ? "live" : "idle",
    }));
}
