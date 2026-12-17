
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { useCart } from "../../../context/useCart";

import SiteHeader from "../../home/components/SiteHeader";

import { getCustomerAddresses } from "../../profile/services/addressService";
import { getWalletOverview } from "../../wallet/services/walletService";

import {
    getCheckoutPreview,
    placeCustomerOrder,
} from "../services/checkoutService";


const formatPrice = (value) => {
    return Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
    });
};


export default function CheckoutPage() {
    const { apiFetch } = useAuth();
    const { refreshCart } = useCart();

    // Address states
    const [addresses, setAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Checkout preview states
    const [checkoutPreview, setCheckoutPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(true);
    const [previewError, setPreviewError] = useState("");

    // Wallet states
    const [walletOverview, setWalletOverview] = useState(null);
    const [walletLoading, setWalletLoading] = useState(true);
    const [walletError, setWalletError] = useState("");

    // Payment method
    const [paymentMethod, setPaymentMethod] = useState("cod");

    // Order placement states
    const [placingOrder, setPlacingOrder] = useState(false);
    const [placeOrderError, setPlaceOrderError] = useState("");
    const [placedOrder, setPlacedOrder] = useState(null);
    const [cartRefreshWarning, setCartRefreshWarning] = useState("");


    // Load saved addresses
    useEffect(() => {
        let cancelled = false;

        const loadAddresses = async () => {
            try {
                const result = await getCustomerAddresses(apiFetch);

                if (cancelled) return;

                setAddresses(result);

                // Prefer the customer's default address.
                const defaultAddress =
                    result.find((address) => address.is_default) ||
                    result[0];

                if (defaultAddress) {
                    setSelectedAddressId(String(defaultAddress.id));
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

        loadAddresses();

        return () => {
            cancelled = true;
        };
    }, [apiFetch]);


    // Load checkout preview
    useEffect(() => {
        let cancelled = false;

        const loadCheckoutPreview = async () => {
            try {
                const result = await getCheckoutPreview(apiFetch);

                if (!cancelled) {
                    setCheckoutPreview(result);
                }
            } catch (err) {
                if (!cancelled) {
                    setPreviewError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setPreviewLoading(false);
                }
            }
        };

        loadCheckoutPreview();

        return () => {
            cancelled = true;
        };
    }, [apiFetch]);


    // Load wallet balance
    useEffect(() => {
        let cancelled = false;

        const loadWallet = async () => {
            try {
                const result = await getWalletOverview(apiFetch);

                if (!cancelled) {
                    setWalletOverview(result);
                }
            } catch (err) {
                if (!cancelled) {
                    setWalletError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setWalletLoading(false);
                }
            }
        };

        loadWallet();

        return () => {
            cancelled = true;
        };
    }, [apiFetch]);


    // Selected address
    const selectedAddress = addresses.find(
        (address) => String(address.id) === selectedAddressId
    );


    // Order total
    const orderTotal = Number(
        checkoutPreview?.cart?.subtotal ?? 0
    );


    // Wallet balance
    const walletBalance = Number(
        walletOverview?.balance ?? 0
    );


    // Verify checkout availability
    const checkoutReady =
        !previewLoading &&
        !previewError &&
        checkoutPreview?.can_checkout === true;


    // Verify wallet eligibility
    const walletCanCoverOrder =
        checkoutReady &&
        !walletLoading &&
        !walletError &&
        walletOverview !== null &&
        walletBalance >= orderTotal;


    // Verify whether the customer can place the order
    const canPlaceOrder =
        checkoutReady &&
        !loading &&
        !error &&
        Boolean(selectedAddress) &&
        (
            paymentMethod === "cod" ||
            (paymentMethod === "wallet" && walletCanCoverOrder)
        );


    // Place order
    const handlePlaceOrder = async () => {
        if (!canPlaceOrder || placingOrder) {
            return;
        }

        setPlacingOrder(true);
        setPlaceOrderError("");
        setCartRefreshWarning("");

        try {
            const result = await placeCustomerOrder(
                apiFetch,
                Number(selectedAddressId),
                paymentMethod
            );

            // Store the successful order response.
            setPlacedOrder(result);

            // The backend has already cleared the cart.
            // Refresh the shared cart context.
            try {
                await refreshCart();
            } catch {
                setCartRefreshWarning(
                    "Your order was placed, but the cart could not refresh. Please reload the page."
                );
            }

        } catch (err) {
            setPlaceOrderError(err.message);

        } finally {
            setPlacingOrder(false);
        }
    };


    return (
        <>
            <SiteHeader />

            <main className="min-h-screen bg-[#0D1420] px-6 py-12 text-[#f5f5f4]">

                <div className="mx-auto max-w-6xl">

                    {/* Page heading */}

                    <p className="text-xs uppercase tracking-[0.2em] text-sky-400">
                        Almost yours
                    </p>

                    <h1 className="mt-3 text-4xl font-light">
                        Checkout
                    </h1>

                    <p className="mt-2 text-sm text-white/50">
                        Review your order and delivery details.
                    </p>


                    {/* Order confirmation */}

                    {placedOrder && (
                        <section className="mt-10 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-8">

                            <div className="flex items-center gap-3">

                                <span className="text-3xl text-emerald-400">
                                    ✓
                                </span>

                                <h2 className="text-2xl font-semibold text-emerald-300">
                                    Order placed successfully!
                                </h2>

                            </div>

                            <p className="mt-4 text-sm text-white/70">
                                Thank you for shopping with LensMarket.
                            </p>


                            <div className="mt-6 space-y-3 border-t border-white/10 pt-5">

                                <p className="text-sm text-white/60">
                                    Order Number
                                </p>

                                <p className="font-semibold">
                                    {placedOrder.order_number}
                                </p>


                                <div className="flex justify-between text-sm">

                                    <span className="text-white/60">
                                        Payment Method
                                    </span>

                                    <span>
                                        {placedOrder.payment_method === "cod"
                                            ? "Cash on Delivery"
                                            : "LensMarket Wallet"}
                                    </span>

                                </div>


                                <div className="flex justify-between text-sm">

                                    <span className="text-white/60">
                                        Payment Status
                                    </span>

                                    <span className="capitalize">
                                        {placedOrder.payment_status}
                                    </span>

                                </div>


                                <div className="flex justify-between text-lg font-semibold">

                                    <span>
                                        Order Total
                                    </span>

                                    <span>
                                        {formatPrice(placedOrder.total_amount)}
                                    </span>

                                </div>

                            </div>


                            {cartRefreshWarning && (
                                <p className="mt-4 text-sm text-amber-300">
                                    {cartRefreshWarning}
                                </p>
                            )}


                            <Link
                                to="/store"
                                className="mt-7 inline-block rounded-lg bg-[#3B72B5] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4a82c6]"
                            >
                                Continue Shopping
                            </Link>

                        </section>
                    )}


                    {/* Checkout form - hidden after successful order */}

                    {!placedOrder && (
                        <>

                            {/* 1. DELIVERY ADDRESS */}

                            <section className="mt-12">

                                <div className="flex flex-wrap items-center justify-between gap-3">

                                    <h2 className="text-xl font-semibold">
                                        Delivery Address
                                    </h2>

                                    <Link
                                        to="/account"
                                        className="text-sm text-sky-300 hover:text-sky-200"
                                    >
                                        Manage Addresses
                                    </Link>

                                </div>


                                {loading && (
                                    <p className="mt-6 text-sm text-white/60">
                                        Loading saved addresses...
                                    </p>
                                )}


                                {error && (
                                    <p
                                        role="alert"
                                        className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
                                    >
                                        {error}
                                    </p>
                                )}


                                {!loading && !error && addresses.length === 0 && (
                                    <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-8 text-center">

                                        <h3 className="text-lg font-medium">
                                            No delivery addresses found.
                                        </h3>

                                        <p className="mt-2 text-sm text-white/50">
                                            Add an address before proceeding with checkout.
                                        </p>

                                        <Link
                                            to="/account"
                                            className="mt-5 inline-block rounded-lg bg-[#3B72B5] px-5 py-3 text-sm font-semibold text-white"
                                        >
                                            Add an Address
                                        </Link>

                                    </div>
                                )}


                                {!loading && addresses.length > 0 && (
                                    <div className="mt-6 grid gap-4 md:grid-cols-2">

                                        {addresses.map((address) => (

                                            <label
                                                key={address.id}
                                                className={`cursor-pointer rounded-xl border p-5 transition ${
                                                    selectedAddressId === String(address.id)
                                                        ? "border-sky-400 bg-sky-400/10"
                                                        : "border-white/10 bg-[#14213a] hover:border-white/30"
                                                }`}
                                            >

                                                <div className="flex items-start gap-3">

                                                    <input
                                                        type="radio"
                                                        name="delivery-address"
                                                        value={address.id}
                                                        checked={
                                                            selectedAddressId === String(address.id)
                                                        }
                                                        onChange={(e) => {
                                                            setSelectedAddressId(e.target.value);
                                                            setPlaceOrderError("");
                                                        }}
                                                        className="mt-1 accent-sky-400"
                                                    />


                                                    <div className="min-w-0 flex-1">

                                                        <div className="flex flex-wrap items-center gap-2">

                                                            <h3 className="font-semibold capitalize">
                                                                {address.label}
                                                            </h3>

                                                            {address.is_default && (
                                                                <span className="rounded-full bg-sky-400/15 px-2 py-1 text-[10px] font-semibold uppercase text-sky-300">
                                                                    Default
                                                                </span>
                                                            )}

                                                        </div>


                                                        <p className="mt-3 text-sm font-medium">
                                                            {address.recipient_name}
                                                        </p>

                                                        <p className="mt-1 text-sm text-white/60">
                                                            {address.phone}
                                                        </p>


                                                        <p className="mt-3 text-sm leading-relaxed text-white/70">

                                                            {address.address_line1}

                                                            {address.address_line2 &&
                                                                `, ${address.address_line2}`}

                                                            {address.landmark &&
                                                                `, ${address.landmark}`}

                                                        </p>


                                                        <p className="mt-1 text-sm text-white/60">

                                                            {address.area && `${address.area}, `}

                                                            {address.city}

                                                            {address.district &&
                                                                `, ${address.district}`}

                                                        </p>


                                                        <p className="text-sm text-white/60">
                                                            {address.state} - {address.postal_code}
                                                        </p>

                                                        <p className="text-sm text-white/60">
                                                            {address.country}
                                                        </p>

                                                    </div>

                                                </div>

                                            </label>

                                        ))}

                                    </div>
                                )}

                            </section>


                            {/* 2. ORDER SUMMARY */}

                            <section className="mt-12">

                                <h2 className="text-xl font-semibold">
                                    Order Summary
                                </h2>


                                {previewLoading && (
                                    <p className="mt-6 text-sm text-white/60">
                                        Checking your order...
                                    </p>
                                )}


                                {previewError && (
                                    <p
                                        role="alert"
                                        className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
                                    >
                                        {previewError}
                                    </p>
                                )}


                                {!previewLoading && checkoutPreview && (
                                    <div className="mt-6 rounded-xl border border-white/10 bg-[#14213a] p-6">

                                        {/* Checkout issues */}

                                        {checkoutPreview.issues.length > 0 && (
                                            <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4">

                                                <h3 className="font-semibold text-red-300">
                                                    Please resolve these issues:
                                                </h3>

                                                <ul className="mt-2 space-y-2 text-sm text-red-200">

                                                    {checkoutPreview.issues.map((issue, index) => (
                                                        <li key={`${issue.code}-${index}`}>
                                                            {issue.message}
                                                        </li>
                                                    ))}

                                                </ul>

                                            </div>
                                        )}


                                        {/* Products */}

                                        <div className="space-y-4">

                                            {checkoutPreview.cart.items.map((item) => (

                                                <div
                                                    key={item.id}
                                                    className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4"
                                                >

                                                    <div>

                                                        <h3 className="font-medium">
                                                            {item.product_name}
                                                        </h3>

                                                        <p className="mt-1 text-sm text-white/50">
                                                            {item.variant_name}
                                                        </p>

                                                        <p className="mt-1 text-sm text-white/50">
                                                            Quantity: {item.quantity}
                                                        </p>

                                                    </div>


                                                    <p className="font-semibold">
                                                        {formatPrice(item.line_total)}
                                                    </p>

                                                </div>

                                            ))}

                                        </div>


                                        {/* Subtotal */}

                                        <div className="mt-6 flex justify-between text-lg font-semibold">

                                            <span>
                                                Subtotal
                                            </span>

                                            <span>
                                                {formatPrice(checkoutPreview.cart.subtotal)}
                                            </span>

                                        </div>


                                        {!checkoutPreview.can_checkout && (
                                            <p className="mt-4 text-sm text-red-300">
                                                Checkout is unavailable until the above issues are resolved.
                                            </p>
                                        )}


                                        {checkoutPreview.can_checkout && (
                                            <p className="mt-4 text-sm text-emerald-300">
                                                Your products are currently available for checkout.
                                            </p>
                                        )}

                                    </div>
                                )}

                            </section>


                            {/* 3. PAYMENT METHOD */}

                            <section className="mt-12">

                                <h2 className="text-xl font-semibold">
                                    Payment Method
                                </h2>


                                <div className="mt-6 space-y-4">

                                    {/* Cash on Delivery */}

                                    <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-white/10 bg-[#14213a] p-5">

                                        <input
                                            type="radio"
                                            name="payment-method"
                                            value="cod"
                                            checked={paymentMethod === "cod"}
                                            onChange={(e) => {
                                                setPaymentMethod(e.target.value);
                                                setPlaceOrderError("");
                                            }}
                                            className="mt-1 accent-sky-400"
                                        />


                                        <div>

                                            <h3 className="font-semibold">
                                                Cash on Delivery
                                            </h3>

                                            <p className="mt-1 text-sm text-white/50">
                                                Pay when your order arrives.
                                            </p>

                                        </div>

                                    </label>


                                    {/* LensMarket Wallet */}

                                    <label
                                        className={`flex items-start gap-4 rounded-xl border p-5 ${
                                            walletCanCoverOrder
                                                ? "cursor-pointer border-white/10 bg-[#14213a] hover:border-white/30"
                                                : "cursor-not-allowed border-white/5 bg-white/5 opacity-60"
                                        }`}
                                    >

                                        <input
                                            type="radio"
                                            name="payment-method"
                                            value="wallet"
                                            checked={paymentMethod === "wallet"}
                                            onChange={(e) => {
                                                setPaymentMethod(e.target.value);
                                                setPlaceOrderError("");
                                            }}
                                            disabled={
                                                walletLoading ||
                                                Boolean(walletError) ||
                                                !walletCanCoverOrder
                                            }
                                            className="mt-1 accent-sky-400"
                                        />


                                        <div className="flex-1">

                                            <h3 className="font-semibold">
                                                LensMarket Wallet
                                            </h3>


                                            {walletLoading && (
                                                <p className="mt-1 text-sm text-white/50">
                                                    Checking wallet balance...
                                                </p>
                                            )}


                                            {walletError && (
                                                <p className="mt-1 text-sm text-red-400">
                                                    {walletError}
                                                </p>
                                            )}


                                            {!walletLoading && !walletError && walletOverview && (
                                                <>

                                                    <p className="mt-1 text-sm text-white/60">
                                                        Available balance: {formatPrice(walletBalance)}
                                                    </p>


                                                    {!checkoutReady ? (
                                                        <p className="mt-2 text-xs text-white/50">
                                                            Wallet eligibility will be checked when your cart is ready.
                                                        </p>
                                                        ) : walletCanCoverOrder ? (
                                                            <p className="mt-2 text-xs text-emerald-300">
                                                                Sufficient balance for this order.
                                                            </p>
                                                        ) : (
                                                            <p className="mt-2 text-xs text-red-300">
                                                                Insufficient balance. You need{" "}
                                                            {formatPrice(orderTotal - walletBalance)} more.
                                                            </p>
                                                    )}

                                                </>
                                            )}

                                        </div>

                                    </label>

                                </div>

                            </section>


                            {/* 4. ORDER PLACEMENT */}

                            {placeOrderError && (
                                <p
                                    role="alert"
                                    className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
                                >
                                    {placeOrderError}
                                </p>
                            )}


                            <button
                                type="button"
                                onClick={handlePlaceOrder}
                                disabled={!canPlaceOrder || placingOrder}
                                className="mt-8 w-full rounded-lg bg-[#3B72B5] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#4a82c6] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {placingOrder
                                    ? "Placing Your Order..."
                                    : `Place Order · ${formatPrice(orderTotal)}`}
                            </button>

                        </>
                    )}

                </div>

            </main>
        </>
    );
}
