
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import SiteHeader from "../../home/components/SiteHeader";

import {
    getCustomerOrderDetail,
    cancelCustomerOrder,
    requestCustomerReturn,
    downloadCustomerInvoice,
} from "../services/orderService";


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


const formatStatus = (value) => {
    return value.replaceAll("_", " ");
};


const getStatusStyle = (status) => {
    const styles = {
        pending: "bg-amber-400/15 text-amber-300 border-amber-400/30",
        confirmed: "bg-blue-400/15 text-blue-300 border-blue-400/30",
        shipped: "bg-sky-400/15 text-sky-300 border-sky-400/30",
        out_for_delivery: "bg-purple-400/15 text-purple-300 border-purple-400/30",
        delivered: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
        cancelled: "bg-red-400/15 text-red-300 border-red-400/30",
    };

    return styles[status] || "bg-white/10 text-white/60 border-white/10";
};


const statusTitles = {
    pending: "Order Placed",
    confirmed: "Order Confirmed",
    shipped: "Shipped",
    out_for_delivery: "Out for Delivery",
    delivered: "Delivered",
    cancelled: "Order Cancelled",
};

const getStatusTitle = (status) => {
    return statusTitles[status] || formatStatus(status);
};


export default function OrderDetailPage() {
    const { orderId } = useParams();
    const { apiFetch } = useAuth();

    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [showCancelForm, setShowCancelForm] = useState(false);
    const [cancelReason, setCancelReason] = useState("");
    const [cancelLoading, setCancelLoading] = useState(false);
    const [cancelError, setCancelError] = useState("");
    const [cancelSuccess, setCancelSuccess] = useState("");

    const [returnItemId, setReturnItemId] = useState(null);
    const [returnReason, setReturnReason] = useState("");
    const [returnLoading, setReturnLoading] = useState(false);
    const [returnError, setReturnError] = useState("");
    const [returnSuccess, setReturnSuccess] = useState("");

    const [invoiceLoading, setInvoiceLoading] = useState(false);
    const [invoiceError, setInvoiceError] = useState("");


    // Load order details.
    useEffect(() => {
        let cancelled = false;

        const loadOrder = async () => {
            try {
                const result = await getCustomerOrderDetail(
                    apiFetch,
                    orderId
                );

                if (!cancelled) {
                    setOrder(result);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadOrder();

        return () => {
            cancelled = true;
        };
    }, [apiFetch, orderId]);


    // Check whether the order can be cancelled.
    const canCancel =
        order &&
        ["pending", "confirmed"].includes(order.status) &&
        order.items.length > 0 &&
        order.items.every(
            (item) => item.status === "active"
        );


    // Handle customer cancellation.
    const handleCancelOrder = async (e) => {
        e.preventDefault();

        const reason = cancelReason.trim();

        if (!reason || cancelLoading) {
            return;
        }

        try {
            setCancelLoading(true);
            setCancelError("");
            setCancelSuccess("");

            const result = await cancelCustomerOrder(
                apiFetch,
                order.id,
                reason
            );

            // Preserve delivery snapshot fields from the detail response.
            setOrder((previous) => ({
                ...previous,
                ...result,
            }));

            setShowCancelForm(false);
            setCancelReason("");

            setCancelSuccess(
                result.payment_status === "refunded"
                    ? "Your order was cancelled and the wallet refund was processed successfully."
                    : "Your order was cancelled successfully."
            );

        } catch (err) {
            setCancelError(err.message);
        } finally {
            setCancelLoading(false);
        }
    };

    const handleReturnRequest = async (e, itemId) => {
    e.preventDefault();

    const reason = returnReason.trim();

    if (!reason || returnLoading) {
        return;
    }

    try {
        setReturnLoading(true);
        setReturnError("");
        setReturnSuccess("");

        const result = await requestCustomerReturn(
            apiFetch,
            itemId,
            reason
        );

        // Preserve the existing order-detail fields.
        setOrder((previous) => ({
            ...previous,
            ...result,
        }));

        setReturnItemId(null);
        setReturnReason("");

        setReturnSuccess(
            "Your return request has been submitted successfully."
        );

    } catch (err) {
        setReturnError(err.message);

    } finally {
        setReturnLoading(false);
    }
    };


    const statusHistory = order?.status_history || [];


    const handleDownloadInvoice = async () => {
    if (!order || invoiceLoading) {
        return;
    }

    try {
        setInvoiceLoading(true);
        setInvoiceError("");

        await downloadCustomerInvoice(
            apiFetch,
            order.id,
            order.order_number
        );

    } catch (err) {
        setInvoiceError(err.message);

    } finally {
        setInvoiceLoading(false);
    }
    };

    return (
        <>
            <SiteHeader />

            <main className="min-h-screen bg-[#0D1420] px-6 py-12 text-[#f5f5f4]">

                <div className="mx-auto max-w-6xl">

                    {/* Navigation */}

                    <Link
                        to="/orders"
                        className="text-sm text-sky-300 transition hover:text-white"
                    >
                        ← Back to My Orders
                    </Link>


                    {/* Page heading */}

                    <div className="mt-8">

                        <p className="text-xs uppercase tracking-[0.2em] text-sky-400">
                            Purchase details
                        </p>

                        <h1 className="mt-3 text-4xl font-light">
                            Order Details
                        </h1>

                    </div>


                    {/* Loading */}

                    {loading && (
                        <p className="mt-10 text-white/60">
                            Loading order details...
                        </p>
                    )}


                    {/* Fetch error */}

                    {error && (
                        <div
                            role="alert"
                            className="mt-8 rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300"
                        >
                            {error}
                        </div>
                    )}


                    {!loading && !error && order && (
                        <div className="mt-10 space-y-8">

                            {/* Order header */}

                            <section className="rounded-xl border border-white/10 bg-[#14213a] p-6">

                                <div className="flex flex-wrap items-start justify-between gap-4">

                                    <div>

                                        <p className="text-xs text-white/40">
                                            Order Number
                                        </p>

                                        <h2 className="mt-2 break-all text-lg font-semibold">
                                            {order.order_number}
                                        </h2>

                                        <p className="mt-2 text-sm text-white/50">
                                            Placed on {formatDate(order.created_at)}
                                        </p>

                                    </div>


                                    <div className="flex flex-col items-start gap-3 sm:items-end">

    <span
        className={`rounded-full border px-4 py-2 text-xs font-semibold capitalize ${getStatusStyle(order.status)}`}
    >
        {formatStatus(order.status)}
    </span>

    <button
        type="button"
        onClick={handleDownloadInvoice}
        disabled={invoiceLoading}
        aria-busy={invoiceLoading}
        className="rounded-lg border border-sky-400/40 px-5 py-2.5 text-sm font-semibold text-sky-300 transition hover:bg-sky-400/10 disabled:cursor-not-allowed disabled:opacity-50"
    >
        {invoiceLoading
            ? "Preparing invoice..."
            : "↓ Download invoice (PDF)"}
    </button>

</div>

{invoiceError && (
    <p
        role="alert"
        className="mt-4 text-sm text-red-300"
    >
        {invoiceError}
    </p>
)}

                                </div>

                            </section>


                            {/* Order tracking timeline */}

<section className="rounded-xl border border-white/10 bg-[#14213a] p-6">

    <h2 className="text-xl font-semibold">
        Order Progress
    </h2>

    {statusHistory.length > 0 ? (

        <div className="mt-8 space-y-7">

            {statusHistory.map((event, index) => {

                const isLatest = index === statusHistory.length - 1;
                const isCancelled = event.status === "cancelled";

                return (
                    <div
                        key={event.id}
                        className="flex gap-4"
                    >

                        {/* Timeline marker */}

                        <div className="flex flex-col items-center">

                            <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm ${
                                    isCancelled
                                        ? "border-red-400 bg-red-400 text-white"
                                        : isLatest
                                          ? "border-sky-400 bg-sky-400 text-[#0D1420]"
                                          : "border-white/20 bg-white/5 text-white/60"
                                }`}
                            >
                                {isLatest ? "✓" : index + 1}
                            </div>

                            {index !== statusHistory.length - 1 && (
                                <div className="mt-2 min-h-8 w-px flex-1 bg-white/10" />
                            )}

                        </div>


                        {/* Event details */}

                        <div className="min-w-0 pb-3">

                            <h3
                                className={`font-semibold ${
                                    isLatest
                                        ? isCancelled
                                            ? "text-red-300"
                                            : "text-sky-300"
                                        : "text-white"
                                }`}
                            >
                                {getStatusTitle(event.status)}
                            </h3>

                            {event.note && (
                                <p className="mt-1 text-sm leading-relaxed text-white/60">
                                    {event.note}
                                </p>
                            )}

                            <p className="mt-2 text-xs text-white/40">
                                {formatDate(event.created_at)}
                            </p>

                        </div>

                    </div>
                );
            })}

        </div>

    ) : (

        <div className="mt-6 rounded-lg border border-white/10 bg-white/5 p-5">

            <p className="text-sm text-white/60">
                No recorded status events are available for this order.
            </p>

        </div>

    )}

    <p className="mt-5 border-t border-white/10 pt-4 text-xs text-white/40">
        These entries show recorded order-status changes.
        Courier tracking details will be available once a shipment is assigned.
    </p>

</section>

                            {/* Purchased items */}

                            <section className="rounded-xl border border-white/10 bg-[#14213a] p-6">

                                <h2 className="text-xl font-semibold">
                                    Purchased Items
                                </h2>

                                {returnSuccess && (
    <p
        role="status"
        className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"
    >
        {returnSuccess}
    </p>
)}

                                <div className="mt-6 space-y-5">

                                    {order.items.map((item) => (

                                        <article
                                            key={item.id}
                                            className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5 last:border-0 last:pb-0"
                                        >

                                            <div className="min-w-0">

                                                <h3 className="font-semibold">
                                                    {item.product_name}
                                                </h3>

                                                <p className="mt-1 text-sm text-white/60">
                                                    {item.variant_name}
                                                </p>

                                                <p className="mt-1 text-xs text-white/40">
                                                    SKU: {item.sku}
                                                </p>

                                                <p className="mt-2 text-sm text-white/60">
                                                    Quantity: {item.quantity}
                                                </p>

                                                <span className="mt-3 inline-block rounded-full border border-white/10 px-2 py-1 text-[10px] capitalize text-white/50">
                                                    {formatStatus(item.status)}
                                                </span>

                                            </div>


                                            <div className="text-right">

                                                <p className="text-sm text-white/50">
                                                    Unit price: {formatPrice(item.unit_price)}
                                                </p>

                                                <p className="mt-2 font-semibold">
                                                    {formatPrice(item.line_total)}
                                                </p>

                                            </div>


{/* Return request */}

{order.status === "delivered" && item.status === "active" && (
    <div className="w-full">

        {returnItemId === item.id ? (

            <form
                onSubmit={(e) => handleReturnRequest(e, item.id)}
                className="mt-4 rounded-lg border border-white/10 bg-[#0D1420] p-5"
            >

                <label
                    htmlFor={`return-reason-${item.id}`}
                    className="mb-2 block text-sm font-medium"
                >
                    Reason for return
                </label>

                <textarea
                    id={`return-reason-${item.id}`}
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    required
                    maxLength={1000}
                    rows={3}
                    placeholder="Please explain why you want to return this item..."
                    className="w-full rounded-lg border border-white/15 bg-[#14213a] p-3 text-sm text-white outline-none focus:border-sky-400"
                />

                <p className="mt-1 text-xs text-white/40">
                    Maximum 1000 characters.
                </p>

                {returnError && (
                    <p role="alert" className="mt-3 text-sm text-red-300">
                        {returnError}
                    </p>
                )}

                <div className="mt-4 flex flex-wrap gap-3">

                    <button
                        type="submit"
                        disabled={returnLoading || !returnReason.trim()}
                        className="rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-40"
                    >
                        {returnLoading ? "Submitting..." : "Submit Return Request"}
                    </button>

                    <button
                        type="button"
                        disabled={returnLoading}
                        onClick={() => {
                            setReturnItemId(null);
                            setReturnReason("");
                            setReturnError("");
                        }}
                        className="rounded-lg border border-white/15 px-5 py-2.5 text-sm text-white/70 hover:bg-white/5"
                    >
                        Cancel
                    </button>

                </div>

            </form>

        ) : (

            <button
                type="button"
                onClick={() => {
                    setReturnItemId(item.id);
                    setReturnReason("");
                    setReturnError("");
                    setReturnSuccess("");
                }}
                className="mt-4 rounded-lg border border-sky-400/40 px-4 py-2.5 text-sm font-semibold text-sky-300 transition hover:bg-sky-400/10"
            >
                Request Return
            </button>

        )}

    </div>
)}


                                        </article>

                                    ))}

                                </div>

                            </section>


                            {/* Payment summary */}

                            <section className="rounded-xl border border-white/10 bg-[#14213a] p-6">

                                <h2 className="text-xl font-semibold">
                                    Payment Details
                                </h2>

                                <div className="mt-6 space-y-4 text-sm">

                                    <div className="flex justify-between gap-4">
                                        <span className="text-white/50">
                                            Payment Method
                                        </span>

                                        <span>
                                            {order.payment_method === "cod"
                                                ? "Cash on Delivery"
                                                : order.payment_method === "wallet"
                                                  ? "LensMarket Wallet"
                                                  : "Online Payment"}
                                        </span>
                                    </div>


                                    <div className="flex justify-between gap-4">
                                        <span className="text-white/50">
                                            Payment Status
                                        </span>

                                        <span className="capitalize">
                                            {formatStatus(order.payment_status)}
                                        </span>
                                    </div>


                                    <div className="flex justify-between gap-4">
                                        <span className="text-white/50">
                                            Subtotal
                                        </span>

                                        <span>
                                            {formatPrice(order.subtotal)}
                                        </span>
                                    </div>


                                    <div className="flex justify-between gap-4">
                                        <span className="text-white/50">
                                            Discount
                                        </span>

                                        <span>
                                            {formatPrice(order.discount_amount)}
                                        </span>
                                    </div>


                                    <div className="flex justify-between gap-4">
                                        <span className="text-white/50">
                                            Shipping
                                        </span>

                                        <span>
                                            {formatPrice(order.shipping_fee)}
                                        </span>
                                    </div>


                                    <div className="flex justify-between gap-4 border-t border-white/10 pt-5 text-lg font-semibold">
                                        <span>
                                            Order Total
                                        </span>

                                        <span>
                                            {formatPrice(order.total_amount)}
                                        </span>
                                    </div>

                                </div>

                            </section>


                            {/* Delivery address */}

                            <section className="rounded-xl border border-white/10 bg-[#14213a] p-6">

                                <h2 className="text-xl font-semibold">
                                    Delivery Address
                                </h2>

                                <div className="mt-5 text-sm leading-relaxed text-white/70">

                                    <p className="font-semibold text-white">
                                        {order.recipient_name}
                                    </p>

                                    <p className="mt-1">
                                        {order.phone}
                                    </p>

                                    <p className="mt-3">
                                        {order.address_line1}
                                    </p>

                                    {order.address_line2 && (
                                        <p>{order.address_line2}</p>
                                    )}

                                    {order.area && (
                                        <p>{order.area}</p>
                                    )}

                                    {order.landmark && (
                                        <p>Near {order.landmark}</p>
                                    )}

                                    <p className="mt-2">
                                        {order.city}
                                        {order.district && `, ${order.district}`}
                                    </p>

                                    <p>
                                        {order.state} - {order.postal_code}
                                    </p>

                                    <p>{order.country}</p>

                                </div>

                            </section>


                            {/* Cancellation success */}

                            {cancelSuccess && (
                                <p
                                    role="status"
                                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"
                                >
                                    {cancelSuccess}
                                </p>
                            )}


                            {/* Cancellation action */}

                            {canCancel && (
                                <section className="rounded-xl border border-red-500/20 bg-red-500/5 p-6">

                                    <h2 className="text-lg font-semibold">
                                        Cancel Order
                                    </h2>

                                    <p className="mt-2 text-sm text-white/50">
                                        You can cancel this order before it is shipped.
                                        Stock will be restored, and eligible Wallet payments will be refunded.
                                    </p>


                                    {!showCancelForm && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowCancelForm(true);
                                                setCancelError("");
                                            }}
                                            className="mt-5 rounded-lg border border-red-400/40 px-5 py-3 text-sm font-semibold text-red-300 transition hover:bg-red-400/10"
                                        >
                                            Request Order Cancellation
                                        </button>
                                    )}


                                    {showCancelForm && (
                                        <form
                                            onSubmit={handleCancelOrder}
                                            className="mt-5"
                                        >

                                            <label
                                                htmlFor="cancellation-reason"
                                                className="mb-2 block text-sm font-medium"
                                            >
                                                Reason for cancellation
                                            </label>

                                            <textarea
                                                id="cancellation-reason"
                                                value={cancelReason}
                                                onChange={(e) => setCancelReason(e.target.value)}
                                                required
                                                maxLength={500}
                                                rows={3}
                                                placeholder="Please tell us why you want to cancel this order..."
                                                className="w-full rounded-lg border border-white/15 bg-[#0D1420] p-3 text-sm text-white outline-none focus:border-sky-400"
                                            />

                                            <p className="mt-1 text-xs text-white/40">
                                                Maximum 500 characters.
                                            </p>


                                            {cancelError && (
                                                <p
                                                    role="alert"
                                                    className="mt-4 text-sm text-red-300"
                                                >
                                                    {cancelError}
                                                </p>
                                            )}


                                            <div className="mt-5 flex flex-wrap gap-3">

                                                <button
                                                    type="submit"
                                                    disabled={
                                                        cancelLoading ||
                                                        !cancelReason.trim()
                                                    }
                                                    className="rounded-lg bg-red-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    {cancelLoading
                                                        ? "Cancelling..."
                                                        : "Confirm Cancellation"}
                                                </button>


                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setShowCancelForm(false);
                                                        setCancelReason("");
                                                        setCancelError("");
                                                    }}
                                                    disabled={cancelLoading}
                                                    className="rounded-lg border border-white/15 px-5 py-3 text-sm text-white/70 transition hover:bg-white/5 disabled:opacity-50"
                                                >
                                                    Keep Order
                                                </button>

                                            </div>

                                        </form>
                                    )}

                                </section>
                            )}


                        </div>
                    )}

                </div>

            </main>
        </>
    );
}
