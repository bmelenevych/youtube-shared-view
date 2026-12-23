export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";
export const WS_URL = API_URL.replace(/^http/, "ws");

async function request(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        },
    });

    if (!response.ok) {
        let message = `Request failed with status ${response.status}`;
        try {
            const body = await response.json();
            if (body?.error) message = body.error;
        } catch {
        }
        throw new Error(message);
    }

    if (response.status === 204) return null;
    return response.json();
}

export const api = {
    getRooms: () => request("/api/rooms"),
    getRoom: (id) => request(`/api/rooms/${id}`),
    createRoom: (room) =>
        request("/api/rooms", { method: "POST", body: JSON.stringify(room) }),
    getUsers: () => request("/api/users"),
    getUser: (id) => request(`/api/users/${id}`),
    createUser: (user) =>
        request("/api/users", { method: "POST", body: JSON.stringify(user) }),
};
