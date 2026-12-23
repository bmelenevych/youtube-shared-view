import { api } from "../../shared/api.js";

export async function getRoom(id) {
    if (id === undefined || id === null || id === "") {
        throw new Error("Room id is required");
    }
    return api.getRoom(id);
}
