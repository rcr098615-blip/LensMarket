function getErrorMessage(data) {
    if (data.detail) return data.detail;

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Unable to load saved addresses.";
}

export async function getCustomerAddresses(apiFetch) {
    const response = await apiFetch("/api/accounts/addresses/");
    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}