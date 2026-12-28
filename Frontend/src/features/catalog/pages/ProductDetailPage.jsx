import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/useAuth";
import { useCart } from "../../../context/useCart";
import { getCustomerProductDetail } from "../services/catalogService";
import SiteHeader from "../../home/components/SiteHeader";
import WishlistButton from "../../wishlist/components/WishlistButton";


export default function ProductDetailPage()
{
    const { id } = useParams();
    const navigate = useNavigate();
        const {
        apiFetch,
        isAuthenticated,
        user,
        userLoading,
    } = useAuth();
    const { addItem, cart, cartLoading } = useCart();
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedImage, setSelectedImage] = useState(null);
    const [selectedVariant, setSelectedVariant] = useState(null);
    const [addingToCart, setAddingToCart] = useState(false);
    
    const [cartError, setCartError] = useState("");

    const isCustomer = Boolean(
        isAuthenticated &&
        !userLoading &&
        user?.role === "customer"
    );

    const isAdmin = Boolean(
        isAuthenticated &&
        !userLoading &&
        user?.role === "admin" &&
        user?.is_staff === true
    );

    const canShowShoppingActions = !isAuthenticated || isCustomer;

    const cartItem = cart?.items?.find(
    (item) => item.variant_id === selectedVariant?.id
    );

    useEffect(() => {
    let ignore = false;

    const fetchProduct = async () => {
        try 
        {
            setLoading(true);
            setError("");

            const data = await getCustomerProductDetail(apiFetch, id);

            if (!ignore) 
            {
                setProduct(data);
                const primaryImage = data.images?.find((image) => image.is_primary) || data.images?.[0] || null;
                setSelectedImage(primaryImage);
                const initialVariant = data.variants?.find((variant) => variant.is_available) || data.variants?.[0] || null;
                setSelectedVariant(initialVariant);
            }
        } 
        catch (err) 
        {
            if (!ignore) 
            {
                setError(err.message || "Unable to load product.");
            }
        } 
        finally 
        {
            if (!ignore) 
            {
                setLoading(false);
            }
        }
    };

    fetchProduct();

    return () => {ignore = true;};}, [apiFetch, id]);

    const handleAddToCart = async () => {

    if (!isAuthenticated) {
        navigate("/login");
        return;
    }

    if (!isCustomer) {
        return;
    }

    if (!selectedVariant || !selectedVariant.is_available) {
        return;
    }

    try {
        setAddingToCart(true);
        setCartError("");

        await addItem(selectedVariant.id, 1);

       

    } catch (error) {
        setCartError(error.message);

    } finally {
        setAddingToCart(false);
    }
    };

    if (loading) 
    {
    return (
        <div>
            <p>Loading product...</p>
        </div>
    );
    }

    if (error || !product) 
    {
    return (
        <div>
            <p>{error || "Product not found."}</p>
        </div>
    );
    }
    return (
    <>
        <SiteHeader />

        <main className="min-h-screen bg-[#0D1420] px-6 py-12 text-[#f5f5f4]">
            <div className="mx-auto max-w-7xl">
                <p className="text-sm text-sky-400">{product.category_name}</p>

                <div className="mt-4 flex items-start justify-between gap-4">
                <div>
                <h1 className="text-4xl font-light">{product.name}</h1>
                <p className="mt-2 text-white/50">{product.brand}</p>
                </div>
                {canShowShoppingActions && (
                <WishlistButton
                    productId={product.id}
                    containerClassName="shrink-0"
                />
                )}
                </div>
                <section className="mt-10 max-w-4xl">
    {selectedImage ? (
        <>
            {/* Main product image */}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#14213a]">
                <img
                    src={selectedImage.image}
                    alt={selectedImage.alt_text || product.name}
                    className="h-[450px] w-full object-contain"
                />
            </div>

            {/* Thumbnail images */}
            {product.images?.length > 1 && (
                <div className="mt-4 flex flex-wrap gap-3">
                    {product.images.map((image) => (
                        <button
                            key={image.id}
                            type="button"
                            onClick={() => setSelectedImage(image)}
                            className={`h-20 w-20 overflow-hidden rounded-lg border-2 ${
                                selectedImage.id === image.id
                                    ? "border-sky-400"
                                    : "border-white/10"
                            }`}
                        >
                            <img
                                src={image.image}
                                alt={image.alt_text || product.name}
                                className="h-full w-full object-cover"
                            />
                        </button>
                    ))}
                </div>
            )}
        </>
    ) : (
        <div className="flex h-[350px] items-center justify-center rounded-2xl border border-white/10 bg-[#14213a] text-white/50">
            No product images available.
        </div>
    )}
</section>
<section className="mt-10 max-w-4xl">
    <h2 className="text-xl font-semibold">
        Choose your version
    </h2>

    <div className="mt-4 flex flex-wrap gap-3">
        {product.variants?.map((variant) => (
            <button
                key={variant.id}
                type="button"
                onClick={() => setSelectedVariant(variant)}
                className={`rounded-xl border px-5 py-4 text-left transition ${
                    selectedVariant?.id === variant.id
                        ? "border-sky-400 bg-sky-400/10"
                        : "border-white/15 bg-white/5 hover:border-sky-400"
                }`}
            >
                <p className="font-medium">{variant.name}</p>

                <p className="mt-1 text-sm text-white/50">
                    {variant.condition === "pre_owned"
                        ? "Pre-owned"
                        : "New"}
                </p>

                {variant.condition_grade && (
                    <p className="mt-1 text-xs text-white/50">
                        Grade: {variant.condition_grade}
                    </p>
                )}

                <p className={`mt-2 text-xs ${
                    variant.is_available
                        ? "text-green-400"
                        : "text-red-400"
                }`}>
                    {variant.is_available ? "In stock" : "Out of stock"}
                </p>
            </button>
        ))}
    </div>
</section>
{selectedVariant ? (
    <section className="mt-8 max-w-4xl">
        <div className="flex items-center gap-3">
            <p className="text-3xl font-semibold text-white">
                ₹{Number(selectedVariant.price).toLocaleString("en-IN")}
            </p>

            {selectedVariant.compare_at_price && (
                <p className="text-lg text-white/40 line-through">
                    ₹{Number(selectedVariant.compare_at_price).toLocaleString("en-IN")}
                </p>
            )}
        </div>

        <p className="mt-2 text-sm text-white/50">
            {selectedVariant.is_available
                ? "Available for purchase"
                : "Currently out of stock"}
        </p>
    </section>
) : (
    <p className="mt-8 text-white/50">
        No variants available.
    </p>
)}

    {canShowShoppingActions && (
    <section className="mt-8 max-w-4xl">

    <button
    type="button"
    onClick={handleAddToCart}
    disabled={
        addingToCart ||
        cartLoading ||
        !selectedVariant ||
        !selectedVariant.is_available
    }
    className="rounded-xl bg-[#3B72B5] px-8 py-4 font-semibold text-white transition hover:bg-[#4a82c6] disabled:cursor-not-allowed disabled:opacity-50"
>
    {addingToCart
        ? "Adding..."
        : cartLoading
            ? "Checking Cart..."
            : !isAuthenticated
                ? "Sign In to Add to Cart"
                : cartItem
                    ? "Add another"
                    : "Add to Cart"}
</button>

{cartItem && (
    <p className="mt-3 text-sm text-green-400">
        <span className="mr-2">✓</span>
        Already in your cart · Quantity: {cartItem.quantity}
    </p>
)}

        {cartItem && (
    <button
        type="button"
        onClick={() => navigate("/cart")}
        className="mt-3 block text-sm text-sky-300 underline"
    >
        View Cart
    </button>
)}



    {cartError && (
        <p className="mt-3 text-sm text-red-400">
            {cartError}
        </p>
    )}

    

</section>
    )}

    {isAdmin && (
    <p className="mt-8 text-sm text-white/50">
        Admin preview · Shopping actions are available to customer accounts.
    </p>
)}


        <section className="mt-12 max-w-4xl border-t border-white/10 pt-8">
    <h2 className="text-2xl font-semibold">
        About this product
    </h2>

    <p className="mt-4 leading-7 text-white/60">
        {product.description || "No description available."}
    </p>

    {product.highlights?.length > 0 && (
        <div className="mt-8">
            <h3 className="text-lg font-semibold">
                Key highlights
            </h3>

            <ul className="mt-4 space-y-3">
                {product.highlights.map((highlight, index) => (
                    <li
                        key={index}
                        className="flex items-start gap-3 text-white/60"
                    >
                        <span className="text-sky-400">✓</span>
                        {highlight}
                    </li>
                ))}
            </ul>
        </div>
    )}
</section>
            </div>
        </main>
    </>
);

}

