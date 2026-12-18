import { useState } from "react";
import { Link } from "react-router-dom";

import { useWishlist } from "../../../context/useWishlist";
import { useCart } from "../../../context/useCart";

import SiteHeader from "../../home/components/SiteHeader";


const formatPrice = (value) => {

    if (value === null || value === undefined) {
        return "Price unavailable";
    }

    return Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
    });
};


export default function WishlistPage() {

    const {
        wishlist,
        wishlistLoading,
        wishlistError,
        removeItem,
    } = useWishlist();

    const { addItem } = useCart();

    const [selectedVariants, setSelectedVariants] = useState({});

    const [workingItemId, setWorkingItemId] = useState(null);

    const [actionError, setActionError] = useState("");
    const [actionMessage, setActionMessage] = useState("");


    // Get the selected variant for a wishlist item.
    const getSelectedVariant = (item) => {

        const variants = item.product.variants || [];

        return (
            variants.find(
                (variant) => variant.id === selectedVariants[item.id]
            ) ||
            variants.find((variant) => variant.is_available) ||
            variants[0] ||
            null
        );
    };


    // Remove a wishlist item.
    const handleRemoveItem = async (item) => {

        try {

            setWorkingItemId(item.id);
            setActionError("");
            setActionMessage("");

            await removeItem(item.id);

            setActionMessage(
                `${item.product.name} removed from your wishlist.`
            );

        } catch (error) {

            setActionError(error.message);

        } finally {

            setWorkingItemId(null);

        }
    };


    // Add a selected product variant to the cart.
    const handleAddToCart = async (item) => {

        const product = item.product;
        const selectedVariant = getSelectedVariant(item);

        if (
            !product.is_available ||
            !selectedVariant ||
            !selectedVariant.is_available
        ) {
            return;
        }

        let cartUpdated = false;

        try {

            setWorkingItemId(item.id);
            setActionError("");
            setActionMessage("");

            // 1. Add the selected variant to the existing cart.
            await addItem(selectedVariant.id, 1);

            cartUpdated = true;

            // 2. Remove from wishlist only after cart success.
            await removeItem(item.id);

            setActionMessage(
                `${product.name} added to your cart and removed from your wishlist.`
            );

        } catch (error) {

            if (cartUpdated) {

                setActionError(
                    `${product.name} was added to your cart, but could not be removed from your wishlist. ${error.message}`
                );

            } else {

                setActionError(
                    error.message || "Unable to add product to cart."
                );

            }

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
                        THE CONSIDERED CAMERA STORE
                    </p>

                    <h1 className="mt-3 text-4xl font-light">
                        Your Wishlist
                    </h1>

                    <p className="mt-2 text-sm text-white/50">
                        Keep track of the equipment you're interested in.
                    </p>


                    {/* Loading state */}

                    {wishlistLoading && (
                        <p className="mt-10 text-white/60">
                            Loading your wishlist...
                        </p>
                    )}


                    {/* API and action errors */}

                    {(wishlistError || actionError) && (
                        <p
                            role="alert"
                            className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
                        >
                            {actionError || wishlistError}
                        </p>
                    )}


                    {/* Success message */}

                    {actionMessage && (
                        <p
                            role="status"
                            className="mt-6 rounded-lg border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300"
                        >
                            {actionMessage}
                        </p>
                    )}


                    {/* Empty wishlist */}

                    {!wishlistLoading &&
                        Array.isArray(wishlist) &&
                        wishlist.length === 0 && (

                        <section className="mt-12 rounded-2xl border border-white/10 bg-white/5 px-6 py-16 text-center">

                            <h2 className="text-2xl font-medium">
                                Your wishlist is empty.
                            </h2>

                            <p className="mt-3 text-sm text-white/50">
                                Save the equipment you're interested in and find it here later.
                            </p>

                            <Link
                                to="/products"
                                className="mt-8 inline-block rounded-lg bg-[#3B72B5] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4a82c6]"
                            >
                                Explore Products
                            </Link>

                        </section>
                    )}


                    {/* Wishlist products */}

                    {!wishlistLoading &&
                        Array.isArray(wishlist) &&
                        wishlist.length > 0 && (

                        <section className="mt-10 space-y-5">

                            {wishlist.map((item) => {

                                const product = item.product;

                                const selectedVariant = getSelectedVariant(item);

                                const isWorking = workingItemId === item.id;

                                const canAddToCart = Boolean(
                                    product.is_available &&
                                    selectedVariant?.is_available
                                );

                                return (

                                    <article
                                        key={item.id}
                                        className="rounded-xl border border-white/10 bg-[#14213a] p-5"
                                    >

                                        <div className="flex flex-col gap-6 sm:flex-row">

                                            {/* Product image */}

                                            <Link
                                                to={`/products/${product.id}`}
                                                className="group block h-48 w-full shrink-0 overflow-hidden rounded-lg bg-white/5 sm:w-56"
                                                >
                                                {product.primary_image ? (
                                                    <img
                                                        src={product.primary_image}
                                                        alt={product.name}
                                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                                    />
                                                    ) : (
                                                        <div className="flex h-full items-center justify-center text-sm text-white/30">
                                                            No image available
                                                        </div>
                                                        )}
                                                    </Link>


                                            {/* Product information */}

                                            <div className="min-w-0 flex-1">

                                                <p className="text-xs text-sky-400">
                                                    {product.brand}
                                                </p>

                                                <Link
                                                    to={`/products/${product.id}`}
                                                    className="group inline-block"
                                                >
                                                    <h2 className="mt-2 text-xl font-semibold transition-colors group-hover:text-sky-300">
                                                        {product.name}
                                                    </h2>
                                                </Link>

                                                <p className="mt-1 text-sm text-white/50">
                                                    {product.category_name}
                                                </p>

                                                <p className="mt-4 text-lg font-semibold">
                                                    {formatPrice(product.starting_price)}
                                                </p>


                                                {/* Availability */}

                                                <p className={`mt-2 text-sm ${
                                                    product.is_available
                                                        ? "text-green-400"
                                                        : "text-red-400"
                                                }`}>
                                                    {product.is_available
                                                        ? "Available for purchase"
                                                        : "Currently unavailable"}
                                                </p>


                                                {/* Variant selector */}

                                                {product.variants?.length > 0 && (

                                                    <div className="mt-5 max-w-sm">

                                                        <label className="mb-2 block text-sm text-white/60">
                                                            Choose your version
                                                        </label>

                                                        <select
                                                            value={selectedVariant?.id ?? ""}
                                                            onChange={(event) =>
                                                                setSelectedVariants((current) => ({
                                                                    ...current,
                                                                    [item.id]: Number(event.target.value),
                                                                }))
                                                            }
                                                            className="w-full rounded-lg border border-white/15 bg-[#0D1420] px-4 py-3 text-white outline-none focus:border-sky-400"
                                                        >

                                                            {product.variants.map((variant) => (

                                                                <option
                                                                    key={variant.id}
                                                                    value={variant.id}
                                                                >
                                                                    {variant.name}
                                                                    {" — "}
                                                                    {formatPrice(variant.price)}
                                                                    {" — "}
                                                                    {variant.is_available
                                                                        ? "In stock"
                                                                        : "Out of stock"}
                                                                </option>

                                                            ))}

                                                        </select>

                                                        {selectedVariant?.condition_grade && (
                                                            <p className="mt-2 text-xs text-white/40">
                                                                Grade: {selectedVariant.condition_grade}
                                                            </p>
                                                        )}

                                                    </div>

                                                )}


                                                {!product.variants?.length && (
                                                    <p className="mt-4 text-sm text-white/40">
                                                        No active product variants available.
                                                    </p>
                                                )}


                                                {/* Actions */}

                                                <div className="mt-6 flex flex-wrap gap-3">

                                                    <button
                                                        type="button"
                                                        onClick={() => handleAddToCart(item)}
                                                        disabled={
                                                            !canAddToCart ||
                                                            workingItemId !== null
                                                        }
                                                        className="rounded-lg bg-[#3B72B5] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4a82c6] disabled:cursor-not-allowed disabled:opacity-40"
                                                    >
                                                        {isWorking
                                                            ? "Please wait..."
                                                            : "Add to Cart"}
                                                    </button>


                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveItem(item)}
                                                        disabled={workingItemId !== null}
                                                        className="rounded-lg border border-red-400/30 px-5 py-3 text-sm text-red-400 transition hover:bg-red-400/10 disabled:opacity-40"
                                                    >
                                                        Remove
                                                    </button>

                                                </div>


                                                {!canAddToCart && (
                                                    <p className="mt-3 text-xs text-white/40">
                                                        This product currently cannot be added to your cart.
                                                    </p>
                                                )}

                                            </div>

                                        </div>

                                    </article>

                                );

                            })}

                        </section>

                    )}

                </div>

            </main>
        </>
    );
}