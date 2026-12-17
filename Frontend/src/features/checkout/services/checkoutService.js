function getErrorMessage(data) {
    if (data.detail) return data.detail;

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Unable to load checkout details.";
}

export async function getCheckoutPreview(apiFetch) {
    const response = await apiFetch("/api/orders/checkout-preview/");
    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}

export async function placeCustomerOrder(
    apiFetch,
    addressId,
    paymentMethod
) {
    const response = await apiFetch("/api/orders/place-order/", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            address_id: addressId,
            payment_method: paymentMethod,
        }),
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}