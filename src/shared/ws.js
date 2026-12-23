import { WS_URL } from "./api.js";

export class WsClient {
    #socket = null;
    #listeners = new Map();

    constructor(path = "/ws") {
        this.url = `${WS_URL}${path}`;
    }

    connect() {
        return new Promise((resolve, reject) => {
            const socket = new WebSocket(this.url);
            this.#socket = socket;
            let settled = false;

            socket.addEventListener("open", () => {
                settled = true;
                resolve(this);
            });

            socket.addEventListener("message", (event) => {
                let message;
                try {
                    message = JSON.parse(event.data);
                } catch {
                    return;
                }
                this.#emit("message", message);
            });

            socket.addEventListener("error", () => {
                this.#emit("error", new Error("WebSocket connection error"));
                if (!settled) {
                    settled = true;
                    reject(new Error("Could not connect to server"));
                }
            });

            socket.addEventListener("close", (event) => {
                if (!settled) {
                    settled = true;
                    reject(new Error("Connection closed"));
                }
                this.#emit("close", event);
            });
        });
    }

    send(message) {
        if (!this.isOpen) return false;
        this.#socket.send(JSON.stringify(message));
        return true;
    }

    on(event, handler) {
        if (!this.#listeners.has(event)) this.#listeners.set(event, new Set());
        this.#listeners.get(event).add(handler);
        return () => this.#listeners.get(event).delete(handler);
    }

    close() {
        this.#socket?.close();
    }

    get isOpen() {
        return this.#socket?.readyState === WebSocket.OPEN;
    }

    #emit(event, payload) {
        for (const handler of this.#listeners.get(event) ?? []) {
            handler(payload);
        }
    }
}
