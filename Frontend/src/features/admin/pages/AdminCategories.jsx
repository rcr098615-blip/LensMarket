import { useEffect, useState } from "react";
import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";


const PAGE_SIZE = 10;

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
    const [searchInput, setSearchInput] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [editingCategoryId, setEditingCategoryId] = useState(null);
    const [deletingCategoryId, setDeletingCategoryId] = useState(null);


    const handleSearch = (event) => {
    event.preventDefault();
    setCurrentPage(1);
    setSearchTerm(searchInput.trim());
        };

    const handleEditCategory = (category) => {
    setEditingCategoryId(category.id);
    setCategoryName(category.name);
    setCategoryDescription(category.description || "");
    setFormError("");
    setShowCategoryForm(true);
};

    const handleSaveCategory = async (event) => {
    event.preventDefault();

    const name = categoryName.trim();
    const description = categoryDescription.trim();

    if (!name) {
        setFormError("Category name is required.");
        return;
    }

    const isEditing = editingCategoryId !== null;

    setSubmitting(true);
    setFormError("");

    try {
        const url = isEditing
            ? `/api/catalog/categories/${editingCategoryId}/`
            : "/api/catalog/categories/";

        const response = await apiFetch(url, {
            method: isEditing ? "PATCH" : "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                name,
                description,
            }),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message =
                data.detail ||
                data.name?.[0] ||
                data.description?.[0] ||
                `Unable to ${isEditing ? "update" : "create"} category.`;

            throw new Error(message);
        }

        setCategoryName("");
        setCategoryDescription("");
        setEditingCategoryId(null);
        setShowCategoryForm(false);
        setRefreshKey((current) => current + 1);

    } catch (err) {
        setFormError(err.message);
    } finally {
        setSubmitting(false);
    }
};

    const handleDeleteCategory = async (category) => {
    const confirmed = window.confirm(
        `Are you sure you want to delete "${category.name}"?`
    );

    if (!confirmed) return;

    setDeletingCategoryId(category.id);
    setError("");

    try {
        const response = await apiFetch(
            `/api/catalog/categories/${category.id}/`,
            {
                method: "DELETE",
            }
        );

        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.detail || "Unable to delete category.");
        }

        // If this was the only item on the current page,
        // move back one page after deletion.
        if (categories.length === 1 && currentPage > 1) {
            setCurrentPage((page) => page - 1);
        } else {
            setRefreshKey((current) => current + 1);
        }

    } catch (err) {
        setError(err.message);
    } finally {
        setDeletingCategoryId(null);
    }
};

    useEffect(() => {
        let cancelled = false;

        const fetchCategories = async () => {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (searchTerm) 
                {
                    params.set("search", searchTerm);
                }

                params.set("page", String(currentPage));

                const response = await apiFetch(`/api/catalog/categories/?${params.toString()}`);

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.detail || "Unable to load categories."
                    );
                }

                if (!cancelled) {
                    setCategories(data.results || []);
                    setTotalPages(Math.max(1, Math.ceil(data.count / PAGE_SIZE)));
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
    }, [apiFetch,refreshKey,searchTerm,currentPage]);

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
                setEditingCategoryId(null);
    setCategoryName("");
    setCategoryDescription("");
            setFormError("");
            setShowCategoryForm(true);
        }}
        className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
    >
        Add Category
    </button>
</div>
<form
    onSubmit={handleSearch}
    className="flex flex-wrap items-center gap-3"
>
    <input
        type="search"
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
        placeholder="Search categories..."
        className="w-full max-w-sm rounded-lg border border-slate-300 px-4 py-2 text-sm"
        aria-label="Search categories"
    />

    <button
        type="submit"
        className="rounded-lg bg-slate-800 px-4 py-2 text-white hover:bg-slate-700"
    >
        Search
    </button>

    <button
        type="button"
        onClick={() => {
            setSearchInput("");
            setSearchTerm("");
            setCurrentPage(1);
        }}
        disabled={!searchInput && !searchTerm}
        className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700 disabled:opacity-40"
    >
        Clear
    </button>
</form>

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
                                    <th className="p-4">Actions</th>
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
                                        <td className="p-4">
    <button
        type="button"
        onClick={() => handleEditCategory(category)}
        className="rounded-lg border border-blue-300 px-3 py-1.5 text-sm text-blue-700 hover:bg-blue-50"
    >
        Edit
    </button>
    <button
    type="button"
    onClick={() => handleDeleteCategory(category)}
    disabled={deletingCategoryId !== null}
    className="ml-2 rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
>
    {deletingCategoryId === category.id ? "Deleting..." : "Delete"}
</button>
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
                        <div className="flex items-center justify-between border-t px-4 py-3">
    <p className="text-sm text-slate-600">
        Page {currentPage} of {totalPages}
    </p>

    <div className="flex gap-2">
        <button
            type="button"
            disabled={currentPage === 1 || loading}
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            className="rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
            Previous
        </button>

        <button
            type="button"
            disabled={currentPage >= totalPages || loading}
            onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
            className="rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
            Next
        </button>
    </div>
</div>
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
                {editingCategoryId !== null ? "Edit Category" : "Add Category"}
            </h2>

            <form onSubmit={handleSaveCategory} className="space-y-4">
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
                            setEditingCategoryId(null);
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
                        {submitting
    ? "Saving..."
    : editingCategoryId !== null
        ? "Update Category"
        : "Save Category"}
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