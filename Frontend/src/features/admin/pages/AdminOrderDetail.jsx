
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";

import {
    getAdminOrderDetail,
    updateAdminOrderStatus,
} from "../services/adminOrderService";
import {
    receiveAdminReturn,
    processAdminReturnRefund,
} from "../services/adminReturnService";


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


const statusTitles = {
    pending: "Order Placed",
    confirmed: "Order Confirmed",
    shipped: "Shipped",
    out_for_delivery: "Out for Delivery",
    delivered: "Delivered",
    cancelled: "Order Cancelled",
};

const nextStatusMap = {
    pending: "confirmed",
    confirmed: "shipped",
    shipped: "out_for_delivery",
    out_for_delivery: "delivered",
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


export default function AdminOrderDetail() {
    
    const { orderId } = useParams();
    const { apiFetch } = useAuth();

    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [statusLoading, setStatusLoading] = useState(false);
    const [statusError, setStatusError] = useState("");
    const [statusSuccess, setStatusSuccess] = useState("");
    const [codCashCollected, setCodCashCollected] = useState(false);
    // Return receipt and inspection state.
    const [receiptItemId, setReceiptItemId] = useState(null);
    const [receiptResalable, setReceiptResalable] = useState("");
    const [inspectionNote, setInspectionNote] = useState("");
    const [receiptLoading, setReceiptLoading] = useState(false);
    const [receiptError, setReceiptError] = useState("");
    const [receiptSuccess, setReceiptSuccess] = useState("");

    // Refund processing state.
    const [refundItemId, setRefundItemId] = useState(null);
    const [refundMethod, setRefundMethod] = useState("wallet");
    const [refundAmount, setRefundAmount] = useState("");
    const [refundReference, setRefundReference] = useState("");
    const [refundLoading, setRefundLoading] = useState(false);
    const [refundError, setRefundError] = useState("");
    const [refundSuccess, setRefundSuccess] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadOrder = async () => {
            try {
                setLoading(true);
                setError("");

                const result = await getAdminOrderDetail(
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

    const nextStatus = nextStatusMap[order?.status] || null;

    const requiresCashConfirmation =
    order?.payment_method === "cod" &&
    nextStatus === "delivered";

    const handleStatusUpdate = async () => {
    if (!nextStatus || statusLoading) {
        return;
    }

    if (requiresCashConfirmation && !codCashCollected) {
        setStatusError(
            "Please confirm that COD cash has been collected."
        );
        return;
    }

    try {
        setStatusLoading(true);
        setStatusError("");
        setStatusSuccess("");

        const payload = {
            status: nextStatus,
        };

        if (requiresCashConfirmation) {
            payload.cod_cash_collected = true;
        }

        const result = await updateAdminOrderStatus(
            apiFetch,
            order.id,
            payload
        );

        setOrder(result);
        setCodCashCollected(false);

        setStatusSuccess(
            `Order successfully updated to ${statusTitles[nextStatus]}.`
        );

    } catch (err) {
        setStatusError(err.message);

    } finally {
        setStatusLoading(false);
    }
    };

    const handleReceiveReturn = async (e) => {
    e.preventDefault();

    if (
        !receiptItemId ||
        receiptResalable === "" ||
        !inspectionNote.trim() ||
        receiptLoading
    ) {
        return;
    }

    try {
        setReceiptLoading(true);
        setReceiptError("");
        setReceiptSuccess("");

        const result = await receiveAdminReturn(
            apiFetch,
            receiptItemId,
            receiptResalable === "yes",
            inspectionNote.trim()
        );

        // Update the inspected item without reloading the order.
        setOrder((previous) => ({
            ...previous,
            items: previous.items.map((item) =>
                item.id === result.order_item_id
                    ? {
                        ...item,
                        status: result.status,
                        return_received_at: result.return_received_at,
                        return_is_resalable: result.return_is_resalable,
                        return_inspection_note: result.return_inspection_note,
                    }
                    : item
            ),
        }));

        setReceiptSuccess(
            result.stock_restored
                ? "Return received and inspected. Product stock has been restored."
                : "Return received and inspected. Product stock was not restored."
        );

        setReceiptItemId(null);
        setReceiptResalable("");
        setInspectionNote("");

    } catch (err) {
        setReceiptError(err.message);

    } finally {
        setReceiptLoading(false);
    }
    };

    const handleProcessRefund = async (e) => {
    e.preventDefault();

    if (
        !refundItemId ||
        !refundAmount ||
        Number(refundAmount) <= 0 ||
        refundLoading
    ) {
        return;
    }

    if (refundMethod === "direct" && !refundReference.trim()) {
        setRefundError("A bank/UPI transaction reference is required.");
        return;
    }

    try {
        setRefundLoading(true);
        setRefundError("");
        setRefundSuccess("");

        const result = await processAdminReturnRefund(
            apiFetch,
            refundItemId,
            refundMethod,
            refundAmount,
            refundReference.trim()
        );

        setOrder((previous) => ({
            ...previous,
            payment_status: result.payment_status,

            items: previous.items.map((item) =>
                item.id === result.order_item_id
                    ? {
                        ...item,
                        status: result.status,
                        refund_amount: result.refund_amount,
                        refund_method: result.refund_method,
                        refund_processed_at: result.refund_processed_at,
                        refund_reference: result.refund_reference,
                    }
                    : item
            ),
        }));

        const reference =
            result.wallet_transaction_reference ||
            result.refund_reference;

        setRefundSuccess(
            `Refund of ${formatPrice(result.refund_amount)} processed successfully.` +
            (reference ? ` Reference: ${reference}` : "")
        );

        setRefundItemId(null);
        setRefundAmount("");
        setRefundReference("");
        setRefundMethod("wallet");

    } catch (err) {
        setRefundError(err.message);

    } finally {
        setRefundLoading(false);
    }
    };

    return (
        <AdminLayout>

            <div className="space-y-6">

                <Link
                    to="/admin/orders"
                    className="text-sm font-medium text-blue-600 hover:text-blue-800"
                >
                    ← Back to Orders
                </Link>


                {loading && (
                    <p className="py-10 text-center text-slate-500">
                        Loading order details...
                    </p>
                )}


                {error && (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
                    >
                        {error}
                    </div>
                )}


                {!loading && !error && order && (

                    <>

                        {/* Order heading */}

                        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                            <div className="flex flex-wrap items-start justify-between gap-4">

                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                        Order Details
                                    </p>

                                    <h1 className="mt-2 break-all text-2xl font-bold text-slate-900">
                                        {order.order_number}
                                    </h1>

                                    <p className="mt-2 text-sm text-slate-500">
                                        Placed on {formatDate(order.created_at)}
                                    </p>
                                </div>


                                <span
                                    className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${getStatusStyle(order.status)}`}
                                >
                                    {formatStatus(order.status)}
                                </span>

                            </div>

                        </section>

                        {/* Order status management */}

<section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

    <h2 className="text-lg font-semibold">
        Manage Order Status
    </h2>

    <div className="mt-5 flex flex-wrap items-center gap-3">

        <span className="text-sm text-slate-500">
            Current Status:
        </span>

        <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(order.status)}`}>
            {formatStatus(order.status)}
        </span>

    </div>

    {nextStatus ? (

        <div className="mt-5">

            <p className="text-sm text-slate-600">
                Next available status:
                <strong className="ml-2 capitalize text-slate-900">
                    {formatStatus(nextStatus)}
                </strong>
            </p>

            {requiresCashConfirmation && (
                <label className="mt-5 flex items-start gap-3 text-sm text-slate-700">

                    <input
                        type="checkbox"
                        checked={codCashCollected}
                        onChange={(e) => setCodCashCollected(e.target.checked)}
                        className="mt-1 h-4 w-4 accent-blue-600"
                    />

                    <span>
                        I confirm that Cash on Delivery payment
                        has been collected from the customer.
                    </span>

                </label>
            )}

            <button
                type="button"
                onClick={handleStatusUpdate}
                disabled={
                    statusLoading ||
                    (requiresCashConfirmation && !codCashCollected)
                }
                className="mt-5 rounded-lg bg-[#111C2E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
                {statusLoading
                    ? "Updating..."
                    : `Move to ${statusTitles[nextStatus]}`}
            </button>

        </div>

    ) : (

        <p className="mt-5 text-sm text-slate-500">
            This order has reached a final status. No further status transitions are available.
        </p>

    )}

    {statusError && (
        <p role="alert" className="mt-4 text-sm text-red-600">
            {statusError}
        </p>
    )}

    {statusSuccess && (
        <p role="status" className="mt-4 text-sm text-emerald-700">
            {statusSuccess}
        </p>
    )}

</section>


                        {/* Customer information */}

                        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                            <h2 className="text-lg font-semibold">
                                Customer Information
                            </h2>

                            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">

                                <div>
                                    <p className="text-xs text-slate-400">
                                        Customer Name
                                    </p>

                                    <p className="mt-1 font-medium">
                                        {order.customer_name}
                                    </p>
                                </div>


                                <div>
                                    <p className="text-xs text-slate-400">
                                        Email Address
                                    </p>

                                    <p className="mt-1 break-all font-medium">
                                        {order.customer_email}
                                    </p>
                                </div>

                            </div>

                        </section>


                        {/* Purchased items */}

                        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                            <h2 className="text-lg font-semibold">
                                Purchased Items
                            </h2>

                            <div className="mt-5 overflow-x-auto">

                                <table className="w-full min-w-[650px] text-left text-sm">

                                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3">Product</th>
                                            <th className="px-4 py-3">SKU</th>
                                            <th className="px-4 py-3">Quantity</th>
                                            <th className="px-4 py-3">Unit Price</th>
                                            <th className="px-4 py-3">Total</th>
                                            <th className="px-4 py-3">Item Status</th>
                                        </tr>
                                    </thead>


                                    <tbody className="divide-y divide-slate-100">

                                        {order.items.map((item) => (

                                            <tr key={item.id}>

                                                <td className="px-4 py-4">
                                                    <p className="font-medium text-slate-800">
                                                        {item.product_name}
                                                    </p>

                                                    <p className="mt-1 text-xs text-slate-500">
                                                        {item.variant_name}
                                                    </p>
                                                </td>


                                                <td className="px-4 py-4 text-slate-500">
                                                    {item.sku}
                                                </td>


                                                <td className="px-4 py-4">
                                                    {item.quantity}
                                                </td>


                                                <td className="whitespace-nowrap px-4 py-4">
                                                    {formatPrice(item.unit_price)}
                                                </td>


                                                <td className="whitespace-nowrap px-4 py-4 font-semibold">
                                                    {formatPrice(item.line_total)}
                                                </td>


                                                <td className="px-4 py-4">
                                                    <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(item.status)}`}>
                                                        {formatStatus(item.status)}
                                                    </span>
                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        </section>


{/* Return receipt and inspection */}

{order.items.some(
    (item) => item.status === "return_approved"
) && (

    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

        <h2 className="text-lg font-semibold">
            Return Receipt & Inspection
        </h2>

        <p className="mt-1 text-sm text-slate-500">
            Record the physical receipt and condition of approved returns.
        </p>

        {receiptSuccess && (
            <p
                role="status"
                className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
            >
                {receiptSuccess}
            </p>
        )}

        <div className="mt-6 space-y-5">

            {order.items
                .filter((item) => item.status === "return_approved")
                .map((item) => (

                    <article
                        key={item.id}
                        className="rounded-lg border border-slate-200 p-5"
                    >

                        <div>
                            <h3 className="font-semibold text-slate-800">
                                {item.product_name}
                            </h3>

                            <p className="mt-1 text-sm text-slate-500">
                                {item.variant_name} · SKU: {item.sku}
                            </p>
                        </div>

                        {receiptItemId === item.id ? (

                            <form
                                onSubmit={handleReceiveReturn}
                                className="mt-5 space-y-4"
                            >

                                <div>
                                    <p className="mb-3 text-sm font-medium text-slate-700">
                                        Inspection result
                                    </p>

                                    <div className="flex flex-wrap gap-5">

                                        <label className="flex items-center gap-2 text-sm text-slate-700">
                                            <input
                                                type="radio"
                                                name={`resalable-${item.id}`}
                                                value="yes"
                                                checked={receiptResalable === "yes"}
                                                onChange={(e) => setReceiptResalable(e.target.value)}
                                                required
                                            />
                                            Resalable
                                        </label>

                                        <label className="flex items-center gap-2 text-sm text-slate-700">
                                            <input
                                                type="radio"
                                                name={`resalable-${item.id}`}
                                                value="no"
                                                checked={receiptResalable === "no"}
                                                onChange={(e) => setReceiptResalable(e.target.value)}
                                            />
                                            Not resalable
                                        </label>

                                    </div>
                                </div>


                                <div>
                                    <label
                                        htmlFor={`inspection-note-${item.id}`}
                                        className="mb-2 block text-sm font-medium text-slate-700"
                                    >
                                        Inspection Notes
                                    </label>

                                    <textarea
                                        id={`inspection-note-${item.id}`}
                                        value={inspectionNote}
                                        onChange={(e) => setInspectionNote(e.target.value)}
                                        required
                                        maxLength={1000}
                                        rows={3}
                                        placeholder="Describe the returned product's condition..."
                                        className="w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
                                    />

                                    <p className="mt-1 text-xs text-slate-400">
                                        Maximum 1000 characters.
                                    </p>
                                </div>


                                {receiptError && (
                                    <p role="alert" className="text-sm text-red-600">
                                        {receiptError}
                                    </p>
                                )}


                                <div className="flex flex-wrap gap-3">

                                    <button
                                        type="submit"
                                        disabled={
                                            receiptLoading ||
                                            receiptResalable === "" ||
                                            !inspectionNote.trim()
                                        }
                                        className="rounded-lg bg-[#111C2E] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        {receiptLoading
                                            ? "Recording..."
                                            : "Confirm Receipt & Inspection"}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={receiptLoading}
                                        onClick={() => {
                                            setReceiptItemId(null);
                                            setReceiptResalable("");
                                            setInspectionNote("");
                                            setReceiptError("");
                                        }}
                                        className="rounded-lg border border-slate-200 px-5 py-3 text-sm text-slate-600 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>

                                </div>

                            </form>

                        ) : (

                            <button
                                type="button"
                                onClick={() => {
                                    setReceiptItemId(item.id);
                                    setReceiptResalable("");
                                    setInspectionNote("");
                                    setReceiptError("");
                                    setReceiptSuccess("");
                                }}
                                className="mt-5 rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                            >
                                Record Receipt & Inspect
                            </button>

                        )}

                    </article>

                ))}

        </div>

    </section>

)}


{/* Refund processing */}

{refundSuccess && (
    <p
        role="status"
        className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
    >
        {refundSuccess}
    </p>
)}

{order.items.some(
    (item) => item.status === "returned" && !item.refund_processed_at
) && (

    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

        <h2 className="text-lg font-semibold">
            Refund Processing
        </h2>

        <p className="mt-1 text-sm text-slate-500">
            Process refunds for returned and inspected products.
        </p>

        <div className="mt-6 space-y-5">

            {order.items
                .filter(
                    (item) =>
                        item.status === "returned" &&
                        !item.refund_processed_at
                )
                .map((item) => (

                    <article
                        key={item.id}
                        className="rounded-lg border border-slate-200 p-5"
                    >

                        <h3 className="font-semibold text-slate-800">
                            {item.product_name}
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                            {item.variant_name}
                        </p>

                        <p className="mt-2 text-sm text-slate-600">
                            Maximum refundable value: {formatPrice(item.line_total)}
                        </p>

                        {refundItemId === item.id ? (

                            <form
                                onSubmit={handleProcessRefund}
                                className="mt-5 space-y-4"
                            >

                                <div>
                                    <label
                                        htmlFor={`refund-method-${item.id}`}
                                        className="mb-2 block text-sm font-medium text-slate-700"
                                    >
                                        Refund Method
                                    </label>

                                    <select
                                        id={`refund-method-${item.id}`}
                                        value={refundMethod}
                                        onChange={(e) => {
                                            setRefundMethod(e.target.value);
                                            setRefundReference("");
                                        }}
                                        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm"
                                    >
                                        <option value="wallet">
                                            LensMarket Wallet
                                        </option>

                                        <option value="direct">
                                            Direct Bank / UPI Transfer
                                        </option>
                                    </select>
                                </div>


                                <div>
                                    <label
                                        htmlFor={`refund-amount-${item.id}`}
                                        className="mb-2 block text-sm font-medium text-slate-700"
                                    >
                                        Refund Amount (₹)
                                    </label>

                                    <input
                                        id={`refund-amount-${item.id}`}
                                        type="number"
                                        min="0.01"
                                        max={item.line_total}
                                        step="0.01"
                                        required
                                        value={refundAmount}
                                        onChange={(e) => setRefundAmount(e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
                                    />
                                </div>


                                {refundMethod === "direct" && (
                                    <div>
                                        <label
                                            htmlFor={`refund-reference-${item.id}`}
                                            className="mb-2 block text-sm font-medium text-slate-700"
                                        >
                                            Bank / UPI Transaction Reference
                                        </label>

                                        <input
                                            id={`refund-reference-${item.id}`}
                                            type="text"
                                            maxLength={100}
                                            required
                                            value={refundReference}
                                            onChange={(e) => setRefundReference(e.target.value)}
                                            placeholder="Enter transaction reference..."
                                            className="w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
                                        />

                                        <p className="mt-1 text-xs text-slate-500">
                                            Complete the external transfer before recording its reference here.
                                        </p>
                                    </div>
                                )}


                                {refundMethod === "wallet" && (
                                    <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-700">
                                        The customer's LensMarket Wallet will be credited when the refund is processed.
                                    </p>
                                )}


                                {refundError && (
                                    <p role="alert" className="text-sm text-red-600">
                                        {refundError}
                                    </p>
                                )}


                                <div className="flex flex-wrap gap-3">

                                    <button
                                        type="submit"
                                        disabled={
                                            refundLoading ||
                                            !refundAmount ||
                                            Number(refundAmount) <= 0 ||
                                            (
                                                refundMethod === "direct" &&
                                                !refundReference.trim()
                                            )
                                        }
                                        className="rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                                    >
                                        {refundLoading
                                            ? "Processing..."
                                            : "Confirm Refund"}
                                    </button>


                                    <button
                                        type="button"
                                        disabled={refundLoading}
                                        onClick={() => {
                                            setRefundItemId(null);
                                            setRefundAmount("");
                                            setRefundReference("");
                                            setRefundError("");
                                        }}
                                        className="rounded-lg border border-slate-200 px-5 py-3 text-sm text-slate-600 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>

                                </div>

                            </form>

                        ) : (

                            <button
                                type="button"
                                onClick={() => {
                                    setRefundItemId(item.id);
                                    setRefundAmount(String(item.line_total));
                                    setRefundMethod("wallet");
                                    setRefundReference("");
                                    setRefundError("");
                                    setRefundSuccess("");
                                }}
                                className="mt-5 rounded-lg border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                            >
                                Process Refund
                            </button>

                        )}

                    </article>

                ))}

        </div>

    </section>
)}



                        {/* Payment information */}

                        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                            <h2 className="text-lg font-semibold">
                                Payment Information
                            </h2>

                            <div className="mt-5 space-y-4 text-sm">

                                <div className="flex justify-between gap-4">
                                    <span className="text-slate-500">
                                        Payment Method
                                    </span>

                                    <span className="font-medium">
                                        {paymentMethodLabel(order.payment_method)}
                                    </span>
                                </div>


                                <div className="flex justify-between gap-4">
                                    <span className="text-slate-500">
                                        Payment Status
                                    </span>

                                    <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(order.payment_status)}`}>
                                        {formatStatus(order.payment_status)}
                                    </span>
                                </div>


                                <div className="flex justify-between gap-4">
                                    <span className="text-slate-500">
                                        Subtotal
                                    </span>

                                    <span>{formatPrice(order.subtotal)}</span>
                                </div>


                                <div className="flex justify-between gap-4">
                                    <span className="text-slate-500">
                                        Discount
                                    </span>

                                    <span>{formatPrice(order.discount_amount)}</span>
                                </div>


                                <div className="flex justify-between gap-4">
                                    <span className="text-slate-500">
                                        Shipping
                                    </span>

                                    <span>{formatPrice(order.shipping_fee)}</span>
                                </div>


                                <div className="flex justify-between gap-4 border-t border-slate-200 pt-4 text-lg font-bold">
                                    <span>Order Total</span>

                                    <span>{formatPrice(order.total_amount)}</span>
                                </div>

                            </div>

                        </section>


                        {/* Delivery address */}

                        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                            <h2 className="text-lg font-semibold">
                                Delivery Address
                            </h2>

                            <div className="mt-5 text-sm leading-relaxed text-slate-600">

                                <p className="font-semibold text-slate-900">
                                    {order.recipient_name}
                                </p>

                                <p>{order.phone}</p>

                                <p className="mt-3">
                                    {order.address_line1}
                                </p>

                                {order.address_line2 && (
                                    <p>{order.address_line2}</p>
                                )}

                                {order.area && <p>{order.area}</p>}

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


                        {/* Status history */}

                        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                            <h2 className="text-lg font-semibold">
                                Order Status History
                            </h2>

                            {order.status_history?.length > 0 ? (

                                <div className="mt-6 space-y-6">

                                    {order.status_history.map((event, index) => {

                                        const isLatest =
                                            index === order.status_history.length - 1;

                                        return (
                                            <div
                                                key={event.id}
                                                className="flex gap-4"
                                            >

                                                <div className="flex flex-col items-center">

                                                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm ${
                                                        isLatest
                                                            ? "border-blue-500 bg-blue-500 text-white"
                                                            : "border-slate-200 bg-slate-50 text-slate-500"
                                                    }`}>
                                                        {isLatest ? "✓" : index + 1}
                                                    </div>

                                                    {index !== order.status_history.length - 1 && (
                                                        <div className="mt-2 min-h-8 w-px flex-1 bg-slate-200" />
                                                    )}

                                                </div>


                                                <div className="pb-3">

                                                    <h3 className="font-semibold text-slate-800">
                                                        {statusTitles[event.status] || formatStatus(event.status)}
                                                    </h3>

                                                    {event.note && (
                                                        <p className="mt-1 text-sm text-slate-500">
                                                            {event.note}
                                                        </p>
                                                    )}

                                                    <p className="mt-2 text-xs text-slate-400">
                                                        {formatDate(event.created_at)}
                                                    </p>

                                                </div>

                                            </div>
                                        );
                                    })}

                                </div>

                            ) : (

                                <p className="mt-5 text-sm text-slate-500">
                                    No recorded status history is available for this order.
                                </p>

                            )}

                        </section>

                    </>

                )}

            </div>

        </AdminLayout>
    );
}
