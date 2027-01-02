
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

// Download the authenticated customer's PDF invoice.
export async function downloadCustomerInvoice(
    apiFetch,
    orderId,
    orderNumber
) {
    const response = await apiFetch(
        `/api/orders/${orderId}/invoice/`
    );

    if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        const firstError = Object.values(data)
            .flat()
            .find((value) => typeof value === "string");

        throw new Error(
            data.detail ||
            firstError ||
            "Unable to download the invoice."
        );
    }

    const contentType = response.headers.get("Content-Type") || "";

    if (!contentType.toLowerCase().includes("application/pdf")) {
        throw new Error("The server did not return a PDF invoice.");
    }

    const blob = await response.blob();

    if (!blob.size) {
        throw new Error("The downloaded invoice is empty.");
    }

    const objectUrl = URL.createObjectURL(blob);

    const disposition =
        response.headers.get("Content-Disposition") || "";

    const filenameMatch = disposition.match(
        /filename="?([^";]+)"?/i
    );

    const filename =
        filenameMatch?.[1] ||
        `LensMarket-Invoice-${orderNumber || orderId}.pdf`;

    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = filename;
    link.style.display = "none";

    document.body.appendChild(link);
    link.click();
    link.remove();

    // Allow the browser to start the download before releasing the URL.
    window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
    }, 1000);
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