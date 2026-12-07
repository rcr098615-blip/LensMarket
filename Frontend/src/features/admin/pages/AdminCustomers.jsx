import { useEffect, useState } from "react";
import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";

const PAGE_SIZE = 10;


export default function AdminCustomers() 
{
    const { apiFetch } = useAuth();
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [activeSearch, setActiveSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({count: 0,next: null,previous: null,});
    
    const totalPages = Math.ceil(pagination.count / PAGE_SIZE);
    const firstCustomer = pagination.count === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
    const lastCustomer = Math.min(page * PAGE_SIZE,pagination.count);
    const [statusDialogCustomer, setStatusDialogCustomer] = useState(null);
    const [statusReason, setStatusReason] = useState("");
    const [statusSubmitting, setStatusSubmitting] = useState(false);
    const [statusError, setStatusError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);

    const handleSearch = (event) => 
        {
        event.preventDefault();
        setPage(1);
        setActiveSearch(searchInput.trim());
        };

    const handleClearSearch = () => 
        {
        setSearchInput("");
        setActiveSearch("");
        setPage(1);
        };
        
    const openStatusDialog = (customer) => {
    setStatusDialogCustomer(customer);
    setStatusReason("");
    setStatusError("");
        };

    const closeStatusDialog = () => 
    {
    if (statusSubmitting) return;

    setStatusDialogCustomer(null);
    setStatusReason("");
    setStatusError("");
};


        const handleStatusChange = async (event) => {
            event.preventDefault();
    if (!statusDialogCustomer || !statusReason.trim()) {
        setStatusError("Please provide a reason for this action.");
        return;
    }

    const newStatus = !statusDialogCustomer.is_active;

    setStatusSubmitting(true);
    setStatusError("");

    try {
        const response = await apiFetch(
            `/api/accounts/admin/users/${statusDialogCustomer.id}/status/`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    is_active: newStatus,
                    reason: statusReason.trim(),
                }),
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message =
                typeof data.detail === "string"
                    ? data.detail
                    : Array.isArray(data.reason)
                        ? data.reason.join(" ")
                        : "Unable to update customer status.";

            throw new Error(message);
        }

        setStatusDialogCustomer(null);
        setStatusReason("");
        setRefreshKey((current) => current + 1);

    } catch (err) {
        setStatusError(err.message);
    } finally {
        setStatusSubmitting(false);
    }
};

    useEffect(() => 
        {
        let cancelled = false;

        const fetchCustomers = async () => 
            {
                setLoading(true);
                setError("");
                try 
                {
                    const params = new URLSearchParams();

                    if (activeSearch.trim()) 
                    {
                        params.set("search", activeSearch.trim());
                    }

                    params.set("page", String(page));
                    params.set("page_size", String(PAGE_SIZE));

                    const response = await apiFetch(`/api/accounts/admin/users/?${params.toString()}`);

                    const data = await response.json();

                    if (!response.ok) 
                    {
                        throw new Error(data.detail || "Unable to load customers.");
                    }

                    if (!cancelled) 
                    {
                        setCustomers(data.results || []);
                        setPagination({count: data.count ?? 0,next: data.next,previous: data.previous,});
                    }
                } 
                catch (err) 
                {
                    if (!cancelled) 
                    {
                    setError(err.message);
                    }
                } 
                finally 
                {
                    if (!cancelled) 
                    {
                    setLoading(false);
                    }
                }
        };

        fetchCustomers();

        return () => {cancelled = true;};
    }, [apiFetch,activeSearch,page,refreshKey]);

    return (
        <AdminLayout>
            <div className="space-y-6">

                <div>
                    <h1 className="text-2xl font-bold">
                        Customer Management
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        View and manage LensMarket customers.
                    </p>
                </div>
                <form
    onSubmit={handleSearch}
    className="flex max-w-2xl items-center gap-3"
>
    <div className="relative flex-1">

        <input
            type="text"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name, email or phone..."
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-11 text-sm outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
        />

        {searchInput && (
            <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xl text-slate-400 hover:text-slate-800"
            >
                ❌
            </button>
        )}

    </div>

    <button
        type="submit"
        className="rounded-lg bg-[#23344D] px-6 py-3 text-sm font-medium text-white transition hover:bg-slate-700"
    >
        Search
    </button>
</form>

                {loading && <p>Loading customers...</p>}

                {error && (
                    <p className="text-red-600">{error}</p>
                )}

                {!loading && !error && (
                    <div className="space-y-4">
                    <div className="overflow-x-auto rounded-xl border bg-white">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-100 text-slate-600">
                                <tr>
                                    <th className="p-4">Customer</th>
                                    <th className="p-4">Email</th>
                                    <th className="p-4">Phone</th>
                                    <th className="p-4">Joined</th>
                                    <th className="p-4">Status</th>
                                    <th className="p-4">Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {customers.map((customer) => (
                                    <tr
                                        key={customer.id}
                                        className="border-t border-slate-100"
                                    >
                                        <td className="p-4 font-medium">
                                            {customer.first_name}{" "}
                                            {customer.last_name}
                                        </td>

                                        <td className="p-4">
                                            {customer.email}
                                        </td>

                                        <td className="p-4">
                                            {customer.phone}
                                        </td>

                                        <td className="p-4">
                                            {new Date(
                                                customer.date_joined
                                            ).toLocaleDateString()}
                                        </td>

                                        <td className="p-4">
                                            <span className={
                                                customer.is_active
                                                    ? "text-green-700"
                                                    : "text-red-600"
                                            }>
                                                {customer.is_active
                                                    ? "Active"
                                                    : "Blocked"}
                                            </span>
                                        </td>
                                        <td className="p-4">
    <button
        type="button"
        onClick={() => openStatusDialog(customer)}
        className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            customer.is_active
                ? "bg-red-100 text-red-700 hover:bg-red-200"
                : "bg-green-100 text-green-700 hover:bg-green-200"
        }`}
    >
        {customer.is_active ? "Block" : "Unblock"}
    </button>
</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {customers.length === 0 && (
                            <p className="p-6 text-center text-slate-500">
                                No customers found.
                            </p>
                        )}
                    </div>
                    <div className="flex flex-col gap-4 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">

    <p className="text-sm text-slate-500">
        Showing{" "}
        <span className="font-medium text-slate-800">
            {firstCustomer}–{lastCustomer}
        </span>
        {" "}of{" "}
        <span className="font-medium text-slate-800">
            {pagination.count}
        </span>
        {" "}customers
    </p>

    <div className="flex items-center gap-3">

        <button
            type="button"
            onClick={() => setPage((currentPage) => currentPage - 1)}
            disabled={!pagination.previous || loading}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
            ← Previous
        </button>

        <span className="text-sm text-slate-600">
            Page {totalPages === 0 ? 0 : page} of {totalPages}
        </span>

        <button
            type="button"
            onClick={() => setPage((currentPage) => currentPage + 1)}
            disabled={!pagination.next || loading}
            className="rounded-lg bg-[#23344D] px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
            Next →
        </button>

    </div>
</div>
    
                        </div>
                        


                )}

            </div>
            {statusDialogCustomer && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-dialog-title"
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
        >

            <h2 id="status-dialog-title" className="text-xl font-bold">
                {statusDialogCustomer.is_active
                    ? "Block Customer"
                    : "Unblock Customer"}
            </h2>

            <p className="mt-3 text-sm text-slate-600">
                You are about to {
                    statusDialogCustomer.is_active
                        ? "block"
                        : "unblock"
                }{" "}
                <strong>
                    {statusDialogCustomer.first_name}{" "}
                    {statusDialogCustomer.last_name}
                </strong>.
            </p>

            <form onSubmit={handleStatusChange} className="mt-5 space-y-4">

                <div>
                    <label className="mb-2 block text-sm font-medium">
                        Reason for this action
                    </label>

                    <textarea
                        value={statusReason}
                        onChange={(event) =>
                            setStatusReason(event.target.value)
                        }
                        placeholder="Enter the reason for this account status change..."
                        rows={4}
                        maxLength={500}
                        required
                        className="w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                    />

                    <p className="mt-1 text-right text-xs text-slate-400">
                        {statusReason.length}/500
                    </p>
                </div>

                {statusError && (
                    <p className="text-sm text-red-600">
                        {statusError}
                    </p>
                )}

                <div className="flex justify-end gap-3">

                    <button
                        type="button"
                        onClick={closeStatusDialog}
                        disabled={statusSubmitting}
                        className="rounded-lg border border-slate-300 px-5 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={!statusReason.trim() || statusSubmitting}
                        className={`rounded-lg px-5 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                            statusDialogCustomer.is_active
                                ? "bg-red-600 hover:bg-red-700"
                                : "bg-green-600 hover:bg-green-700"
                        }`}
                    >
                        {statusSubmitting
                            ? "Processing..."
                            : statusDialogCustomer.is_active
                                ? "Confirm Block"
                                : "Confirm Unblock"}
                    </button>

                </div>

            </form>

        </div>
    </div>
)}
        </AdminLayout>
    );
}