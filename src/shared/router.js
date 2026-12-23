import { homePage, initHomePage } from "../pages/home-page.js";
import { createRoomPage, initCreateRoomPage } from "../pages/create-room-page.js";
import { roomPage, initRoomPage } from "../pages/room-page.js";

const routes = {
    "/": () => homePage(),
    "/create-room": () => createRoomPage(),
    "/room": () => roomPage(),
    "/about": () => `<h1>About</h1><p>Built with the History API.</p>`,
    "/contact": () => `<h1>Contact</h1><p>Say hello!</p>`,
};

const initializers = {
    "/": initHomePage,
    "/create-room": initCreateRoomPage,
    "/room": initRoomPage,
};

const app = document.querySelector("#app");

let cleanup = null;

export function renderRoute() {
    if (typeof cleanup === "function") {
        cleanup();
        cleanup = null;
    }

    const path = window.location.pathname;
    const view = routes[path] || (() => `<h1>404</h1><p>Page not found.</p>`);
    app.innerHTML = view();
    const result = initializers[path]?.();
    cleanup = typeof result === "function" ? result : null;
}

function navigateTo(url) {
    history.pushState(null, null, url);
    renderRoute();
}

document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-link]");
    if (link) {
        e.preventDefault();
        navigateTo(link.getAttribute("href"));
    }
});

window.addEventListener("popstate", renderRoute);