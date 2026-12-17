
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";

import {
    getAdminReturnRequests,
    reviewAdminReturn,
} from "../services/adminReturnService";


const PAGE_SIZE = 10;


const formatPrice = (value) => {
    return Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
    });
};


const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};


export default function AdminReturns() {
    const { apiFetch } = useAuth();

    const [returns, setReturns] = useState([]);
    const [count, setCount] = useState(0);
    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Return review state.
    const [reviewItemId, setReviewItemId] = useState(null);
    const [reviewNote, setReviewNote] = useState("");
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewError, setReviewError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");


    // Fetch pending return requests.
    useEffect(() => {
        let cancelled = false;

        const loadReturns = async () => {
            try {
                setLoading(true);
                setError("");

                const result = await getAdminReturnRequests(
                    apiFetch,
                    page
                );

                if (!cancelled) {
                    setReturns(result.results || []);
                    setCount(result.count || 0);
                }

            } catch (err) {
                if (!cancelled) {
                    setReturns([]);
                    setCount(0);
                    setError(err.message);
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadReturns();

        return () => {
            cancelled = true;
        };

    }, [apiFetch, page]);


    const totalPages = Math.max(
        1,
        Math.ceil(count / PAGE_SIZE)
    );


    // Approve or reject a return request.
    const handleReviewDecision = async (decision) => {
        if (
            !reviewItemId ||
            !reviewNote.trim() ||
            reviewLoading
        ) {
            return;
        }

        try {
            setReviewLoading(true);
            setReviewError("");
            setSuccessMessage("");

            await reviewAdminReturn(
                apiFetch,
                reviewItemId,
                decision,
                reviewNote.trim()
            );

            // Remove the reviewed request from the pending list.
            setReturns((previous) =>
                previous.filter(
                    (item) => item.id !== reviewItemId
                )
            );

            setCount((previous) => Math.max(0, previous - 1));

            setSuccessMessage(
                decision === "return_approved"
                    ? "Return request approved successfully."
                    : "Return request rejected successfully."
            );

            // Close the review form.
            setReviewItemId(null);
            setReviewNote("");

            // Move back if the last item on a later page was removed.
            if (returns.length === 1 && page > 1) {
                setPage((previous) => previous - 1);
            }

        } catch (err) {
            setReviewError(err.message);

        } finally {
            setReviewLoading(false);
        }
    };


    return (
        <AdminLayout>

            <div className="space-y-6">

                {/* Page heading */}

                <div>
                    <h1 className="text-2xl font-bold">
                        Return Management
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Review and manage customer return requests.
                    </p>
                </div>


                {/* Review success message */}

                {successMessage && (
                    <p
                        role="status"
                        className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
                    >
                        {successMessage}
                    </p>
                )}


                {/* Pending return count */}

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

                    <p className="text-sm text-slate-500">
                        Pending Return Requests
                    </p>

                    <p className="mt-2 text-3xl font-bold">
                        {count}
                    </p>

                </div>


                {/* Error message */}

                {error && (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
                    >
                        {error}
                    </div>
                )}


                {/* Return requests */}

                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

                    <div className="border-b border-slate-200 px-6 py-5">

                        <h2 className="font-semibold text-slate-800">
                            Customer Return Requests
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Showing {returns.length} of {count} requests.
                        </p>

                    </div>


                    <div className="overflow-x-auto">

                        <table className="w-full min-w-[1100px] text-left text-sm">

                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">

                                <tr>
                                    <th className="px-6 py-4">Order</th>
                                    <th className="px-6 py-4">Customer</th>
                                    <th className="px-6 py-4">Product</th>
                                    <th className="px-6 py-4">Quantity</th>
                                    <th className="px-6 py-4">Item Value</th>
                                    <th className="px-6 py-4">Return Reason</th>
                                    <th className="px-6 py-4">Requested On</th>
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
                                            Loading return requests...
                                        </td>
                                    </tr>

                                ) : error ? (

                                    <tr>
                                        <td
                                            colSpan="8"
                                            className="px-6 py-12 text-center text-slate-500"
                                        >
                                            Unable to load return requests.
                                        </td>
                                    </tr>

                                ) : returns.length === 0 ? (

                                    <tr>
                                        <td
                                            colSpan="8"
                                            className="px-6 py-12 text-center text-slate-500"
                                        >
                                            No pending return requests.
                                        </td>
                                    </tr>

                                ) : (

                                    returns.map((item) => (

                                        <tr
                                            key={item.id}
                                            className="hover:bg-slate-50"
                                        >

                                            <td className="px-6 py-5">
                                                <p className="font-medium text-slate-800">
                                                    {item.order_number}
                                                </p>
                                            </td>


                                            <td className="px-6 py-5">
                                                <p className="font-medium text-slate-800">
                                                    {item.customer_name}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-500">
                                                    {item.customer_email}
                                                </p>
                                            </td>


                                            <td className="px-6 py-5">
                                                <p className="font-medium text-slate-800">
                                                    {item.product_name}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-500">
                                                    {item.variant_name}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-400">
                                                    SKU: {item.sku}
                                                </p>
                                            </td>


                                            <td className="px-6 py-5">
                                                {item.quantity}
                                            </td>


                                            <td className="whitespace-nowrap px-6 py-5 font-semibold">
                                                {formatPrice(item.line_total)}
                                            </td>


                                            <td className="max-w-xs px-6 py-5 text-slate-600">
                                                {item.return_reason}
                                            </td>


                                            <td className="whitespace-nowrap px-6 py-5 text-slate-500">
                                                {formatDate(item.return_requested_at)}
                                            </td>


                                            {/* Action column */}

                                            <td className="px-6 py-5">

                                                {reviewItemId === item.id ? (

                                                    <div className="min-w-64 space-y-3">

                                                        <textarea
                                                            value={reviewNote}
                                                            onChange={(e) => setReviewNote(e.target.value)}
                                                            maxLength={1000}
                                                            required
                                                            rows={3}
                                                            placeholder="Enter your review note..."
                                                            className="w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
                                                        />


                                                        {reviewError && (
                                                            <p
                                                                role="alert"
                                                                className="text-xs text-red-600"
                                                            >
                                                                {reviewError}
                                                            </p>
                                                        )}


                                                        <div className="flex flex-wrap gap-2">

                                                            <button
                                                                type="button"
                                                                disabled={reviewLoading || !reviewNote.trim()}
                                                                onClick={() => handleReviewDecision("return_approved")}
                                                                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                                                            >
                                                                {reviewLoading ? "Processing..." : "Approve"}
                                                            </button>


                                                            <button
                                                                type="button"
                                                                disabled={reviewLoading || !reviewNote.trim()}
                                                                onClick={() => handleReviewDecision("return_rejected")}
                                                                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                                                            >
                                                                {reviewLoading ? "Processing..." : "Reject"}
                                                            </button>

                                                        </div>


                                                        <button
                                                            type="button"
                                                            disabled={reviewLoading}
                                                            onClick={() => {
                                                                setReviewItemId(null);
                                                                setReviewNote("");
                                                                setReviewError("");
                                                            }}
                                                            className="text-xs text-slate-500 hover:text-slate-800"
                                                        >
                                                            Cancel
                                                        </button>

                                                    </div>

                                                ) : (

                                                    <div className="flex flex-col items-start gap-2">

                                                        <Link
                                                            to={`/admin/orders/${item.order_id}`}
                                                            className="font-semibold text-blue-600 hover:text-blue-800"
                                                        >
                                                            View Order
                                                        </Link>


                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setReviewItemId(item.id);
                                                                setReviewNote("");
                                                                setReviewError("");
                                                                setSuccessMessage("");
                                                            }}
                                                            className="font-semibold text-slate-700 hover:text-blue-600"
                                                        >
                                                            Review Request
                                                        </button>

                                                    </div>

                                                )}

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
                                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Previous
                            </button>


                            <button
                                type="button"
                                onClick={() => setPage((previous) => previous + 1)}
                                disabled={page >= totalPages || loading}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Next
                            </button>

                        </div>

                    </div>

                </section>

            </div>

        </AdminLayout>
    );
}
