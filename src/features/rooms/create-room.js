import { api } from "../../shared/api.js";

export async function createRoom({ title, hostName, password = "" }) {
    const trimmedTitle = title?.trim();
    const trimmedHostName = hostName?.trim();

    if (!trimmedTitle) throw new Error("Room title is required");
    if (!trimmedHostName) throw new Error("Username is required");
    if (typeof password !== "string") throw new Error("Password must be a string");

    return api.createRoom({ title: trimmedTitle, hostName: trimmedHostName, password });
}
