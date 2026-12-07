import { useEffect, useState } from "react";
import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";

export default function AdminCategories() {
    const { apiFetch } = useAuth();

    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [showCategoryForm, setShowCategoryForm] = useState(false);
    const [categoryName, setCategoryName] = useState("");
    const [categoryDescription, setCategoryDescription] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);


    const handleCreateCategory = async (event) => {
    event.preventDefault();

    const name = categoryName.trim();
    const description = categoryDescription.trim();

    if (!name) {
        setFormError("Category name is required.");
        return;
    }

    setSubmitting(true);
    setFormError("");

    try {
        const response = await apiFetch(
            "/api/catalog/categories/",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name,
                    description,
                }),
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message =
                data.detail ||
                data.name?.[0] ||
                data.description?.[0] ||
                "Unable to create category.";

            throw new Error(message);
        }

        setCategoryName("");
        setCategoryDescription("");
        setShowCategoryForm(false);
        setRefreshKey((current) => current + 1);

    } catch (err) {
        setFormError(err.message);
    } finally {
        setSubmitting(false);
    }
};

    useEffect(() => {
        let cancelled = false;

        const fetchCategories = async () => {
            setLoading(true);
            setError("");

            try {
                const response = await apiFetch(
                    "/api/catalog/categories/"
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.detail || "Unable to load categories."
                    );
                }

                if (!cancelled) {
                    setCategories(data.results || []);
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

        fetchCategories();

        return () => {
            cancelled = true;
        };
    }, [apiFetch,refreshKey]);

    return (
        <AdminLayout>
            <div className="space-y-6">

<div className="flex items-center justify-between gap-4">
    <div>
        <h1>Category Management</h1>
        <p>Manage product categories for LensMarket.</p>
    </div>

    <button
        type="button"
        onClick={() => {
            setFormError("");
            setShowCategoryForm(true);
        }}
        className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
    >
        Add Category
    </button>
</div>

                {loading && <p>Loading categories...</p>}

                {error && (
                    <p className="text-red-600">{error}</p>
                )}

                {!loading && !error && (
                    <div className="overflow-x-auto rounded-xl border bg-white">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-100 text-slate-600">
                                <tr>
                                    <th className="p-4">Category</th>
                                    <th className="p-4">Description</th>
                                    <th className="p-4">Created</th>
                                </tr>
                            </thead>

                            <tbody>
                                {categories.map((category) => (
                                    <tr
                                        key={category.id}
                                        className="border-t border-slate-100"
                                    >
                                        <td className="p-4 font-medium">
                                            {category.name}
                                        </td>

                                        <td className="p-4">
                                            {category.description || "—"}
                                        </td>

                                        <td className="p-4">
                                            {new Date(
                                                category.created_at
                                            ).toLocaleDateString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        
                        {categories.length === 0 && (
                            <p className="p-6 text-center text-slate-500">
                                No categories found.
                            </p>
                        )}
                    </div>
                )}
                {showCategoryForm && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-form-title"
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
        >
            <h2 id="category-form-title" className="mb-4 text-xl font-semibold">
                Add Category
            </h2>

            <form onSubmit={handleCreateCategory} className="space-y-4">
                <div>
                    <label htmlFor="categoryName">Category Name</label>
                    <input
                        id="categoryName"
                        type="text"
                        maxLength={120}
                        required
                        value={categoryName}
                        onChange={(event) => setCategoryName(event.target.value)}
                        className="mt-1 w-full rounded-lg border p-2"
                        placeholder="e.g. Cameras"
                    />
                </div>

                <div>
                    <label htmlFor="categoryDescription">Description</label>
                    <textarea
                        id="categoryDescription"
                        value={categoryDescription}
                        onChange={(event) => setCategoryDescription(event.target.value)}
                        className="mt-1 w-full rounded-lg border p-2"
                        rows={3}
                        placeholder="Describe this category..."
                    />
                </div>

                {formError && (
                    <p className="text-sm text-red-600">{formError}</p>
                )}

                <div className="flex justify-end gap-3">
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                            setShowCategoryForm(false);
                            setFormError("");
                        }}
                        className="rounded-lg border px-4 py-2"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={submitting || !categoryName.trim()}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                    >
                        {submitting ? "Saving..." : "Save Category"}
                    </button>
                </div>
            </form>
        </div>
    </div>
)}


            </div>
        </AdminLayout>
    );
}
