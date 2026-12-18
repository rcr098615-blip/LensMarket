import { useState } from "react";
import { Link } from "react-router-dom";

import { useCart } from "../../../context/useCart";
import SiteHeader from "../../home/components/SiteHeader";
const formatPrice = (value) => {
    return Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
    });
};


export default function CartPage() {

   
    const {
    cart,
    cartLoading,
    cartError,
    updateItem,
    removeItem,
    } = useCart();

    const [workingItemId, setWorkingItemId] = useState(null);
    const [actionError, setActionError] = useState("");


    // Update the quantity of a cart item.
    const handleQuantityChange = async (item, newQuantity) => {

    if (newQuantity < 1 || newQuantity > item.stock) {
        return;
    }

    try {
        setWorkingItemId(item.id);
        setActionError("");

        await updateItem(item.id, newQuantity);

    } catch (err) {
        setActionError(err.message);

    } finally {
        setWorkingItemId(null);
    }
};


    // Remove a cart item.
    const handleRemoveItem = async (itemId) => {

    try {
        setWorkingItemId(itemId);
        setActionError("");

        await removeItem(itemId);

    } catch (err) {
        setActionError(err.message);

    } finally {
        setWorkingItemId(null);
    }
};


    return (
        <>
            <SiteHeader />

            <main className="min-h-screen bg-[#0D1420] px-6 py-12 text-[#f5f5f4]">

                <div className="mx-auto max-w-6xl">

                    <p className="text-xs uppercase tracking-[0.2em] text-sky-400">
                        Your selection
                    </p>

                    <h1 className="mt-3 text-4xl font-light">
                        Shopping Cart
                    </h1>

                    <p className="mt-2 text-sm text-white/50">
                        Review your equipment before checkout.
                    </p>


                    {cartLoading && (
                        <p className="mt-10 text-white/60">
                            Loading your cart...
                        </p>
                    )}


                    {(cartError || actionError) && (
    <p
        role="alert"
        className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
    >
        {actionError || cartError}
    </p>
)}

                    {!cartLoading && cart && (
                        cart.items.length === 0 ? (

                            <section className="mt-12 rounded-2xl border border-white/10 bg-white/5 px-6 py-16 text-center">

                                <h2 className="text-2xl font-medium">
                                    Your cart is empty.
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

                        ) : (

                            <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">

                                {/* Cart items */}

                                <section className="space-y-4">

                                    {cart.items.map((item) => (

                                        <article
                                            key={item.id}
                                            className="rounded-xl border border-white/10 bg-[#14213a] p-5"
                                        >

                                            <div className="flex flex-wrap justify-between gap-5">

<div className="flex min-w-0 flex-1 gap-4">

    {/* Clickable product image */}
    <Link
        to={`/products/${item.product_id}`}
        className="h-28 w-28 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#0D1420]"
    >
        {item.primary_image ? (
            <img
                src={item.primary_image}
                alt={item.product_name}
                className="h-full w-full object-cover transition duration-300 hover:scale-105"
            />
        ) : (
            <div className="flex h-full items-center justify-center text-xs text-white/40">
                No image
            </div>
        )}
    </Link>

    <div className="min-w-0 flex-1">

        {/* Clickable product information */}
        <Link
            to={`/products/${item.product_id}`}
            className="group inline-block"
        >
            <p className="text-xs text-sky-400">
                {item.product_name}
            </p>

            <h2 className="mt-2 text-lg font-semibold transition group-hover:text-sky-300">
                {item.variant_name}
            </h2>
        </Link>

        <p className="mt-3 text-sm text-white/60">
            Unit price: {formatPrice(item.unit_price)}
        </p>

        <p className="mt-1 text-sm text-white/60">
            Available stock: {item.stock}
        </p>

        {item.quantity > item.stock && (
            <p className="mt-2 text-sm text-red-400">
                Requested quantity exceeds available stock.
            </p>
        )}

    </div>
</div>


                                                <div className="text-right">

                                                    <p className="text-lg font-semibold">
                                                        {formatPrice(item.line_total)}
                                                    </p>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveItem(item.id)}
                                                        disabled={workingItemId === item.id}
                                                        className="mt-4 text-sm text-red-400 transition hover:text-red-300 disabled:opacity-50"
                                                    >
                                                        {workingItemId === item.id
                                                            ? "Please wait..."
                                                            : "Remove"}
                                                    </button>

                                                </div>

                                            </div>


                                            {/* Quantity controls */}

                                            <div className="mt-6 flex items-center gap-4">

                                                <span className="text-sm text-white/50">
                                                    Quantity
                                                </span>

                                                <div className="flex items-center rounded-lg border border-white/15">

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleQuantityChange(
                                                                item,
                                                                item.quantity - 1
                                                            )
                                                        }
                                                        disabled={
                                                            item.quantity <= 1 ||
                                                            workingItemId === item.id
                                                        }
                                                        className="px-4 py-2 text-lg hover:bg-white/10 disabled:opacity-30"
                                                        aria-label="Decrease quantity"
                                                    >
                                                        −
                                                    </button>

                                                    <span className="min-w-10 text-center text-sm">
                                                        {item.quantity}
                                                    </span>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleQuantityChange(
                                                                item,
                                                                item.quantity + 1
                                                            )
                                                        }
                                                        disabled={
                                                            item.quantity >= item.stock ||
                                                            workingItemId === item.id
                                                        }
                                                        className="px-4 py-2 text-lg hover:bg-white/10 disabled:opacity-30"
                                                        aria-label="Increase quantity"
                                                    >
                                                        +
                                                    </button>

                                                </div>

                                            </div>

                                        </article>

                                    ))}

                                </section>


                                {/* Order summary */}

                                <aside className="h-fit rounded-xl border border-white/10 bg-[#14213a] p-6">

                                    <h2 className="text-lg font-semibold">
                                        Order Summary
                                    </h2>

                                    <div className="mt-6 flex justify-between border-b border-white/10 pb-4 text-sm">

                                        <span className="text-white/60">
                                            Subtotal ({cart.items.reduce((total, item) => total + item.quantity,0)} items)
                                        </span>

                                        <span className="font-semibold">
                                            {formatPrice(cart.subtotal)}
                                        </span>

                                    </div>

                                    <div className="mt-5 flex justify-between text-lg font-semibold">

                                        <span>Total</span>

                                        <span>
                                            {formatPrice(cart.subtotal)}
                                        </span>

                                    </div>

                                    <p className="mt-3 text-xs text-white/40">
                                        Shipping and final availability will be calculated during checkout.
                                    </p>

                                    <Link
                                        to="/checkout"
                                        className="mt-7 block w-full rounded-lg bg-[#3B72B5] px-5 py-3 text-center font-semibold text-white transition hover:bg-[#4a82c6]"
                                    >
                                        Proceed to Checkout
                                    </Link>

                                    <Link
                                        to="/products"
                                        className="mt-5 block text-center text-sm text-sky-300 hover:text-sky-200"
                                    >
                                        Continue Shopping
                                    </Link>

                                </aside>

                            </div>
                        )
                    )}

                </div>

            </main>
        </>
    );
}