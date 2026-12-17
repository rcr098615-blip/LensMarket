
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import SiteHeader from "../../home/components/SiteHeader";

import {
    getWalletOverview,
    getWalletTransactions,
} from "../services/walletService";


// const PAGE_SIZE = 10;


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


const purposeLabel = (purpose) => {
    const labels = {
        refund: "Return Refund",
        cancellation_refund: "Order Cancellation Refund",
        order_payment: "Order Payment",
    };

    return labels[purpose] || purpose.replaceAll("_", " ");
};


export default function WalletPage() {
    const { apiFetch } = useAuth();

    const [wallet, setWallet] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [count, setCount] = useState(0);

    const [page, setPage] = useState(1);
    const [hasNext, setHasNext] = useState(false);
    const [hasPrevious, setHasPrevious] = useState(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");


    useEffect(() => {
        let cancelled = false;

        const loadWallet = async () => {
            try {
                setLoading(true);
                setError("");

                const [overview, history] = await Promise.all([
                    getWalletOverview(apiFetch),
                    getWalletTransactions(apiFetch, page),
                ]);

                if (!cancelled) {
                    setWallet(overview);
                    setTransactions(history.results || []);
                    setCount(history.count || 0);
                    setHasNext(Boolean(history.next));
                    setHasPrevious(Boolean(history.previous));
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

        loadWallet();

        return () => {
            cancelled = true;
        };

    }, [apiFetch, page]);


    return (
        <>
            <SiteHeader />

            <main className="min-h-screen bg-[#0D1420] px-6 py-12 text-[#f5f5f4]">

                <div className="mx-auto max-w-6xl">

                    <Link
                        to="/account"
                        className="text-sm text-sky-300 transition hover:text-white"
                    >
                        ← Back to My Account
                    </Link>


                    {/* Page heading */}

                    <div className="mt-8">
                        <p className="text-xs uppercase tracking-[0.2em] text-sky-400">
                            Your finances
                        </p>

                        <h1 className="mt-3 text-4xl font-light">
                            My Wallet
                        </h1>

                        <p className="mt-2 text-sm text-white/50">
                            Manage and track your LensMarket wallet balance.
                        </p>
                    </div>


                    {/* Error */}

                    {error && (
                        <div
                            role="alert"
                            className="mt-8 rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-300"
                        >
                            {error}
                        </div>
                    )}


                    {/* Wallet balance */}

                    <section className="mt-10 rounded-2xl border border-white/10 bg-[#14213a] p-8">

                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/40">
                            Available Balance
                        </p>

                        <h2 className="mt-4 text-4xl font-light text-emerald-300 sm:text-5xl">
                            {loading && !wallet
                                ? "Loading..."
                                : wallet
                                  ? formatPrice(wallet.balance)
                                  : "—"}
                        </h2>

                        <p className="mt-4 text-sm text-white/50">
                            This balance can be used during checkout for eligible purchases.
                        </p>

                    </section>


                    {/* Wallet information */}

                    <div className="mt-6 rounded-xl border border-sky-400/20 bg-sky-400/5 p-5">

                        <h3 className="font-semibold text-sky-300">
                            Your wallet, your money
                        </h3>

                        <p className="mt-2 text-sm leading-relaxed text-white/60">
                            Wallet credits are added through processed refunds
                            and other authorised transactions. Purchases are
                            deducted automatically at checkout. Your balance
                            cannot be manually edited.
                        </p>

                    </div>


                    {/* Transaction history */}

                    <section className="mt-10 overflow-hidden rounded-xl border border-white/10 bg-[#14213a]">

                        <div className="border-b border-white/10 p-6">

                            <h2 className="text-xl font-semibold">
                                Transaction History
                            </h2>

                            <p className="mt-1 text-sm text-white/40">
                                {count} recorded transaction(s)
                            </p>

                        </div>


                        {loading ? (

                            <p className="p-10 text-center text-white/50">
                                Loading transactions...
                            </p>

                        ) : error ? (

                            <p className="p-10 text-center text-white/50">
                                Unable to load transactions.
                            </p>

                        ) : transactions.length === 0 ? (

                            <div className="p-12 text-center">

                                <h3 className="text-lg font-medium">
                                    No transactions yet
                                </h3>

                                <p className="mt-2 text-sm text-white/50">
                                    Your wallet credits and purchases will appear here.
                                </p>

                            </div>

                        ) : (

                            <div className="divide-y divide-white/10">

                                {transactions.map((transaction) => {

                                    const isCredit =
                                        transaction.transaction_type === "credit";

                                    return (
                                        <article
                                            key={transaction.id}
                                            className="flex flex-wrap items-center justify-between gap-4 p-6 transition hover:bg-white/[0.02]"
                                        >

                                            <div className="flex min-w-0 items-start gap-4">

                                                <div
                                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-semibold ${
                                                        isCredit
                                                            ? "bg-emerald-400/10 text-emerald-300"
                                                            : "bg-red-400/10 text-red-300"
                                                    }`}
                                                >
                                                    {isCredit ? "+" : "−"}
                                                </div>


                                                <div className="min-w-0">

                                                    <h3 className="font-semibold">
                                                        {purposeLabel(transaction.purpose)}
                                                    </h3>

                                                    <p className="mt-1 text-xs text-white/40">
                                                        {formatDate(transaction.created_at)}
                                                    </p>

                                                    <p className="mt-2 break-all text-xs text-white/40">
                                                        Reference: {transaction.reference}
                                                    </p>

                                                    {transaction.order && (
                                                        <Link
                                                            to={`/orders/${transaction.order}`}
                                                            className="mt-2 inline-block text-xs text-sky-300 hover:text-white"
                                                        >
                                                            View Order
                                                        </Link>
                                                    )}

                                                </div>

                                            </div>


                                            <div className="text-right">

                                                <p
                                                    className={`text-lg font-semibold ${
                                                        isCredit
                                                            ? "text-emerald-300"
                                                            : "text-red-300"
                                                    }`}
                                                >
                                                    {isCredit ? "+" : "−"}
                                                    {formatPrice(transaction.amount)}
                                                </p>

                                                <p className="mt-1 text-xs capitalize text-white/40">
                                                    {transaction.transaction_type}
                                                </p>

                                            </div>

                                        </article>
                                    );
                                })}

                            </div>

                        )}


                        {/* Pagination */}

                        <div className="flex items-center justify-between border-t border-white/10 px-6 py-5">

                            <p className="text-sm text-white/40">
                                Page {page}
                            </p>

                            <div className="flex gap-3">

                                <button
                                    type="button"
                                    disabled={!hasPrevious || loading}
                                    onClick={() => setPage((previous) => previous - 1)}
                                    className="rounded-lg border border-white/15 px-4 py-2 text-sm text-white/70 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                    Previous
                                </button>

                                <button
                                    type="button"
                                    disabled={!hasNext || loading}
                                    onClick={() => setPage((previous) => previous + 1)}
                                    className="rounded-lg border border-white/15 px-4 py-2 text-sm text-white/70 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                    Next
                                </button>

                            </div>

                        </div>

                    </section>

                </div>

            </main>
        </>
    );
}
