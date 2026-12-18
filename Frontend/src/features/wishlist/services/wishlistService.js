const handleWishlistResponse = async (response) => {

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {

        const message =
            data.detail ||
            Object.values(data)
                .flatMap((value) =>
                    Array.isArray(value) ? value : [value]
                )
                .find((value) => typeof value === "string") ||
            "Unable to process wishlist request.";

        throw new Error(message);
    }

    return data;
};


// Retrieve the customer's wishlist.
export const getCustomerWishlist = async (apiFetch) => {

    const response = await apiFetch("/api/wishlist/");

    return handleWishlistResponse(response);
};


// Add a product to the wishlist.
export const addWishlistItem = async (apiFetch, productId) => {

    const response = await apiFetch("/api/wishlist/items/", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            product_id: productId,
        }),
    });

    return handleWishlistResponse(response);
};


// Remove a wishlist item.
export const removeWishlistItem = async (apiFetch, itemId) => {

    const response = await apiFetch(
        `/api/wishlist/items/${itemId}/`,
        {
            method: "DELETE",
        }
    );

    return handleWishlistResponse(response);
};