import { useEffect, useState } from "react";
import { useAuth } from "../../../context/useAuth";
import SiteHeader from "../../home/components/SiteHeader";
import { Link } from "react-router-dom";
import WishlistButton from "../../wishlist/components/WishlistButton";

import {
    getCustomerCategories,
    getCustomerProducts,
} from "../services/catalogService";

export default function ProductListPage() {
    const { apiFetch } = useAuth();

    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [minPriceInput, setMinPriceInput] = useState("");
    const [maxPriceInput, setMaxPriceInput] = useState("");

    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");
    const [sortOrder, setSortOrder] = useState("");

    const [currentPage, setCurrentPage] = useState(1);
    const [pagination, setPagination] = useState({count: 0,next: null,previous: null,});

    useEffect(() => {
        let cancelled = false;

        const loadCatalogue = async () => {
            setLoading(true);
            setError("");

            try {

    const filters = {};

if (selectedCategory) 
{
    filters.category = selectedCategory;
}

if (searchQuery) 
{
    filters.search = searchQuery;
}

if (minPrice !== "") 
{
    filters.min_price = minPrice;
}

if (maxPrice !== "") 
{
    filters.max_price = maxPrice;
}

if (sortOrder) 
{
    filters.ordering = sortOrder;
}

filters.page = currentPage;
const [categoryData, productData] = await Promise.all([
        getCustomerCategories(apiFetch),
        getCustomerProducts(apiFetch, filters),]);

if (!cancelled) 
{
    setCategories(categoryData);
    setProducts(productData.results || []);

    setPagination({
        count: productData.count || 0,
        next: productData.next,
        previous: productData.previous,
    });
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

        loadCatalogue();

        return () => {
            cancelled = true;
        };
    }, [apiFetch,selectedCategory,searchQuery,minPrice, maxPrice,sortOrder,currentPage]);

    return (
        <>
            <SiteHeader />

            <main className="min-h-screen bg-[#0D1420] px-6 py-12 text-[#f5f5f4]">
                <div className="mx-auto max-w-7xl">

                    <p className="text-xs uppercase tracking-[0.2em] text-sky-400">
                        The LensMarket collection
                    </p>

                    <h1 className="mt-3 text-4xl font-light">
                        Explore the equipment.
                    </h1>

                    <form
    onSubmit={(event) => {
    event.preventDefault();
    setCurrentPage(1);
    setSearchQuery(searchInput.trim());
}}
    className="mt-8 flex max-w-xl gap-3"
>
    <input
        type="search"
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
        placeholder="Search cameras, lenses, brands..."
        className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-white outline-none focus:border-sky-400"
    />

    <button
        type="submit"
        className="rounded-lg bg-sky-500 px-5 py-3 font-medium text-white hover:bg-sky-400"
    >
        Search
    </button>

    <button
        type="button"
        onClick={() => {
            setCurrentPage(1);
            setSearchInput("");
            setSearchQuery("");
        }}
        className="rounded-lg border border-white/15 px-4 py-3 text-white/70 hover:border-sky-400"
    >
        Clear
    </button>
</form>

        <form
    onSubmit={(event) => {
        event.preventDefault();
        setCurrentPage(1);
        setMinPrice(minPriceInput.trim());
        setMaxPrice(maxPriceInput.trim());
    }}
    className="mt-4 flex max-w-2xl flex-wrap items-end gap-3"
>
    <div>
        <label className="mb-2 block text-sm text-white/60">
            Minimum price (₹)
        </label>
        <input
            type="number"
            min="0"
            step="0.01"
            value={minPriceInput}
            onChange={(event) => setMinPriceInput(event.target.value)}
            placeholder="e.g. 500"
            className="w-36 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-white outline-none focus:border-sky-400"
        />
    </div>

    <div>
        <label className="mb-2 block text-sm text-white/60">
            Maximum price (₹)
        </label>
        <input
            type="number"
            min="0"
            step="0.01"
            value={maxPriceInput}
            onChange={(event) => setMaxPriceInput(event.target.value)}
            placeholder="e.g. 5000"
            className="w-36 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-white outline-none focus:border-sky-400"
        />
    </div>

    <button
        type="submit"
        className="rounded-lg bg-sky-500 px-5 py-3 font-medium text-white hover:bg-sky-400"
    >
        Apply price
    </button>

    <button
        type="button"
        onClick={() => {
            setCurrentPage(1);
            setMinPriceInput("");
            setMaxPriceInput("");
            setMinPrice("");
            setMaxPrice("");
        }}
        className="rounded-lg border border-white/15 px-4 py-3 text-white/70 hover:border-sky-400"
    >
        Clear price
    </button>

</form>
<div className="mt-4 max-w-xs">
    <label
        htmlFor="product-sort"
        className="mb-2 block text-sm text-white/60"
    >
        Sort products by
    </label>

    <select
        id="product-sort"
        value={sortOrder}
        onChange={(event) => {setCurrentPage(1);setSortOrder(event.target.value);}}
        className="w-full rounded-lg border border-white/15 bg-[#14213a] px-4 py-3 text-white outline-none focus:border-sky-400"
    >
        <option value="">Newest first (default)</option>
        <option value="starting_price">Price: Low to High</option>
        <option value="-starting_price">Price: High to Low</option>
        <option value="name">Name: A to Z</option>
        <option value="-name">Name: Z to A</option>
    </select>
</div>

                    {loading && (
                        <p className="mt-8 text-white/60">
                            Loading catalogue...
                        </p>
                    )}

                    {error && (
                        <p className="mt-8 text-red-400">
                            {error}
                        </p>
                    )}

                    {!loading && !error && (
                        <>
                            <p className="mt-4 text-sm text-white/50">
    Showing {products.length} of {pagination.count} products.
</p>

                            <div className="mt-8">
                                <h2 className="text-lg font-semibold">
                                    Categories
                                </h2>

                                <div className="mt-3 flex flex-wrap gap-3">
    <button
        onClick={() => {setCurrentPage(1);setSelectedCategory("")}}
        className={`rounded-full border px-4 py-2 text-sm transition ${
            selectedCategory === ""
                ? "border-sky-400 bg-sky-400/10 text-sky-300"
                : "border-white/15 text-white/70 hover:border-sky-400"
        }`}
    >
        All
    </button>

    {categories.map((category) => (
        <button
            key={category.id}
            onClick={() => {
    setCurrentPage(1);
    setSelectedCategory((current) =>
        current === String(category.id)
            ? ""
            : String(category.id)
    );
}}
            className={`rounded-full border px-4 py-2 text-sm transition ${
                selectedCategory === String(category.id)
                    ? "border-sky-400 bg-sky-400/10 text-sky-300"
                    : "border-white/15 text-white/70 hover:border-sky-400"
            }`}
        >
            {category.name}
        </button>
    ))}
</div>
                            </div>

                            {products.length === 0 ? (
    <div className="mt-12 rounded-xl border border-white/10 bg-white/5 px-6 py-12 text-center">
        <h2 className="text-xl font-medium">
            No products found
        </h2>
        <p className="mt-2 text-sm text-white/50">
            Try another search or change your selected category.
        </p>
    </div>
) : (
    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
    <div
        key={product.id}
        className="relative overflow-hidden rounded-xl border border-white/10 bg-[#14213a] transition hover:border-sky-400/60 hover:shadow-lg hover:shadow-sky-900/20"
    >

        <WishlistButton
            productId={product.id}
            containerClassName="absolute right-4 top-4 z-10"
        />

        <Link
            to={`/products/${product.id}`}
            className="block"
        >

            {product.primary_image && (
                <img
                    src={product.primary_image}
                    alt={product.name}
                    className="h-64 w-full object-cover"
                />
            )}

            <div className="p-5">

                <p className="text-xs text-sky-400">
                    {product.brand}
                </p>

                <h2 className="mt-2 text-lg font-semibold">
                    {product.name}
                </h2>

                <p className="mt-1 text-sm text-white/50">
                    {product.category_name}
                </p>

                <p className="mt-4 text-lg font-semibold">
                    ₹{Number(product.starting_price).toLocaleString("en-IN")}
                </p>

            </div>

        </Link>

    </div>
))}
    </div>
)}

{pagination.count > 10 && (
    <div className="mt-12 flex items-center justify-center gap-6">
        <button
            type="button"
            disabled={!pagination.previous}
            onClick={() =>
                setCurrentPage((current) => current - 1)
            }
            className="rounded-lg border border-white/15 px-5 py-3 text-white/80 transition hover:border-sky-400 disabled:cursor-not-allowed disabled:opacity-30"
        >
            Previous
        </button>

        <span className="text-sm text-white/60">
            Page {currentPage} of {Math.ceil(pagination.count / 10)}
        </span>

        <button
            type="button"
            disabled={!pagination.next}
            onClick={() =>
                setCurrentPage((current) => current + 1)
            }
            className="rounded-lg border border-white/15 px-5 py-3 text-white/80 transition hover:border-sky-400 disabled:cursor-not-allowed disabled:opacity-30"
        >
            Next
        </button>
    </div>
)}
                        </>
                    )}
                </div>
            </main>
        </>
    );
}