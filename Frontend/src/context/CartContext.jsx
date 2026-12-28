import {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import CartContext from "./cart-context";
import { useAuth } from "./useAuth";

import {
    getCustomerCart,
    addCartItem,
    updateCartItem,
    removeCartItem,
} from "../features/cart/services/cartService";


export function CartProvider({ children }) {

    const {
        apiFetch,
        isAuthenticated,
        user,
        userLoading,
    } = useAuth();

    const userId = user?.id;

    const isCustomer = Boolean(
        isAuthenticated && user?.role === "customer"
    );

    const [cartState, setCartState] = useState({
        ownerId: null,
        data: null,
        error: "",
    });


    // Load the authenticated customer's cart.
    useEffect(() => {

        let cancelled = false;

        if (!isAuthenticated || userLoading || !userId || !isCustomer) {
            return;
        }

        const loadCart = async () => {

            try {

                const data = await getCustomerCart(apiFetch);

                if (!cancelled) {
                    setCartState({
                        ownerId: userId,
                        data,
                        error: "",
                    });
                }

            } catch (error) {

                if (!cancelled) {
                    setCartState({
                        ownerId: userId,
                        data: null,
                        error: error.message,
                    });
                }
            }
        };

        loadCart();

        return () => {
            cancelled = true;
        };

    }, [apiFetch, isAuthenticated, userLoading, userId,isCustomer]);


    // Expose cart data only to its owning customer.
    const hasCurrentCart = Boolean(
        isCustomer &&
        userId &&
        cartState.ownerId === userId
    );

    const cart = hasCurrentCart
        ? cartState.data
        : null;

    const cartError = hasCurrentCart
        ? cartState.error
        : "";

    const cartLoading = Boolean(
        isAuthenticated &&
        (
            userLoading ||
            (isCustomer && userId && !hasCurrentCart)
        )
    );


    // Refresh the saved cart.
    const refreshCart = useCallback(async () => {

        if (!isCustomer || !userId) {
            return null;
        }

        const data = await getCustomerCart(apiFetch);

        setCartState({
            ownerId: userId,
            data,
            error: "",
        });

        return data;

    }, [apiFetch, isCustomer, userId]);


    // Add an item.
    const addItem = useCallback(async (variantId, quantity = 1) => {

        if (!isCustomer || !userId) {
            throw new Error("Only customer accounts can use Cart.");
        }

        const data = await addCartItem(
            apiFetch,
            variantId,
            quantity
        );

        setCartState({
            ownerId: userId,
            data,
            error: "",
        });

        return data;

    }, [apiFetch, userId,isCustomer]);


    // Update quantity.
    const updateItem = useCallback(async (itemId, quantity) => {

        if (!isCustomer || !userId) {
            throw new Error("Only customer accounts can use Cart.");
        }

        const data = await updateCartItem(
            apiFetch,
            itemId,
            quantity
        );

        setCartState({
            ownerId: userId,
            data,
            error: "",
        });

        return data;

    }, [apiFetch, userId,isCustomer]);


    // Remove an item.
    const removeItem = useCallback(async (itemId) => {

        if (!isCustomer || !userId) {
            throw new Error("Only customer accounts can use Cart.");
        }

        const data = await removeCartItem(
            apiFetch,
            itemId
        );

        setCartState({
            ownerId: userId,
            data,
            error: "",
        });

        return data;

    }, [apiFetch, userId,isCustomer]);


    // Calculate the total quantity of products.
    const cartItemCount = cart?.items?.reduce(
        (total, item) => total + Number(item.quantity),
        0
    ) ?? 0;


    const contextValue = useMemo(() => ({
        cart,
        cartLoading,
        cartError,
        cartItemCount,
        refreshCart,
        addItem,
        updateItem,
        removeItem,
    }), [
        cart,
        cartLoading,
        cartError,
        cartItemCount,
        refreshCart,
        addItem,
        updateItem,
        removeItem,
    ]);


    return (
        <CartContext.Provider value={contextValue}>
            {children}
        </CartContext.Provider>
    );
}