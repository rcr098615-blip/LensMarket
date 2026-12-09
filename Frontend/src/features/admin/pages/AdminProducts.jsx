import { useEffect, useState } from "react";
import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";
import ConfirmationDialog from "../components/ConfirmationDialog";
import ImageCropper from "../components/ImageCropper";

const PAGE_SIZE = 10;

export default function AdminProducts() {
    const { apiFetch } = useAuth();

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [showProductForm, setShowProductForm] = useState(false);
    const [editingProductId, setEditingProductId] = useState(null);
    const [productLoading, setProductLoading] = useState(false);
    const [categories, setCategories] = useState([]);
    const [formLoading, setFormLoading] = useState(false);
    const [formError, setFormError] = useState("");
    const [productName, setProductName] = useState("");
    const [productBrand, setProductBrand] = useState("");
    const [statusUpdatingId, setStatusUpdatingId] = useState(null);
    const [categoryId, setCategoryId] = useState("");
    const [productDescription, setProductDescription] = useState("");
    const [productToDelete, setProductToDelete] = useState(null);
    const [productDeleting, setProductDeleting] = useState(false);
    const [highlightsInput, setHighlightsInput] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [productVariants, setProductVariants] = useState([]);
    const [variantsLoading, setVariantsLoading] = useState(false);
    const [variantsError, setVariantsError] = useState("");
    const [showVariants, setShowVariants] = useState(false);
    const [showVariantForm, setShowVariantForm] = useState(false);
    const [variantName, setVariantName] = useState("");
    const [variantSku, setVariantSku] = useState("");
    const [variantCondition, setVariantCondition] = useState("new");
    const [variantGrade, setVariantGrade] = useState("");
    const [variantPrice, setVariantPrice] = useState("");
    const [variantCompareAtPrice, setVariantCompareAtPrice] = useState("");
    const [variantStock, setVariantStock] = useState("0");
    const [variantSubmitting, setVariantSubmitting] = useState(false);
    const [variantFormError, setVariantFormError] = useState("");
    const [editingVariantId, setEditingVariantId] = useState(null);
    const [variantUpdatingId, setVariantUpdatingId] = useState(null);
    const [showImages, setShowImages] = useState(false);
    const [productImages, setProductImages] = useState([]);
    const [imagesLoading, setImagesLoading] = useState(false);
    const [imagesError, setImagesError] = useState("");
    const [imageFile, setImageFile] = useState(null);
    const [imageAltText, setImageAltText] = useState("");
    const [imageDisplayOrder, setImageDisplayOrder] = useState("0");
    const [imageIsPrimary, setImageIsPrimary] = useState(false);
    const [imageUploading, setImageUploading] = useState(false);
    const [imageUploadError, setImageUploadError] = useState("");
    const [deletingImageId, setDeletingImageId] = useState(null);
    const [imageToDelete, setImageToDelete] = useState(null);
    const [editingImageId, setEditingImageId] = useState(null);
    const [editingImageAltText, setEditingImageAltText] = useState("");
    const [editingImageDisplayOrder, setEditingImageDisplayOrder] = useState("0");
    const [updatingImageId, setUpdatingImageId] = useState(null);
    const [imageEditError, setImageEditError] = useState("");
    const [imagePreviewUrl, setImagePreviewUrl] = useState("");
    const [showImageCropper, setShowImageCropper] = useState(false);
    const [imageInputKey, setImageInputKey] = useState(0);
    
    const [actionError, setActionError] = useState("");


    useEffect(() => {
    return () => {
        if (imagePreviewUrl) {
            URL.revokeObjectURL(imagePreviewUrl);
        }
    };
}, [imagePreviewUrl]);


    const handleSearch = (event) => {
    event.preventDefault();
    setCurrentPage(1);
    setSearchTerm(searchInput.trim());
            };
    
    const handleManageVariants = async (product) => {
    setSelectedProduct(product);
    setShowVariants(true);
    setVariantsLoading(true);
    setVariantsError("");
    setProductVariants([]);

    try {
        const response = await apiFetch(
            `/api/catalog/products/${product.id}/variants/`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to load product variants."
            );
        }

        setProductVariants(data);

    } catch (err) {
        setVariantsError(err.message);
    } finally {
        setVariantsLoading(false);
    }
};

    const handleManageImages = async (product) => {
    setSelectedProduct(product);
    setShowImages(true);
    setImagesLoading(true);
    setImagesError("");
    setProductImages([]);

    try {
        const response = await apiFetch(
            `/api/catalog/products/${product.id}/images/`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to load product images."
            );
        }

        setProductImages(Array.isArray(data) ? data : data.results || []);

    } catch (err) {
        setImagesError(err.message);
    } finally {
        setImagesLoading(false);
    }
};


    const handleSelectImage = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    setShowImageCropper(true);
    setImageUploadError("");
};

const handleApplyImageCrop = (croppedFile) => {
    setImageFile(croppedFile);
    setImagePreviewUrl(URL.createObjectURL(croppedFile));
    setShowImageCropper(false);
    setImageInputKey((current) => current + 1);
};

