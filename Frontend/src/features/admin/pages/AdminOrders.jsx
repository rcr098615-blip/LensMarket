
import { useEffect, useState } from "react";

import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";

import { getAdminOrders } from "../services/adminOrderService";
import { Link } from "react-router-dom";

const PAGE_SIZE = 10;


const formatPrice = (value) => {
    return Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
    });
};


const formatDate = (value) => {
    return new Date(value).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};


const formatStatus = (value = "") => {
    return value.replaceAll("_", " ");
};


const getStatusStyle = (status) => {
    const styles = {
        pending: "bg-amber-100 text-amber-700",
        confirmed: "bg-blue-100 text-blue-700",
        shipped: "bg-sky-100 text-sky-700",
        out_for_delivery: "bg-purple-100 text-purple-700",
        delivered: "bg-emerald-100 text-emerald-700",
        cancelled: "bg-red-100 text-red-700",
        paid: "bg-emerald-100 text-emerald-700",
        refunded: "bg-purple-100 text-purple-700",
    };

    return styles[status] || "bg-slate-100 text-slate-600";
};


const paymentMethodLabel = (method) => {
    const methods = {
        cod: "Cash on Delivery",
        wallet: "LensMarket Wallet",
    };

    return methods[method] || formatStatus(method);
};


export default function AdminOrders() {
    const { apiFetch } = useAuth();

    const [orders, setOrders] = useState([]);
    const [count, setCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [page, setPage] = useState(1);

    // Values currently displayed inside the filter form.
    const [searchInput, setSearchInput] = useState("");
    const [orderNumberInput, setOrderNumberInput] = useState("");
    const [statusInput, setStatusInput] = useState("");

    // Only applied filters trigger API requests.
    const [filters, setFilters] = useState({
        search: "",
        order_number: "",
        status: "",
    });


    // Fetch orders whenever the page or applied filters change.
    useEffect(() => {
        let cancelled = false;

        const loadOrders = async () => {
            try {
                setLoading(true);
                setError("");

                const result = await getAdminOrders(apiFetch, {
                    ...filters,
                    page,
                    page_size: PAGE_SIZE,
                });

                if (!cancelled) {
                    setOrders(result.results || []);
                    setCount(result.count || 0);
                }

            } catch (err) {
                if (!cancelled) {
                    setOrders([]);
                    setCount(0);
                    setError(err.message);
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadOrders();

        return () => {
            cancelled = true;
        };

    }, [apiFetch, filters, page]);


    const totalPages = Math.max(
        1,
        Math.ceil(count / PAGE_SIZE)
    );


    // Apply the selected filters.
    const handleApplyFilters = (e) => {
        e.preventDefault();

        setPage(1);

        setFilters({
            search: searchInput.trim(),
            order_number: orderNumberInput.trim(),
            status: statusInput,
        });
    };


    // Reset all filters.
    const handleClearFilters = () => {
        setSearchInput("");
        setOrderNumberInput("");
        setStatusInput("");

        setPage(1);

        setFilters({
            search: "",
            order_number: "",
            status: "",
        });
    };


    return (
        <AdminLayout>

            <div className="space-y-6">

                {/* Page heading */}

                <div>
                    <h1 className="text-2xl font-bold">
                        Order Management
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        View and manage customer orders.
                    </p>
                </div>


                {/* Order count */}

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

                    <p className="text-sm text-slate-500">
                        Total Orders
                    </p>

                    <p className="mt-2 text-3xl font-bold">
                        {count}
                    </p>

                </div>


                {/* Search and filters */}

                <form
                    onSubmit={handleApplyFilters}
                    className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

                        <div>
                            <label
                                htmlFor="order-search"
                                className="mb-2 block text-sm font-medium text-slate-700"
                            >
                                Search Customer
                            </label>

                            <input
                                id="order-search"
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Name or email..."
                                className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500"
                            />
                        </div>


                        <div>
                            <label
                                htmlFor="order-number"
                                className="mb-2 block text-sm font-medium text-slate-700"
                            >
                                Order Number
                            </label>

                            <input
                                id="order-number"
                                type="text"
                                value={orderNumberInput}
                                onChange={(e) => setOrderNumberInput(e.target.value)}
                                placeholder="Enter order number..."
                                className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500"
                            />
                        </div>


                        <div>
                            <label
                                htmlFor="order-status"
                                className="mb-2 block text-sm font-medium text-slate-700"
                            >
                                Order Status
                            </label>

                            <select
                                id="order-status"
                                value={statusInput}
                                onChange={(e) => setStatusInput(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500"
                            >
                                <option value="">All Statuses</option>
                                <option value="pending">Pending</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="shipped">Shipped</option>
                                <option value="out_for_delivery">
                                    Out for Delivery
                                </option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                            </select>
                        </div>

                    </div>


                    <div className="mt-5 flex flex-wrap gap-3">

                        <button
                            type="submit"
                            disabled={loading}
                            className="rounded-lg bg-[#111C2E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
                        >
                            Apply Filters
                        </button>

                        <button
                            type="button"
                            onClick={handleClearFilters}
                            disabled={loading}
                            className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                            Clear Filters
                        </button>

                    </div>

                </form>


                {/* API error */}

                {error && (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
                    >
                        {error}
                    </div>
                )}


                {/* Orders table */}

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

                    <div className="border-b border-slate-200 px-6 py-5">

                        <h2 className="font-semibold text-slate-800">
                            Customer Orders
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Showing {orders.length} of {count} orders.
                        </p>

                    </div>


                    <div className="overflow-x-auto">

                        <table className="w-full min-w-[1100px] text-left text-sm">

                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">

                                <tr>
                                    <th className="px-6 py-4">
                                        Order
                                    </th>

                                    <th className="px-6 py-4">
                                        Customer
                                    </th>

                                    <th className="px-6 py-4">
                                        Date
                                    </th>

                                    <th className="px-6 py-4">
                                        Total
                                    </th>

                                    <th className="px-6 py-4">
                                        Payment
                                    </th>

                                    <th className="px-6 py-4">
                                        Payment Status
                                    </th>

                                    <th className="px-6 py-4">
                                        Order Status
                                    </th>
                                    <th className="px-6 py-4">Action</th>
                                </tr>

                            </thead>


                            <tbody className="divide-y divide-slate-100">

                                {loading ? (

                                    <tr>
                                        <td
                                            colSpan="8"
                                            className="px-6 py-12 text-center text-slate-500"
                                        >
                                            Loading customer orders...
                                        </td>
                                    </tr>

                                ) : error ? (

                                    <tr>
                                        <td
                                            colSpan="8"
                                            className="px-6 py-12 text-center text-slate-500"
                                        >
                                            Unable to load orders.
                                        </td>
                                    </tr>

                                ) : orders.length === 0 ? (

                                    <tr>
                                        <td
                                            colSpan="8"
                                            className="px-6 py-12 text-center text-slate-500"
                                        >
                                            No orders found.
                                        </td>
                                    </tr>

                                ) : (

                                    orders.map((order) => (

                                        <tr
                                            key={order.id}
                                            className="transition hover:bg-slate-50"
                                        >

                                            <td className="px-6 py-5">
                                                <span className="font-medium text-slate-800">
                                                    {order.order_number}
                                                </span>
                                            </td>


                                            <td className="px-6 py-5">

                                                <p className="font-medium text-slate-800">
                                                    {order.customer_name}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-500">
                                                    {order.customer_email}
                                                </p>

                                            </td>


                                            <td className="whitespace-nowrap px-6 py-5 text-slate-600">
                                                {formatDate(order.created_at)}
                                            </td>


                                            <td className="whitespace-nowrap px-6 py-5 font-semibold text-slate-800">
                                                {formatPrice(order.total_amount)}
                                            </td>


                                            <td className="px-6 py-5 text-slate-600">
                                                {paymentMethodLabel(order.payment_method)}
                                            </td>


                                            <td className="px-6 py-5">

                                                <span
                                                    className={`inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(order.payment_status)}`}
                                                >
                                                    {formatStatus(order.payment_status)}
                                                </span>

                                            </td>


                                            <td className="px-6 py-5">

                                                <span
                                                    className={`inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(order.status)}`}
                                                >
                                                    {formatStatus(order.status)}
                                                </span>

                                            </td>
                                            <td className="px-6 py-5">
    <Link
        to={`/admin/orders/${order.id}`}
        className="font-semibold text-blue-600 hover:text-blue-800"
    >
        View Details →
    </Link>
</td>

                                        </tr>

                                    ))

                                )}

                            </tbody>

                        </table>

                    </div>


                    {/* Pagination */}

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-6 py-4">

                        <p className="text-sm text-slate-500">
                            Page {page} of {totalPages}
                        </p>


                        <div className="flex gap-2">

                            <button
                                type="button"
                                onClick={() => setPage((previous) => previous - 1)}
                                disabled={page <= 1 || loading}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Previous
                            </button>


                            <button
                                type="button"
                                onClick={() => setPage((previous) => previous + 1)}
                                disabled={page >= totalPages || loading}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Next
                            </button>

                        </div>

                    </div>

                </div>

            </div>

        </AdminLayout>
    );
}
