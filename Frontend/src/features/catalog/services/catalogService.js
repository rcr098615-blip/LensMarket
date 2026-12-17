const handleResponse = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message =
            data.detail ||
            Object.values(data)
                .flatMap((value) =>
                    Array.isArray(value) ? value : [value]
                )
                .find((value) => typeof value === "string") ||
            "Unable to load catalogue data.";

        throw new Error(message);
    }

    return data;
};


export const getCustomerCategories = async (apiFetch) => {
    const response = await apiFetch(
        "/api/catalog/store/categories/"
    );

    return handleResponse(response);
};


export const getCustomerProducts = async (apiFetch, filters = {}) => {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== "") {
            params.set(key, String(value));
        }
    });

    const queryString = params.toString();

    const url = queryString
        ? `/api/catalog/store/products/?${queryString}`
        : "/api/catalog/store/products/";

    const response = await apiFetch(url);

    return handleResponse(response);
};



export const getCustomerProductDetail = async (apiFetch, productId) => {
    const response = await apiFetch(
        `/api/catalog/store/products/${productId}/`
    );

    return handleResponse(response);
};