const handleCancelImageCrop = () => {
    setImageFile(null);
    setImagePreviewUrl("");
    setShowImageCropper(false);
    setImageInputKey((current) => current + 1);
};

    const handleUploadImage = async (event) => {
    event.preventDefault();

    if (!selectedProduct || !imageFile) {
        setImageUploadError("Please select an image.");
        return;
    }

    const formData = new FormData();

    formData.append("image", imageFile);
    formData.append("alt_text", imageAltText.trim());
    formData.append("display_order", imageDisplayOrder);
    formData.append("is_primary", String(imageIsPrimary));

    setImageUploading(true);
    setImageUploadError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${selectedProduct.id}/images/`,
            {
                method: "POST",
                body: formData,
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message =
                data.detail ||
                Object.values(data).flat().find(
                    (value) => typeof value === "string"
                ) ||
                "Unable to upload image.";

            throw new Error(message);
        }

        setImageFile(null);
        setImageAltText("");
        setImageDisplayOrder("0");
        setImageIsPrimary(false);
        setImagePreviewUrl("");
        setImageInputKey((current) => current + 1);

        await handleManageImages(selectedProduct);

    } catch (err) {
        setImageUploadError(err.message);
    } finally {
        setImageUploading(false);
    }
};


    const handleSetPrimaryImage = async (imageId) => {
    if (!selectedProduct) return;

    setImagesError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${selectedProduct.id}/images/${imageId}/`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    is_primary: true,
                }),
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to update primary image."
            );
        }

        await handleManageImages(selectedProduct);

    } catch (err) {
        setImagesError(err.message);
    }
};


    const handleEditImage = (image) => {
    setEditingImageId(image.id);
    setEditingImageAltText(image.alt_text || "");
    setEditingImageDisplayOrder(String(image.display_order));
    setImageEditError("");
};

const handleCancelImageEdit = () => {
    setEditingImageId(null);
    setEditingImageAltText("");
    setEditingImageDisplayOrder("0");
    setImageEditError("");
};

const handleSaveImageDetails = async (event) => {
    event.preventDefault();

    if (!selectedProduct || !editingImageId) return;

    const displayOrder = Number(editingImageDisplayOrder);

    if (!Number.isInteger(displayOrder) || displayOrder < 0) {
        setImageEditError("Display order must be a non-negative whole number.");
        return;
    }

    setUpdatingImageId(editingImageId);
    setImageEditError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${selectedProduct.id}/images/${editingImageId}/`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    alt_text: editingImageAltText.trim(),
                    display_order: displayOrder,
                }),
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message =
                data.detail ||
                Object.values(data)
                    .flatMap((value) =>
                        Array.isArray(value) ? value : [value]
                    )
                    .find((value) => typeof value === "string") ||
                "Unable to update image details.";

            throw new Error(message);
        }

        handleCancelImageEdit();
        await handleManageImages(selectedProduct);

    } catch (err) {
        setImageEditError(err.message);
    } finally {
        setUpdatingImageId(null);
    }
};


    const handleCloseImageManager = () => {
    setShowImages(false);
    setSelectedProduct(null);

    setImageFile(null);
    setImagePreviewUrl("");
    setShowImageCropper(false);
    setImageInputKey((current) => current + 1);

    setImageAltText("");
    setImageDisplayOrder("0");
    setImageIsPrimary(false);
    setImageUploadError("");
    setImagesError("");
    setImageToDelete(null);
    setEditingImageId(null);
setEditingImageAltText("");
setEditingImageDisplayOrder("0");
setImageEditError("");
};
    
    const handleDeleteImage = async () => {
    if (!selectedProduct || !imageToDelete) return;

    const imageId = imageToDelete.id;

    // Protect the last image of a published product.
    if (
        selectedProduct.is_published &&
        productImages.length === 1
    ) {
        setImagesError(
            "Unpublish this product before deleting its last image."
        );
        setImageToDelete(null);
        return;
    }

    setDeletingImageId(imageId);
    setImagesError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${selectedProduct.id}/images/${imageId}/`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            const data = await response.json().catch(() => ({}));

            throw new Error(
                data.detail || "Unable to delete image."
            );
        }

        setImageToDelete(null);

        await handleManageImages(selectedProduct);

    } catch (err) {
        setImageToDelete(null);
        setImagesError(err.message);
    } finally {
        setDeletingImageId(null);
    }
};


    const handleEditVariant = (variant) => {
    setEditingVariantId(variant.id);

    setVariantName(variant.name);
    setVariantSku(variant.sku);
    setVariantCondition(variant.condition);
    setVariantGrade(variant.condition_grade || "");
    setVariantPrice(String(variant.price));
    setVariantCompareAtPrice(
        variant.compare_at_price ?? ""
    );
    setVariantStock(String(variant.stock));

    setVariantFormError("");
    setShowVariantForm(true);
};

    const handleSaveVariant = async (event) => {
    event.preventDefault();

    if (!selectedProduct) return;

    const name = variantName.trim();
    const sku = variantSku.trim();

    if (!name || !sku || !variantPrice.trim()) {
        setVariantFormError("Please complete all required fields.");
        return;
    }

    if (
        variantCondition === "pre_owned" &&
        !variantGrade
    ) {
        setVariantFormError(
            "Select a condition grade for pre-owned products."
        );
        return;
    }

    const isEditing = editingVariantId !== null;

    setVariantSubmitting(true);
    setVariantFormError("");

    try {
        const url = isEditing
            ? `/api/catalog/products/${selectedProduct.id}/variants/${editingVariantId}/`
            : `/api/catalog/products/${selectedProduct.id}/variants/`;

        const response = await apiFetch(url, {
            method: isEditing ? "PATCH" : "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                name,
                sku,
                condition: variantCondition,
                condition_grade:
                    variantCondition === "pre_owned"
                        ? variantGrade
                        : "",
                price: variantPrice,
                compare_at_price:
                    variantCompareAtPrice.trim()
                        ? variantCompareAtPrice
                        : null,
                stock: Number(variantStock),
            }),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message =
                data.detail ||
                Object.values(data).flat().find(
                    (value) => typeof value === "string"
                ) ||
                "Unable to save variant.";

            throw new Error(message);
        }

        setVariantName("");
        setVariantSku("");
        setVariantCondition("new");
        setVariantGrade("");
        setVariantPrice("");
        setVariantCompareAtPrice("");
        setVariantStock("0");

        setEditingVariantId(null);
        setShowVariantForm(false);

        await handleManageVariants(selectedProduct);

        setRefreshKey((current) => current + 1);

    } catch (err) {
        setVariantFormError(err.message);
    } finally {
        setVariantSubmitting(false);
    }
};


    const handleToggleVariantStatus = async (variant) => {
    if (!selectedProduct) return;

    setVariantUpdatingId(variant.id);
    setVariantsError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${selectedProduct.id}/variants/${variant.id}/`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    is_active: !variant.is_active,
                }),
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
    const fieldError = data.is_active;

    const fieldMessage = Array.isArray(fieldError)
        ? fieldError[0]
        : fieldError;

    const otherMessage = Object.values(data)
        .flatMap((value) =>
            Array.isArray(value) ? value : [value]
        )
        .find((value) => typeof value === "string");

    throw new Error(
        data.detail ||
        fieldMessage ||
        otherMessage ||
        "Unable to update variant status."
    );
}

        await handleManageVariants(selectedProduct);

    } catch (err) {
        setVariantsError(err.message);
    } finally {
        setVariantUpdatingId(null);
    }
};


    const handleToggleProductStatus = async (product, field) => {
    if (!["is_active", "is_published"].includes(field)) {
        return;
    }

    setStatusUpdatingId(product.id);
    setActionError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${product.id}/`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    [field]: !product[field],
                }),
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const fieldError = data[field];

