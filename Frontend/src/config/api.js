const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL || ""
).replace(/\/+$/, "");


export function apiUrl(path) {

    if (typeof path !== "string" || !path.trim()) {
        throw new TypeError("API path must be a non-empty string.");
    }

    // Preserve absolute URLs, such as external service URLs.
    if (/^https?:\/\//i.test(path)) {
        return path;
    }

    const normalizedPath = path.startsWith("/")
        ? path
        : `/${path}`;

    return `${API_BASE_URL}${normalizedPath}`;
}