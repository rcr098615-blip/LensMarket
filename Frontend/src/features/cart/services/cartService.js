const handleCartResponse = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message =
            data.detail ||
            Object.values(data)
                .flatMap((value) =>
                    Array.isArray(value) ? value : [value]
                )
                .find((value) => typeof value === "string") ||
            "Unable to process cart request.";

        throw new Error(message);
    }

    return data;
};


export const getCustomerCart = async (apiFetch) => {
    const response = await apiFetch("/api/cart/");

    return handleCartResponse(response);
};


export const addCartItem = async (
    apiFetch,
    variantId,
    quantity = 1
) => {
    const response = await apiFetch("/api/cart/items/", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            variant_id: variantId,
            quantity,
        }),
    });

    return handleCartResponse(response);
};


export const updateCartItem = async (
    apiFetch,
    itemId,
    quantity
) => {
    const response = await apiFetch(`/api/cart/items/${itemId}/`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ quantity }),
    });

    return handleCartResponse(response);
};


export const removeCartItem = async (apiFetch, itemId) => {
    const response = await apiFetch(`/api/cart/items/${itemId}/`, {
        method: "DELETE",
    });

    return handleCartResponse(response);
};