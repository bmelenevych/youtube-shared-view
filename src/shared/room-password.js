const PREFIX = "room-password:";

export function setRoomPassword(roomId, password) {
    if (password) {
        sessionStorage.setItem(`${PREFIX}${roomId}`, password);
    } else {
        sessionStorage.removeItem(`${PREFIX}${roomId}`);
    }
}

export function getRoomPassword(roomId) {
    return sessionStorage.getItem(`${PREFIX}${roomId}`) || "";
}

export function clearRoomPassword(roomId) {
    sessionStorage.removeItem(`${PREFIX}${roomId}`);
}
