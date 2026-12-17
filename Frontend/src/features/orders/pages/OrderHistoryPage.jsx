
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import SiteHeader from "../../home/components/SiteHeader";
import { getCustomerOrders } from "../services/orderService";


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


const getStatusStyle = (value) => {
    const styles = {
        pending: "bg-amber-400/15 text-amber-300 border-amber-400/30",
        confirmed: "bg-blue-400/15 text-blue-300 border-blue-400/30",
        shipped: "bg-sky-400/15 text-sky-300 border-sky-400/30",
        out_for_delivery: "bg-purple-400/15 text-purple-300 border-purple-400/30",
        delivered: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
        cancelled: "bg-red-400/15 text-red-300 border-red-400/30",
    };

    return styles[value] || "bg-white/10 text-white/60 border-white/10";
};


const formatStatus = (value) => {
    return value.replaceAll("_", " ");
};


export default function OrderHistoryPage() {
    const { apiFetch } = useAuth();

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");


    useEffect(() => {
        let cancelled = false;

        const loadOrders = async () => {
            try {
                const result = await getCustomerOrders(apiFetch);

                if (!cancelled) {
                    setOrders(result);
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

        loadOrders();

        return () => {
            cancelled = true;
        };
    }, [apiFetch]);


    return (
        <>
            <SiteHeader />

            <main className="min-h-screen bg-[#0D1420] px-6 py-12 text-[#f5f5f4]">

                <div className="mx-auto max-w-6xl">

                    <p className="text-xs uppercase tracking-[0.2em] text-sky-400">
                        Your purchases
                    </p>

                    <h1 className="mt-3 text-4xl font-light">
                        My Orders
                    </h1>

                    <p className="mt-2 text-sm text-white/50">
                        View your purchases and follow their progress.
                    </p>


                    {/* Loading */}

                    {loading && (
                        <p className="mt-10 text-sm text-white/60">
                            Loading your orders...
                        </p>
                    )}


                    {/* Error */}

                    {error && (
                        <p
                            role="alert"
                            className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
                        >
                            {error}
                        </p>
                    )}


                    {/* Empty state */}

                    {!loading && !error && orders.length === 0 && (
                        <section className="mt-12 rounded-2xl border border-white/10 bg-white/5 px-6 py-16 text-center">

                            <div className="text-4xl text-white/30">
                                ◇
                            </div>

                            <h2 className="mt-5 text-2xl font-medium">
                                No orders yet.
                            </h2>

                            <p className="mt-3 text-sm text-white/50">
                                Your next great shot starts with the right equipment.
                            </p>

                            <Link
                                to="/products"
                                className="mt-8 inline-block rounded-lg bg-[#3B72B5] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4a82c6]"
                            >
                                Explore Products
                            </Link>

                        </section>
                    )}


                    {/* Order list */}

                    {!loading && !error && orders.length > 0 && (
                        <section className="mt-10 space-y-5">

                            {orders.map((order) => (

                                <article
                                    key={order.id}
                                    className="rounded-xl border border-white/10 bg-[#14213a] p-5 sm:p-6"
                                >

                                    {/* Order header */}

                                    <div className="flex flex-wrap items-start justify-between gap-4">

                                        <div>

                                            <p className="text-xs text-white/40">
                                                Order Number
                                            </p>

                                            <h2 className="mt-1 break-all font-semibold">
                                                {order.order_number}
                                            </h2>

                                            <p className="mt-2 text-xs text-white/50">
                                                Placed on {formatDate(order.created_at)}
                                            </p>

                                        </div>


                                        <span
                                            className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize ${getStatusStyle(order.status)}`}
                                        >
                                            {formatStatus(order.status)}
                                        </span>

                                    </div>


                                    {/* Order products */}

                                    <div className="mt-6 border-t border-white/10 pt-5">

                                        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">
                                            Items
                                        </p>

                                        <div className="space-y-4">

                                            {order.items.map((item) => (

                                                <div
                                                    key={item.id}
                                                    className="flex flex-wrap items-center justify-between gap-3"
                                                >

                                                    <div>

                                                        <h3 className="text-sm font-medium">
                                                            {item.product_name}
                                                        </h3>

                                                        <p className="mt-1 text-xs text-white/50">
                                                            {item.variant_name}
                                                        </p>

                                                        <p className="mt-1 text-xs text-white/50">
                                                            Quantity: {item.quantity}
                                                        </p>

                                                    </div>


                                                    <p className="text-sm font-semibold">
                                                        {formatPrice(item.line_total)}
                                                    </p>

                                                </div>

                                            ))}

                                        </div>

                                    </div>


                                    {/* Payment and total */}

                                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">

                                        <div className="space-y-2 text-xs">

                                            <p className="text-white/60">
                                                Payment Method:{" "}
                                                <span className="text-white">
                                                    {order.payment_method === "cod"
                                                        ? "Cash on Delivery"
                                                        : order.payment_method === "wallet"
                                                          ? "LensMarket Wallet"
                                                          : "Online Payment"}
                                                </span>
                                            </p>

                                            <p className="text-white/60">
                                                Payment Status:{" "}
                                                <span className="capitalize text-white">
                                                    {formatStatus(order.payment_status)}
                                                </span>
                                            </p>

                                        </div>


                                        <div className="text-right">

                                            <p className="text-xs text-white/50">
                                                Order Total
                                            </p>

                                            <p className="mt-1 text-xl font-semibold">
                                                {formatPrice(order.total_amount)}
                                            </p>

                                        </div>

                                    </div>


                                    {/* Order details link */}

                                    <div className="mt-6 border-t border-white/10 pt-4">

                                        <Link
                                            to={`/orders/${order.id}`}
                                            className="inline-flex items-center gap-2 text-sm font-semibold text-sky-300 transition hover:text-white"
                                        >
                                            View Order Details
                                            <span aria-hidden="true">
                                                →
                                            </span>
                                        </Link>

                                    </div>

                                </article>

                            ))}

                        </section>
                    )}

                </div>

            </main>
        </>
    );
}