const fieldMessage = Array.isArray(fieldError)
    ? fieldError[0]
    : fieldError;

const otherMessage = Object.values(data)
    .flatMap((value) => Array.isArray(value) ? value : [value])
    .find((value) => typeof value === "string");

const message =
    data.detail ||
    fieldMessage ||
    otherMessage ||
    "Unable to update product status.";

throw new Error(message);
        }

        setRefreshKey((current) => current + 1);

    } catch (err) {
        setActionError(err.message);
    } finally {
        setStatusUpdatingId(null);
    }
};

    const handleDeleteProduct = async () => {
    if (!productToDelete) return;

    setProductDeleting(true);
    setActionError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${productToDelete.id}/`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            const data = await response.json().catch(() => ({}));

            throw new Error(
                data.detail || "Unable to delete product."
            );
        }

        setProductToDelete(null);

        // Move back a page if the deleted product was the only item.
        if (products.length === 1 && currentPage > 1) {
            setCurrentPage((page) => page - 1);
        } else {
            setRefreshKey((current) => current + 1);
        }

    } catch (err) {
        setProductToDelete(null);
        setActionError(err.message);
    } finally {
        setProductDeleting(false);
    }
};


    const handleEditProduct = async (product) => {
    setProductLoading(true);
    setFormError("");

    try {
        const response = await apiFetch(
            `/api/catalog/products/${product.id}/`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to load product details."
            );
        }

        setEditingProductId(data.id);
        setProductName(data.name || "");
        setProductBrand(data.brand || "");
        setCategoryId(String(data.category ?? ""));
        setProductDescription(data.description || "");
        setHighlightsInput(
            Array.isArray(data.highlights)
                ? data.highlights.join("\n")
                : ""
        );

        setShowProductForm(true);

    } catch (err) {
        setActionError(err.message);
    } finally {
        setProductLoading(false);
    }
};

    const handleCreateProduct = async (event) => {
    event.preventDefault();

    const name = productName.trim();
    const brand = productBrand.trim();

    if (!name || !brand || !categoryId) {
        setFormError("Please complete all required fields.");
        return;
    }

    const highlights = highlightsInput
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean);


    const isEditing = editingProductId !== null;

    const url = isEditing
    ? `/api/catalog/products/${editingProductId}/`
    : "/api/catalog/products/";

    setSubmitting(true);
    setFormError("");

    try {
        const response = await apiFetch(url, {
    method: isEditing ? "PATCH" : "POST",
    headers: {
        "Content-Type": "application/json",
    },
    body: JSON.stringify({
        name,
        brand,
        category: Number(categoryId),
        description: productDescription.trim(),
        highlights,
    }),
});
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.detail ||
                data.category?.[0] ||
                data.name?.[0] ||
                "Unable to save product."
            );
        }

        setProductName("");
        setProductBrand("");
        setCategoryId("");
        setProductDescription("");
        setHighlightsInput("");

        setShowProductForm(false);

        setSearchInput("");
        setSearchTerm("");
        setCurrentPage(1);

        setRefreshKey((current) => current + 1);
        setEditingProductId(null);

    } catch (err) {
        setFormError(err.message);
    } finally {
        setSubmitting(false);
    }
};

    
            useEffect(() => {
    let cancelled = false;

    const fetchCategories = async () => {
        setFormLoading(true);
        setFormError("");

        try {
            const response = await apiFetch(
                "/api/catalog/categories/?page_size=50"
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
                setFormError(err.message);
            }
        } finally {
            if (!cancelled) {
                setFormLoading(false);
            }
        }
    };

    fetchCategories();

    return () => {
        cancelled = true;
    };
}, [apiFetch]);


    useEffect(() => {
        let cancelled = false;

        const fetchProducts = async () => {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (searchTerm) 
                {
                    params.set("search", searchTerm);
                }

                params.set("page", String(currentPage));

                const response = await apiFetch(`/api/catalog/products/?${params.toString()}`);

                const data = await response.json();

                if (!response.ok) 
                {
                    throw new Error(data.detail || "Unable to load products.");
                }

                if (!cancelled)
                {
                    setProducts(data.results || []);
                    setTotalCount(data.count);
                    setTotalPages(Math.max(1, Math.ceil(data.count / PAGE_SIZE)));
                }

            } 
            catch (err) 
            {
                if (!cancelled) 
                {
                    setError(err.message);
                }
            } 
            finally 
            {
                if (!cancelled) 
                {
                    setLoading(false);
                }
            }
        };

        fetchProducts();

        return () => {
            cancelled = true;
        };
    }, [apiFetch, searchTerm, currentPage,refreshKey]);

    return (
        <AdminLayout>
            <div className="space-y-6">

                <div className="flex items-center justify-between gap-4">
    <div>
        <h1 className="text-2xl font-semibold">
            Product Management
        </h1>

        {actionError && (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-4">
        <p className="text-sm text-red-700">
            {actionError}
        </p>

        <button
            type="button"
            onClick={() => setActionError("")}
            className="rounded-lg border border-red-300 px-3 py-1 text-sm text-red-700 hover:bg-red-100"
        >
            Dismiss
        </button>
    </div>
)}

        <p className="mt-1 text-sm text-slate-500">
            Manage your LensMarket product inventory.
        </p>
    </div>

    <button
        type="button"
        onClick={() => {
    setEditingProductId(null);
    setProductName("");
    setProductBrand("");
    setCategoryId("");
    setProductDescription("");
    setHighlightsInput("");
    setFormError("");
    setShowProductForm(true);
}}
        className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
    >
        + Add Product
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
        placeholder="Search products..."
        className="w-full max-w-sm rounded-lg border border-slate-300 px-4 py-2 text-sm"
        aria-label="Search products"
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


                {loading && <p>Loading products...</p>}

                {error && (
                    <p className="text-red-600">{error}</p>
                )}

                {!loading && !error && (
                    <div className="rounded-xl border bg-white p-6">
                        <p className="text-sm text-slate-500">
                            Total products: {totalCount}
                        </p>

                        <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
        <thead className="bg-slate-100 text-slate-600">
            <tr>
                <th className="p-4">Product</th>
                <th className="p-4">Brand</th>
                <th className="p-4">Category</th>
                <th className="p-4">Variants</th>
                <th className="p-4">Stock</th>
                <th className="p-4">Status</th>
                <th className="p-4">Visibility</th>
                <th className="p-4">Actions</th>
               
            </tr>
        </thead>

        <tbody>
            {products.map((product) => (
                <tr
                    key={product.id}
                    className="border-t border-slate-100 hover:bg-slate-50"
                >
                    <td className="p-4 font-medium">
                        {product.name}
                    </td>

                    <td className="p-4">
                        {product.brand}
                    </td>

                    <td className="p-4">
                        {product.category_name}
                    </td>

                    <td className="p-4">
                        {product.variants_count}
                    </td>

                    <td className="p-4">
                        <span className={
                            product.total_stock === 0
                                ? "font-medium text-red-600"
                                : "font-medium text-slate-700"
                        }>
                            {product.total_stock}
                        </span>
                    </td>

                    <td className="p-4">
                        <span className={`rounded-full px-2 py-1 text-xs font-medium ${
                            product.is_active
                                ? "bg-green-100 text-green-700"
                                : "bg-red-100 text-red-700"
                        }`}>
                            {product.is_active ? "Active" : "Inactive"}
                        </span>
                    </td>

                    <td className="p-4">
                        <span className={`rounded-full px-2 py-1 text-xs font-medium ${
                            product.is_published
                                ? "bg-blue-100 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                        }`}>
                            {product.is_published ? "Published" : "Draft"}
                        </span>
                    </td>
                    <td className="p-4">
    <div className="flex flex-wrap gap-2">
        <button
    type="button"
    disabled={productLoading}
    onClick={() => handleEditProduct(product)}
    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
>
    Edit
</button>


        
<button
    type="button"
    disabled={statusUpdatingId !== null}
    onClick={() =>
        handleToggleProductStatus(product, "is_active")
    }
    className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-700 hover:bg-amber-50 disabled:opacity-50"
>
    {statusUpdatingId === product.id
        ? "Updating..."
        : product.is_active
            ? "Deactivate"
            : "Activate"}
</button>

<button
    type="button"
    disabled={statusUpdatingId !== null}
    onClick={() =>
        handleToggleProductStatus(product, "is_published")
    }
    className="rounded-lg border border-purple-300 px-3 py-1.5 text-sm text-purple-700 hover:bg-purple-50 disabled:opacity-50"
>
    {statusUpdatingId === product.id
        ? "Updating..."
        : product.is_published
            ? "Unpublish"
            : "Publish"}
</button>




        <button
            type="button"
            onClick={() => handleManageVariants(product)}
            className="rounded-lg border border-blue-300 px-3 py-1.5 text-sm text-blue-700 hover:bg-blue-50"
        >
            Manage Variants
        </button>

        <button
            type="button"
            onClick={() => handleManageImages(product)}
            className="rounded-lg border border-green-300 px-3 py-1.5 text-sm text-green-700 hover:bg-green-50"
        >
            Manage Images
        </button>
        <button
    type="button"
    disabled={productDeleting}
    onClick={() => setProductToDelete(product)}
    className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
>
    Delete
</button>
    </div>
</td>
                </tr>
            ))}
        </tbody>
    </table>

    {products.length === 0 && (
        <p className="p-6 text-center text-slate-500">
            No products found.
        </p>
    )}
