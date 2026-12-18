import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { useWishlist } from "../../../context/useWishlist";


export default function WishlistButton({
    productId,
    className = "",
    containerClassName = "relative",
}) {

    const navigate = useNavigate();

    const {
        isAuthenticated,
        user,
        userLoading,
    } = useAuth();

    const {
        wishlist,
        wishlistLoading,
        addItem,
        removeItem,
    } = useWishlist();

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");


    // Only customers can use Wishlist.
    if (
        isAuthenticated &&
        !userLoading &&
        user?.role !== "customer"
    ) {
        return null;
    }


    // Check whether this product is already saved.
    const wishlistItem = wishlist?.find(
        (item) => item.product.id === productId
    );

    const isSaved = Boolean(wishlistItem);


    const handleClick = async (event) => {

        event.preventDefault();
        event.stopPropagation();

        // Guests must sign in before using Wishlist.
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }

        if (
            userLoading ||
            user?.role !== "customer" ||
            saving ||
            wishlistLoading
        ) {
            return;
        }

        try {

            setSaving(true);
            setError("");

            if (isSaved) {

                await removeItem(wishlistItem.id);

            } else {

                await addItem(productId);

            }

        } catch (err) {

            setError(
                err.message || "Unable to update Wishlist."
            );

        } finally {

            setSaving(false);

        }
    };


    return (
        <div className={containerClassName}>

            <button
                type="button"
                onClick={handleClick}
                disabled={
                    saving ||
                    userLoading ||
                    (
                        isAuthenticated &&
                        user?.role === "customer" &&
                        wishlistLoading
                    )
                }
                aria-label={
                    isSaved
                        ? "Remove from wishlist"
                        : "Add to wishlist"
                }
                aria-pressed={isSaved}
                title={
                    isSaved
                        ? "Remove from wishlist"
                        : "Add to wishlist"
                }
                className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#14213a] transition hover:border-sky-400 disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSaved
                        ? "text-rose-400"
                        : "text-white/70 hover:text-sky-400"
                } ${className}`}
            >
                {saving ? (
                    <span className="text-sm">...</span>
                ) : (
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill={isSaved ? "currentColor" : "none"}
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-6 w-6"
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"
                        />
                    </svg>
                )}
            </button>

            {error && (
                <p
                    role="alert"
                    className="absolute right-0 top-full z-20 mt-2 w-48 rounded-lg bg-red-950 p-2 text-xs text-red-300 shadow-lg"
                >
                    {error}
                </p>
            )}

        </div>
    );
}