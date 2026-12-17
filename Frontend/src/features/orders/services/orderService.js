
function getErrorMessage(data) {
    if (data.detail) return data.detail;

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Unable to retrieve your orders.";
}


// Fetch all orders belonging to the authenticated customer.
export async function getCustomerOrders(apiFetch) {
    const response = await apiFetch("/api/orders/");
    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}


// Fetch an individual order.
export async function getCustomerOrderDetail(apiFetch, orderId) {
    const response = await apiFetch(`/api/orders/${orderId}/`);
    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}

// Cancel an eligible customer order.
export async function cancelCustomerOrder(
    apiFetch,
    orderId,
    reason
) {
    const response = await apiFetch(
        `/api/orders/${orderId}/cancel/`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ reason }),
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}


// Submit a return request for an order item.
export async function requestCustomerReturn(
    apiFetch,
    itemId,
    reason
) {
    const response = await apiFetch(
        `/api/orders/items/${itemId}/return/`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ reason }),
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}