</div>

                       

                        
                        <div className="flex items-center justify-between border-t pt-4">
    <p className="text-sm text-slate-600">
        Page {currentPage} of {totalPages}
    </p>

    <div className="flex gap-2">
        <button
            type="button"
            disabled={currentPage === 1 || loading}
            onClick={() =>
                setCurrentPage((page) => Math.max(1, page - 1))
            }
            className="rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
            Previous
        </button>

        <button
            type="button"
            disabled={currentPage >= totalPages || loading}
            onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
            }
            className="rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
            Next
        </button>
    </div>
</div>
                    </div>
                )}
{showProductForm && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">

        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-form-title"
            className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl"
        >
            <h2
                id="product-form-title"
                className="mb-5 text-xl font-semibold"
            >
                {editingProductId !== null ? "Edit Product" : "Add Product"}
            </h2>

            <form onSubmit={handleCreateProduct} className="space-y-4">

                <div>
                    <label htmlFor="productName">
                        Product Name
                    </label>

                    <input
                        id="productName"
                        type="text"
                        maxLength={200}
                        required
                        value={productName}
                        onChange={(event) =>
                            setProductName(event.target.value)
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                        placeholder="e.g. Sony Alpha 7 IV"
                    />
                </div>

                <div>
                    <label htmlFor="productBrand">
                        Brand
                    </label>

                    <input
                        id="productBrand"
                        type="text"
                        maxLength={120}
                        required
                        value={productBrand}
                        onChange={(event) =>
                            setProductBrand(event.target.value)
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                        placeholder="e.g. Sony"
                    />
                </div>

                <div>
                    <label htmlFor="productCategory">
                        Category
                    </label>

                    <select
                        id="productCategory"
                        required
                        value={categoryId}
                        onChange={(event) =>
                            setCategoryId(event.target.value)
                        }
                        disabled={formLoading}
                        className="mt-1 w-full rounded-lg border p-2"
                    >
                        <option value="">
                            {formLoading
                                ? "Loading categories..."
                                : "Select a category"}
                        </option>

                        {categories.map((category) => (
                            <option
                                key={category.id}
                                value={category.id}
                            >
                                {category.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label htmlFor="productDescription">
                        Description
                    </label>

                    <textarea
                        id="productDescription"
                        rows={3}
                        value={productDescription}
                        onChange={(event) =>
                            setProductDescription(event.target.value)
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                        placeholder="Describe the product..."
                    />
                </div>

                <div>
                    <label htmlFor="productHighlights">
                        Product Highlights
                    </label>

                    <textarea
                        id="productHighlights"
                        rows={4}
                        value={highlightsInput}
                        onChange={(event) =>
                            setHighlightsInput(event.target.value)
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                        placeholder={"One highlight per line"}
                    />

                    <p className="mt-1 text-xs text-slate-500">
                        Enter each product highlight on a separate line.
                    </p>
                </div>

                {formError && (
                    <p className="text-sm text-red-600">
                        {formError}
                    </p>
                )}

                <div className="flex justify-end gap-3 pt-3">

                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                            setShowProductForm(false);
                            setFormError("");
                        }}
                        className="rounded-lg border px-4 py-2"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={
                            submitting ||
                            formLoading ||
                            categories.length === 0 ||
                            !productName.trim() ||
                            !productBrand.trim() ||
                            !categoryId
                        }
                        className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                    >
                        {submitting
    ? editingProductId !== null
        ? "Updating..."
        : "Creating..."
    : editingProductId !== null
        ? "Update Product"
        : "Create Product"}
                    </button>

                </div>
            </form>
        </div>
    </div>
)}

{showVariants && selectedProduct && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">

        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="variants-title"
           className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
        >
            <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-5 flex items-center justify-between bg-white px-6 pt-6 pb-4">
                <div>
                    <h2
                        id="variants-title"
                        className="text-xl font-semibold"
                    >
                        
                        Manage Variants
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        {selectedProduct.name}
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                    type="button"
                    onClick={() => {
                        setShowVariants(false);
                        setSelectedProduct(null);
                    }}
                    className="rounded-lg border px-3 py-2 hover:bg-slate-100"
                >
                    Close
                </button>

<button
    type="button"
    onClick={() => {
    setEditingVariantId(null);
    setVariantName("");
    setVariantSku("");
    setVariantCondition("new");
    setVariantGrade("");
    setVariantPrice("");
    setVariantCompareAtPrice("");
    setVariantStock("0");
    setVariantFormError("");
    setShowVariantForm(true);
}}
    className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
>
    + Add Variant
</button>

                </div>
                
            </div>
            {showVariantForm && (
    <form
        onSubmit={handleSaveVariant}
        className="mb-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5"
    >
        <h3 className="font-semibold text-lg">
    {editingVariantId !== null
        ? "Edit Product Variant"
        : "Add Product Variant"}
</h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

            <div>
                <label htmlFor="variantName">Variant Name</label>
                <input
                    id="variantName"
                    required
                    value={variantName}
                    onChange={(event) => setVariantName(event.target.value)}
                    className="mt-1 w-full rounded-lg border p-2"
                    placeholder="e.g. Body Only"
                />
            </div>

            <div>
                <label htmlFor="variantSku">SKU</label>
                <input
                    id="variantSku"
                    required
                    value={variantSku}
                    onChange={(event) => setVariantSku(event.target.value)}
                    className="mt-1 w-full rounded-lg border p-2"
                    placeholder="e.g. SONY-A7-NEW-001"
                />
            </div>

            <div>
                <label htmlFor="variantCondition">Condition</label>
                <select
                    id="variantCondition"
                    value={variantCondition}
                    onChange={(event) => {
                        setVariantCondition(event.target.value);
                        setVariantGrade("");
                    }}
                    className="mt-1 w-full rounded-lg border p-2"
                >
                    <option value="new">New</option>
                    <option value="pre_owned">Pre-owned</option>
                </select>
            </div>

            {variantCondition === "pre_owned" && (
                <div>
                    <label htmlFor="variantGrade">Condition Grade</label>
                    <select
                        id="variantGrade"
                        required
                        value={variantGrade}
                        onChange={(event) => setVariantGrade(event.target.value)}
                        className="mt-1 w-full rounded-lg border p-2"
                    >
                        <option value="">Select grade</option>
                        <option value="excellent">Excellent</option>
                        <option value="very_good">Very Good</option>
                        <option value="good">Good</option>
                        <option value="fair">Fair</option>
                    </select>
                </div>
            )}

            <div>
                <label htmlFor="variantPrice">Selling Price (₹)</label>
                <input
                    id="variantPrice"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={variantPrice}
                    onChange={(event) => setVariantPrice(event.target.value)}
                    className="mt-1 w-full rounded-lg border p-2"
                    placeholder="150000"
                />
            </div>

            <div>
                <label htmlFor="variantComparePrice">
                    Compare-at Price (₹)
                </label>
                <input
                    id="variantComparePrice"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={variantCompareAtPrice}
                    onChange={(event) =>
                        setVariantCompareAtPrice(event.target.value)
                    }
                    className="mt-1 w-full rounded-lg border p-2"
                    placeholder="Optional"
                />
            </div>

            <div>
                <label htmlFor="variantStock">Stock Quantity</label>
                <input
                    id="variantStock"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={variantStock}
                    onChange={(event) => setVariantStock(event.target.value)}
                    className="mt-1 w-full rounded-lg border p-2"
                />
            </div>

        </div>

        {variantFormError && (
            <p className="text-sm text-red-600">
                {variantFormError}
            </p>
        )}

        <div className="flex justify-end gap-3">

            <button
                type="button"
                disabled={variantSubmitting}
                onClick={() => {
    setShowVariantForm(false);
    setEditingVariantId(null);
    setVariantFormError("");
}}
                className="rounded-lg border px-4 py-2"
            >
                Cancel
            </button>

            <button
                type="submit"
                disabled={variantSubmitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
            >
                {variantSubmitting
    ? "Saving..."
    : editingVariantId !== null
        ? "Update Variant"
        : "Save Variant"}
            </button>

        </div>
    </form>
)}

            {variantsLoading && (
                <p className="py-6 text-center">
                    Loading variants...
                </p>
            )}

            {variantsError && (
                <p className="text-red-600">
                    {variantsError}
                </p>
            )}

            {!variantsLoading && !variantsError && (
                <div className="overflow-x-auto">

                    {productVariants.length === 0 ? (
                        <p className="py-8 text-center text-slate-500">
                            This product has no variants yet.
                        </p>
                    ) : (
                        <table className="w-full text-left text-sm">

                            <thead className="bg-slate-100 text-slate-600">
                                <tr>
                                    <th className="p-3">Variant</th>
                                    <th className="p-3">SKU</th>
                                    <th className="p-3">Condition</th>
                                    <th className="p-3">Grade</th>
                                    <th className="p-3">Price</th>
                                    <th className="p-3">Stock</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3">Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {productVariants.map((variant) => (
                                    <tr
                                        key={variant.id}
                                        className="border-t border-slate-100"
                                    >
                                        <td className="p-3 font-medium">
                                            {variant.name}
                                        </td>

                                        <td className="p-3">
                                            {variant.sku}
                                        </td>

                                        <td className="p-3">
                                            {variant.condition}
                                        </td>

                                        <td className="p-3">
                                            {variant.condition_grade || "—"}
                                        </td>

                                        <td className="p-3">
                                            ₹{Number(variant.price).toLocaleString("en-IN")}
                                        </td>

                                        <td className="p-3">
                                            {variant.stock}
                                        </td>

                                        <td className="p-3">
                                            {variant.is_active
                                                ? "Active"
                                                : "Inactive"}
                                        </td>
                                        <td className="p-3">
    <div className="flex flex-wrap gap-2">
        <button
            type="button"
            onClick={() => handleEditVariant(variant)}
            className="rounded-lg border border-blue-300 px-3 py-1.5 text-sm text-blue-700 hover:bg-blue-50"
        >
            Edit
        </button>

        <button
            type="button"
            disabled={variantUpdatingId !== null}
            onClick={() => handleToggleVariantStatus(variant)}
            className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-700 hover:bg-amber-50 disabled:opacity-50"
        >
            {variantUpdatingId === variant.id
                ? "Updating..."
                : variant.is_active
                    ? "Deactivate"
                    : "Activate"}
        </button>
    </div>
</td>
                                    </tr>
                                ))}
                            </tbody>

                        </table>
                    )}
                </div>
            )}
        </div>
    </div>
)}


{showImages && selectedProduct && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="images-title"
            className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
        >
            <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-5 flex items-center justify-between bg-white px-6 pt-6 pb-4">
                <div>
                    <h2
                        id="images-title"
                        className="text-xl font-semibold"
                    >
                        Manage Product Images
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        {selectedProduct.name}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleCloseImageManager}
                    className="rounded-lg border px-3 py-2 hover:bg-slate-100"
                >
                    Close
                </button>
            </div>

            {showImageCropper && imagePreviewUrl ? (
    <ImageCropper
        imageSrc={imagePreviewUrl}
        originalFileName={imageFile?.name || "product-image"}
        onApply={handleApplyImageCrop}
        onCancel={handleCancelImageCrop}
    />
) : (
    

<form
    onSubmit={handleUploadImage}
    className="mb-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5"
>
    <h3 className="text-lg font-semibold">
        Upload Product Image
    </h3>

    <div className="bg-slate-100">
        <label htmlFor="productImageFile" className="text-blue-600">
            Select Image
        </label>

        <input
    key={imageInputKey}
    id="productImageFile"
    type="file"
    accept="image/*"
    onChange={handleSelectImage}
    className="mt-1 block w-full text-sm"
/>
    </div>
    {imageFile && !showImageCropper && (
    <div className="mt-3 rounded-lg border p-3">
        <p className="mb-2 text-sm font-medium text-green-700">
            Image ready for upload
        </p>

        <img
            src={imagePreviewUrl}
            alt="Processed product preview"
            className="h-40 rounded-lg object-contain"
        />

        <p className="mt-2 text-xs text-slate-500">
            {imageFile.name} — {(imageFile.size / 1024).toFixed(1)} KB
        </p>
    </div>
)}

    <div>
        <label htmlFor="imageAltText">
            Image Description
        </label>

        <input
            id="imageAltText"
            type="text"
            value={imageAltText}
            onChange={(event) => setImageAltText(event.target.value)}
            className="mt-1 w-full rounded-lg border p-2"
            placeholder="e.g. Front view of Canon EOS R6 Mark II"
        />
    </div>

    <div>
        <label htmlFor="imageDisplayOrder">
            Display Order
        </label>

        <input
            id="imageDisplayOrder"
            type="number"
            min="0"
            step="1"
            value={imageDisplayOrder}
            onChange={(event) => setImageDisplayOrder(event.target.value)}
            className="mt-1 w-full rounded-lg border p-2"
        />
    </div>

    <label className="flex items-center gap-2">
        <input
            type="checkbox"
            checked={imageIsPrimary}
            onChange={(event) => setImageIsPrimary(event.target.checked)}
        />
        Set as primary image
    </label>

    {imageUploadError && (
        <p className="text-sm text-red-600">
            {imageUploadError}
        </p>
    )}

    <div className="flex justify-end">
        <button
            type="submit"
            disabled={imageUploading || !imageFile}
            className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
            {imageUploading ? "Uploading..." : "Upload Image"}
        </button>
    </div>



</form>



)}


            {imagesLoading && (
                <p className="py-8 text-center">
                    Loading product images...
                </p>
            )}

            {imagesError && (
                <p className="text-red-600">{imagesError}</p>
            )}

            {!imagesLoading && (productImages.length > 0 || !imagesError) && (
                <>
                    {productImages.length === 0 ? (
                        <p className="py-8 text-center text-slate-500">
                            This product has no images yet.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
                            {productImages.map((image) => (
                                <div
                                    key={image.id}
                                    className="overflow-hidden rounded-xl border"
                                >
                                    <img
                                        src={image.image}
                                        alt={image.alt_text || selectedProduct.name}
                                        className="h-48 w-full object-cover"
                                    />

                                    
                                        <div className="space-y-3 p-3">
    {image.is_primary && (
        <span className="inline-block rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
            Primary Image
        </span>
    )}

    {editingImageId === image.id ? (
        <form
            onSubmit={handleSaveImageDetails}
            className="space-y-3"
        >
            <div>
                <label htmlFor={`editImageAlt-${image.id}`}>
                    Image Description
                </label>

                <input
                    id={`editImageAlt-${image.id}`}
                    type="text"
                    value={editingImageAltText}
                    onChange={(event) =>
                        setEditingImageAltText(event.target.value)
                    }
                    className="mt-1 w-full rounded-lg border p-2 text-sm"
                />
            </div>

            <div>
                <label htmlFor={`editImageOrder-${image.id}`}>
                    Display Order
                </label>

                <input
                    id={`editImageOrder-${image.id}`}
                    type="number"
                    min="0"
                    step="1"
                    value={editingImageDisplayOrder}
                    onChange={(event) =>
                        setEditingImageDisplayOrder(event.target.value)
                    }
                    className="mt-1 w-full rounded-lg border p-2 text-sm"
                />
            </div>

            {imageEditError && (
                <p className="text-sm text-red-600">
                    {imageEditError}
                </p>
            )}

            <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    disabled={updatingImageId !== null}
                    onClick={handleCancelImageEdit}
                    className="rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    disabled={updatingImageId !== null}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                >
                    {updatingImageId === image.id
                        ? "Saving..."
                        : "Save Details"}
                </button>
            </div>
        </form>
    ) : (
        <>
            <p className="text-sm font-medium">
                {image.alt_text || "No image description"}
            </p>

            <p className="text-xs text-slate-500">
                Display order: {image.display_order}
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
                <button
                    type="button"
                    disabled={editingImageId !== null || updatingImageId !== null}
                    onClick={() => handleEditImage(image)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    Edit Details
                </button>

                {!image.is_primary && (
                    <button
                        type="button"
                        disabled={deletingImageId !== null || updatingImageId !== null || editingImageId !== null}
                        onClick={() => handleSetPrimaryImage(image.id)}
                        className="rounded-lg border border-blue-300 px-3 py-1.5 text-sm text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                    >
                        Make Primary
                    </button>
                )}

                <button
                    type="button"
                    disabled={deletingImageId !== null || updatingImageId !== null || editingImageId !== null}
                    onClick={() => {
                        if (
                            selectedProduct.is_published &&
                            productImages.length === 1
                        ) {
                            setImagesError(
                                "Unpublish this product before deleting its last image."
                            );
                            return;
                        }

                        setImageToDelete(image);
                    }}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                    {deletingImageId === image.id
                        ? "Deleting..."
                        : "Delete Image"}
                </button>
            </div>
        </>
    )}
</div>
                                    </div>
                                
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    </div>
)}

            <ConfirmationDialog
    isOpen={imageToDelete !== null}
    title="Delete product image?"
    message={
        imageToDelete
            ? `Are you sure you want to permanently delete "${imageToDelete.alt_text || "this image"}"?`
            : ""
    }
    confirmText="Delete Image"
    cancelText="Keep Image"
    loading={deletingImageId !== null}
    onConfirm={handleDeleteImage}
    onCancel={() => setImageToDelete(null)}
/>

            <ConfirmationDialog
    isOpen={productToDelete !== null}
    title="Delete product?"
    message={
        productToDelete
            ? `Are you sure you want to delete "${productToDelete.name}"? It will be removed from the active catalogue.`
            : ""
    }
    confirmText="Delete Product"
    cancelText="Keep Product"
    loading={productDeleting}
    onConfirm={handleDeleteProduct}
    onCancel={() => setProductToDelete(null)}
/>

            </div>
        </AdminLayout>
    );
}