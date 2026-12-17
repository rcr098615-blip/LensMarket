function getErrorMessage(data) {
    if (data.detail) return data.detail;

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Unable to load wallet details.";
}

export async function getWalletOverview(apiFetch) {
    const response = await apiFetch("/api/wallet/");
    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}

// Fetch the authenticated customer's wallet transaction history.
export async function getWalletTransactions(apiFetch, page = 1) {
    const response = await apiFetch(
        `/api/wallet/transactions/?page=${page}`
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(getErrorMessage(result));
    }

    return result;
}