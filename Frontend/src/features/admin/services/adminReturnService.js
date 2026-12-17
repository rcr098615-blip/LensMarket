

function getErrorMessage(data) {
    if (data.detail) return data.detail;

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Unable to process the return request.";
}


// Fetch pending customer return requests.
export async function getAdminReturnRequests(apiFetch, page = 1) {
    const response = await apiFetch(
        `/api/orders/admin/returns/?page=${page}&page_size=10`
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}

// Approve or reject a customer return request.
export async function reviewAdminReturn(
    apiFetch,
    itemId,
    decision,
    adminReturnNote
) {
    const response = await apiFetch(
        `/api/orders/admin/items/${itemId}/return-review/`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                decision,
                admin_return_note: adminReturnNote,
            }),
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}

// Record physical receipt and inspection of an approved return.
export async function receiveAdminReturn(
    apiFetch,
    itemId,
    isResalable,
    inspectionNote
) {
    const response = await apiFetch(
        `/api/orders/admin/items/${itemId}/return-receipt/`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                is_resalable: isResalable,
                inspection_note: inspectionNote,
            }),
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}


// Process a refund for a returned order item.
export async function processAdminReturnRefund(
    apiFetch,
    itemId,
    refundMethod,
    refundAmount,
    refundReference = ""
) {
    const response = await apiFetch(
        `/api/orders/admin/items/${itemId}/refund/`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                refund_method: refundMethod,
                refund_amount: refundAmount,
                refund_reference: refundReference,
            }),
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}