import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";


import WishlistContext from "./wishlist-context";
import { useAuth } from "./useAuth";

import {
    getCustomerWishlist,
    addWishlistItem,
    removeWishlistItem,
} from "../features/wishlist/services/wishlistService";


export function WishlistProvider({ children }) {

    const {
        apiFetch,
        isAuthenticated,
        user,
        userLoading,
    } = useAuth();

    const userId = user?.id;
    const currentUserIdRef = useRef(userId);

    currentUserIdRef.current = userId;

    const isCustomer = Boolean(
        isAuthenticated && user?.role === "customer"
    );

    const [wishlistState, setWishlistState] = useState({
        ownerId: null,
        data: null,
        error: "",
    });


    // Load the authenticated customer's wishlist.
    useEffect(() => {

        let cancelled = false;

        if (!isAuthenticated) {

            setWishlistState({
                ownerId: null,
                data: null,
                error: "",
            });

            return;
        }

        if (userLoading || !userId) {
            return;
        }

        // Wishlist is exclusively for customer accounts.
        if (user?.role !== "customer") {

            setWishlistState({
                ownerId: userId,
                data: [],
                error: "",
            });

            return;
        }

        const loadWishlist = async () => {

            try {

                const data = await getCustomerWishlist(apiFetch);

                if (!cancelled) {
                    setWishlistState({
                        ownerId: userId,
                        data,
                        error: "",
                    });
                }

            } catch (error) {

                if (!cancelled) {
                    setWishlistState({
                        ownerId: userId,
                        data: null,
                        error: error.message,
                    });
                }
            }
        };

        loadWishlist();

        return () => {
            cancelled = true;
        };

    }, [
        apiFetch,
        isAuthenticated,
        userLoading,
        userId,
        user?.role,
    ]);


    // Expose wishlist data only to its owning customer.
    const hasCurrentWishlist = Boolean(
        userId && wishlistState.ownerId === userId
    );

    const wishlist = (
        isCustomer && hasCurrentWishlist
            ? wishlistState.data
            : null
    );

    const wishlistError = hasCurrentWishlist
        ? wishlistState.error
        : "";

    const wishlistLoading = Boolean(
        isAuthenticated &&
        (
            userLoading ||
            (
                isCustomer &&
                userId &&
                !hasCurrentWishlist
            )
        )
    );


    // Refresh the customer's wishlist.
    const refreshWishlist = useCallback(async () => {

    if (!isCustomer || !userId) {
        return null;
    }

    const data = await getCustomerWishlist(apiFetch);

    // Ignore responses belonging to an older customer session.
    if (currentUserIdRef.current !== userId) {
        return null;
    }

    setWishlistState({
        ownerId: userId,
        data,
        error: "",
    });

    return data;

}, [apiFetch, isCustomer, userId]);


    // Add a product to the wishlist.
    const addItem = useCallback(async (productId) => {

        if (!isCustomer || !userId) {
            throw new Error("Only active customers can use Wishlist.");
        }

        const item = await addWishlistItem(
            apiFetch,
            productId
        );

        // Ignore responses belonging to an older customer session.
        if (currentUserIdRef.current !== userId) {
            return item;
        }

        if (Array.isArray(wishlist)) {

            setWishlistState((current) => {

                if (current.ownerId !== userId) {
                    return current;
                }

                const alreadyExists = current.data.some(
                    (entry) => entry.product.id === item.product.id
                );

                if (alreadyExists) {

                    return {
                        ...current,
                        data: current.data.map((entry) =>
                            entry.product.id === item.product.id
                                ? item
                                : entry
                        ),
                        error: "",
                    };
                }

                return {
                    ...current,
                    data: [item, ...current.data],
                    error: "",
                };
            });

        } else {

            await refreshWishlist();
        }

        return item;

    }, [
        apiFetch,
        isCustomer,
        userId,
        wishlist,
        refreshWishlist,
    ]);


    // Remove a wishlist item.
    const removeItem = useCallback(async (itemId) => {

        if (!isCustomer || !userId) {
            throw new Error("Only active customers can use Wishlist.");
        }

        await removeWishlistItem(
            apiFetch,
            itemId
        );

        // Ignore responses belonging to an older customer session.
        if (currentUserIdRef.current !== userId) {
            return;
        }

        if (Array.isArray(wishlist)) {

            setWishlistState((current) => {

                if (current.ownerId !== userId) {
                    return current;
                }

                return {
                    ...current,
                    data: current.data.filter(
                        (item) => item.id !== itemId
                    ),
                    error: "",
                };
            });

        } else {

            await refreshWishlist();
        }

    }, [
        apiFetch,
        isCustomer,
        userId,
        wishlist,
        refreshWishlist,
    ]);


    // Calculate the number of saved products.
    const wishlistItemCount = wishlist?.length ?? 0;


    const contextValue = useMemo(() => ({
        wishlist,
        wishlistLoading,
        wishlistError,
        wishlistItemCount,
        refreshWishlist,
        addItem,
        removeItem,
    }), [
        wishlist,
        wishlistLoading,
        wishlistError,
        wishlistItemCount,
        refreshWishlist,
        addItem,
        removeItem,
    ]);


    return (
        <WishlistContext.Provider value={contextValue}>
            {children}
        </WishlistContext.Provider>
    );
}