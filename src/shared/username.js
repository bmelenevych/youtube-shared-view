export const USERNAME_KEY = "username";

export function getStoredUsername() {
    return (localStorage.getItem(USERNAME_KEY) || "").trim();
}

export function saveUsername(value) {
    const username = String(value).trim();
    localStorage.setItem(USERNAME_KEY, username);
    return username;
}
