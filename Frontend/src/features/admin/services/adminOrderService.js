function getErrorMessage(data) {
    if (data.detail) return data.detail;

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Unable to process the order request.";
}


// Fetch the paginated admin order list.
export async function getAdminOrders(apiFetch, filters = {}) {

    const params = new URLSearchParams();

    const allowedFilters = [
        "page",
        "page_size",
        "search",
        "status",
        "order_number",
    ];

    allowedFilters.forEach((key) => {
        const value = filters[key];

        if (
            value !== undefined &&
            value !== null &&
            String(value).trim() !== ""
        ) {
            params.set(key, String(value).trim());
        }
    });

    const queryString = params.toString();

    const response = await apiFetch(
        `/api/orders/admin/${queryString ? `?${queryString}` : ""}`
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}


// Fetch the full details of an individual order.
export async function getAdminOrderDetail(apiFetch, orderId) {

    const response = await apiFetch(
        `/api/orders/admin/${orderId}/`
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}


// Update an order's status.
export async function updateAdminOrderStatus(
    apiFetch,
    orderId,
    data
) {

    const response = await apiFetch(
        `/api/orders/admin/${orderId}/status/`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}