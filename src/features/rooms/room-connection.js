import { WsClient } from "../../shared/ws.js";

export class RoomConnection {
    #ws;
    #listeners = new Map();

    constructor({ roomId, username, userId, password = "", viewOnly = false }) {
        this.params = { roomId: Number(roomId), username, userId, password, viewOnly };
        this.#ws = new WsClient();

        this.#ws.on("message", (message) => this.#handleMessage(message));
        this.#ws.on("error", (err) => this.#emit("error", err.message));
        this.#ws.on("close", () => this.#emit("close"));
    }

    join() {
        return new Promise((resolve, reject) => {
            let settled = false;

            const finish = (fn, value) => {
                if (settled) return;
                settled = true;
                offJoined();
                offError();
                offClose();
                fn(value);
            };

            const offJoined = this.on("joined", (payload) => finish(resolve, payload));
            const offError = this.on("error", (message) => finish(reject, new Error(message)));
            const offClose = this.on("close", () =>
                finish(reject, new Error("Connection closed before joining the room"))
            );

            this.#ws
                .connect()
                .then(() => {
                    this.#ws.send({
                        type: "join",
                        roomId: this.params.roomId,
                        name: this.params.username,
                        userId: this.params.userId,
                        password: this.params.password,
                        viewOnly: this.params.viewOnly,
                    });
                })
                .catch((err) => finish(reject, err));
        });
    }

    on(event, handler) {
        if (!this.#listeners.has(event)) this.#listeners.set(event, new Set());
        this.#listeners.get(event).add(handler);
        return () => this.#listeners.get(event).delete(handler);
    }

    send(type, payload = {}) {
        return this.#ws.send({ type: "message", data: { type, ...payload } });
    }

    chat(text) {
        return this.send("CHAT", { text });
    }

    setVideo(url, extra = {}) {
        return this.send("SET_VIDEO", { url, ...extra });
    }

    setViewOnly(userId, viewOnly) {
        return this.#ws.send({ type: "set-view-only", userId, viewOnly });
    }

    playerState(state, time) {
        return this.send("PLAYER_STATE", { state, time });
    }

    seek(time) {
        return this.send("PLAYER_SEEK", { time });
    }

    close() {
        this.#ws.close();
    }

    #handleMessage(message) {
        switch (message.type) {
            case "joined":
                this.#emit("joined", { user: message.user, room: message.room });
                break;
            case "room-updated":
                this.#emit("room-updated", message.room);
                break;
            case "message":
                this.#emit("message", message);
                break;
            case "error":
                this.#emit("error", message.message);
                break;
            case "left":
                this.#emit("left");
                break;
        }
    }

    #emit(event, payload) {
        for (const handler of this.#listeners.get(event) ?? []) {
            handler(payload);
        }
    }
}
