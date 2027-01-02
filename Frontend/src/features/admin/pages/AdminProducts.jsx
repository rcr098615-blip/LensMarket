import { useEffect, useState } from "react";
import { useAuth } from "../../../context/useAuth";
import AdminLayout from "../layouts/AdminLayout";
import ConfirmationDialog from "../components/ConfirmationDialog";
import ImageCropper from "../components/ImageCropper";

const PAGE_SIZE = 10;

export default function AdminProducts() {
    const { apiFetch } = useAuth();

    // Product list and pagination.
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [refreshKey, setRefreshKey] = useState(0);

    // Product create/edit form.
    const [showProductForm, setShowProductForm] = useState(false);
    const [editingProductId, setEditingProductId] = useState(null);
    const [productLoading, setProductLoading] = useState(false);
    const [categories, setCategories] = useState([]);
    const [formLoading, setFormLoading] = useState(false);
    const [formError, setFormError] = useState("");
    const [productName, setProductName] = useState("");
    const [productBrand, setProductBrand] = useState("");
    const [creationKey, setCreationKey] = useState(
        () => crypto.randomUUID()
    );
    const [categoryId, setCategoryId] = useState("");
    const [productDescription, setProductDescription] = useState("");
    const [highlightsInput, setHighlightsInput] = useState("");
    const [submitting, setSubmitting] = useState(false);

    // Multi-image selection and cropping during product creation.
    const [creationImageFiles, setCreationImageFiles] = useState([]);
    const [creationCroppedImages, setCreationCroppedImages] = useState([]);
    const [creationImageUploadIds, setCreationImageUploadIds] = useState([]);
    const [creationCropIndex, setCreationCropIndex] = useState(0);
    const [creationCropPreviewUrl, setCreationCropPreviewUrl] = useState("");
    const [showCreationImageCropper, setShowCreationImageCropper] = useState(false);
    const [creationImageUploadProgress, setCreationImageUploadProgress] = useState("");
    const [creationUploadedCount, setCreationUploadedCount] = useState(0);
    const [pendingImageUploadProductId, setPendingImageUploadProductId] = useState(null);

    // Product status and deletion.
    const [statusUpdatingId, setStatusUpdatingId] = useState(null);
    const [productToDelete, setProductToDelete] = useState(null);
    const [productDeleting, setProductDeleting] = useState(false);
    const [actionError, setActionError] = useState("");

    // Variant manager.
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

    // Existing product image manager.
    const [showImages, setShowImages] = useState(false);
    const [productImages, setProductImages] = useState([]);
    const [imagesLoading, setImagesLoading] = useState(false);
    const [imagesError, setImagesError] = useState("");
    const [imageFile, setImageFile] = useState(null);
    const [imageUploadId, setImageUploadId] = useState(null);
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

    // Batch image upload for existing products.
    const [managerBatchQueue, setManagerBatchQueue] = useState([]);
    const [managerBatchCropIndex, setManagerBatchCropIndex] = useState(0);
    const [managerBatchCropPreviewUrl, setManagerBatchCropPreviewUrl] = useState("");
    const [showManagerBatchCropper, setShowManagerBatchCropper] = useState(false);
    const [managerBatchUploading, setManagerBatchUploading] = useState(false);
    const [managerBatchUploadProgress, setManagerBatchUploadProgress] = useState("");
    const [managerBatchUploadError, setManagerBatchUploadError] = useState("");

    // Revoke temporary browser URLs when their state value changes or the page unmounts.
    useEffect(() => {
        return () => {
            if (imagePreviewUrl) {
                URL.revokeObjectURL(imagePreviewUrl);
            }
        };
    }, [imagePreviewUrl]);

    useEffect(() => {
        return () => {
            if (managerBatchCropPreviewUrl) {
                URL.revokeObjectURL(managerBatchCropPreviewUrl);
            }
        };
    }, [managerBatchCropPreviewUrl]);

    useEffect(() => {
        return () => {
            if (creationCropPreviewUrl) {
                URL.revokeObjectURL(creationCropPreviewUrl);
            }
        };
    }, [creationCropPreviewUrl]);

    const getApiError = (data, fallback) => {
        if (data?.detail) return data.detail;

        const firstFieldError = Object.values(data || {})
            .flatMap((value) => Array.isArray(value) ? value : [value])
            .find((value) => typeof value === "string");

        return firstFieldError || fallback;
    };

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
                throw new Error(data.detail || "Unable to load product variants.");
            }

            setProductVariants(Array.isArray(data) ? data : data.results || []);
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
                throw new Error(data.detail || "Unable to load product images.");
            }

            setProductImages(Array.isArray(data) ? data : data.results || []);
        } catch (err) {
            setImagesError(err.message);
        } finally {
            setImagesLoading(false);
        }
    };

    // ----- Images selected during new product creation -----

    const handleSelectCreationImages = (event) => {
    const files = Array.from(event.target.files || []);

    event.target.value = "";

    if (pendingImageUploadProductId !== null) {
        setFormError(
            "Finish the pending image uploads before adding more images."
        );
        return;
    }

    if (files.length === 0) return;

    const invalidFile = files.find(
        (file) => !file.type.startsWith("image/")
    );

    if (invalidFile) {
        setFormError(`${invalidFile.name} is not a valid image file.`);
        return;
    }

    // Generate IDs outside the state updater.
    const newUploadIds = files.map(() => crypto.randomUUID());

    // Append files without replacing previous selections.
    setCreationImageFiles((current) => [...current, ...files]);

    setCreationCroppedImages((current) => [
        ...current,
        ...files.map(() => null),
    ]);

    setCreationImageUploadIds((current) => [
        ...current,
        ...newUploadIds,
    ]);

    setCreationImageUploadProgress("");
    setCreationUploadedCount(0);
    setFormError("");
};

    const startCreationImageCropping = () => {
    if (
        creationImageFiles.length === 0 ||
        pendingImageUploadProductId !== null
    ) {
        return;
    }

    // Find the first image that still needs cropping.
    const nextIndex = creationImageFiles.findIndex(
        (_, index) => !creationCroppedImages[index]
    );

    if (nextIndex === -1) return;

    // Preserve existing IDs and generate only missing ones.
    const uploadIds = creationImageFiles.map(
        (_, index) =>
            creationImageUploadIds[index] || crypto.randomUUID()
    );

    setCreationImageUploadIds(uploadIds);
    setCreationCropIndex(nextIndex);
    setCreationImageUploadProgress("");
    setCreationUploadedCount(0);

    setCreationCropPreviewUrl(
        URL.createObjectURL(creationImageFiles[nextIndex])
    );

    setShowCreationImageCropper(true);
};

    const handleApplyCreationImageCrop = (croppedFile) => {
        const updatedImages = [...creationCroppedImages];
        updatedImages[creationCropIndex] = croppedFile;
        setCreationCroppedImages(updatedImages);

        const nextIndex = creationCropIndex + 1;

        if (nextIndex < creationImageFiles.length) {
            setCreationCropIndex(nextIndex);
            setCreationCropPreviewUrl(
                URL.createObjectURL(creationImageFiles[nextIndex])
            );
        } else {
            setShowCreationImageCropper(false);
            setCreationCropPreviewUrl("");
        }
    };

    const handleCancelCreationImageCropping = () => {
    // Preserve selected files, cropped images and upload IDs.
    setShowCreationImageCropper(false);
    setCreationCropPreviewUrl("");
    };
    // ----- Existing single-image manager -----

    const handleSelectImage = (event) => {
        // Keep the original file and ID together while a request may have an
        // unknown outcome. A retry must send the exact same payload.
        if (imageUploadId !== null) {
            setImageUploadError(
                "Retry the pending upload before selecting another image."
            );
            event.target.value = "";
            return;
        }

        const file = event.target.files?.[0];
        if (!file) return;

        setImageUploadId(null);
        setImageFile(file);
        setImagePreviewUrl(URL.createObjectURL(file));
        setShowImageCropper(true);
        setImageUploadError("");
    };

    const handleApplyImageCrop = (croppedFile) => {
        setImageFile(croppedFile);
        setImagePreviewUrl(URL.createObjectURL(croppedFile));
        setImageUploadId(null);
        setShowImageCropper(false);
        setImageInputKey((current) => current + 1);
    };

    const handleCancelImageCrop = () => {
        setImageFile(null);
        setImageUploadId(null);
        setImagePreviewUrl("");
        setShowImageCropper(false);
        setImageUploadError("");
        setImageInputKey((current) => current + 1);
    };

    const handleUploadImage = async (event) => {
        event.preventDefault();

        if (!selectedProduct || !imageFile) {
            setImageUploadError("Please select an image.");
            return;
        }

        // Reuse the same ID after a network interruption or uncertain response.
        const uploadId = imageUploadId || crypto.randomUUID();
        setImageUploadId(uploadId);

        const formData = new FormData();
        formData.append("image", imageFile);
        formData.append("upload_id", uploadId);
        formData.append("alt_text", imageAltText.trim());
        formData.append("display_order", imageDisplayOrder);
        formData.append("is_primary", String(imageIsPrimary));

        setImageUploading(true);
        setImageUploadError("");

        try {
            const response = await apiFetch(
                `/api/catalog/products/${selectedProduct.id}/images/`,
                { method: "POST", body: formData }
            );
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    getApiError(data, "Unable to upload image.")
                );
            }

            // The server confirmed the upload. The retry state can now be cleared.
            setImageFile(null);
            setImageUploadId(null);
            setImageAltText("");
            setImageDisplayOrder("0");
            setImageIsPrimary(false);
            setImagePreviewUrl("");
            setImageInputKey((current) => current + 1);

            await handleManageImages(selectedProduct);
        } catch (err) {
            // Preserve the original file, metadata and upload ID for a safe retry.
            setImageUploadError(err.message);
        } finally {
            setImageUploading(false);
        }
    };

    // ----- Existing product batch image upload -----

const handleSelectManagerBatchImages = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";

    if (!files.length) return;

    const hasAttemptedUploads = managerBatchQueue.some((image) =>
        ["uploading", "uploaded", "failed"].includes(image.status)
    );

    if (
        managerBatchUploading ||
        hasAttemptedUploads ||
        imageUploading ||
        imageUploadId !== null ||
        imageFile ||
        showImageCropper ||
        showManagerBatchCropper
    ) {
        setManagerBatchUploadError(
            "Finish the current upload or crop operation before adding more images."
        );
        return;
    }

    const invalidFile = files.find(
        (file) => !file.type.startsWith("image/")
    );

    if (invalidFile) {
        setManagerBatchUploadError(
            `${invalidFile.name} is not a valid image file.`
        );
        return;
    }

    const highestDisplayOrder = productImages.reduce(
        (highest, image) =>
            Math.max(highest, Number(image.display_order) || 0),
        -1
    );

    const newQueue = files.map((file, index) => ({
        key: crypto.randomUUID(),
        originalFile: file,
        croppedFile: null,
        uploadId: crypto.randomUUID(),
        altText: file.name
            .replace(/\.[^/.]+$/, "")
            .replace(/[_-]+/g, " ")
            .trim(),
        displayOrder:
            highestDisplayOrder + managerBatchQueue.length + index + 1,
        isPrimary: false,
        status: "needs_crop",
        error: "",
    }));

    // Append, preserving anything already selected and cropped.
    setManagerBatchQueue((current) => [...current, ...newQueue]);

    setManagerBatchUploadError("");
    setManagerBatchUploadProgress("");
};
const handleStartManagerBatchCropping = () => {
    const nextIndex = managerBatchQueue.findIndex(
        (image) => !image.croppedFile
    );

    if (nextIndex === -1) return;

    setManagerBatchCropIndex(nextIndex);
    setManagerBatchCropPreviewUrl(
        URL.createObjectURL(
            managerBatchQueue[nextIndex].originalFile
        )
    );
    setShowManagerBatchCropper(true);
};

const handleApplyManagerBatchImageCrop = (croppedFile) => {
    const updatedQueue = managerBatchQueue.map((image, index) =>
        index === managerBatchCropIndex
            ? {
                  ...image,
                  croppedFile,
                  status: "ready",
                  error: "",
              }
            : image
    );

    setManagerBatchQueue(updatedQueue);

    const nextIndex = updatedQueue.findIndex(
        (image) => !image.croppedFile
    );

    if (nextIndex !== -1) {
        setManagerBatchCropIndex(nextIndex);
        setManagerBatchCropPreviewUrl(
            URL.createObjectURL(
                updatedQueue[nextIndex].originalFile
            )
        );
    } else {
        setShowManagerBatchCropper(false);
        setManagerBatchCropPreviewUrl("");
    }
};

const handleCancelManagerBatchImageCrop = () => {
    // Keep already-cropped files. The user can resume cropping later.
    setShowManagerBatchCropper(false);
    setManagerBatchCropPreviewUrl("");
};

const handleDiscardManagerBatch = () => {
    const hasAttemptedUploads = managerBatchQueue.some((image) =>
        ["uploading", "uploaded", "failed"].includes(image.status)
    );

    if (hasAttemptedUploads) {
        setManagerBatchUploadError(
            "This batch has already started uploading. Retry the remaining images so their upload IDs remain safe."
        );
        return;
    }

    setManagerBatchQueue([]);
    setManagerBatchCropIndex(0);
    setManagerBatchCropPreviewUrl("");
    setShowManagerBatchCropper(false);
    setManagerBatchUploadError("");
    setManagerBatchUploadProgress("");
};

const handleUploadManagerBatchImages = async () => {
    if (!selectedProduct || managerBatchQueue.length === 0) return;

    if (managerBatchQueue.some((image) => !image.croppedFile)) {
        setManagerBatchUploadError(
            "Crop all selected images before starting the upload."
        );
        return;
    }

    setManagerBatchUploading(true);
    setManagerBatchUploadError("");
    setManagerBatchUploadProgress("");

    let uploadedCount = managerBatchQueue.filter(
        (image) => image.status === "uploaded"
    ).length;
    let failedImage = null;

    try {
        for (const image of managerBatchQueue) {
            // A retry must skip images already confirmed by the server.
            if (image.status === "uploaded") continue;

            setManagerBatchUploadProgress(
                `Uploading ${uploadedCount + 1} of ${managerBatchQueue.length}: ${image.originalFile.name}`
            );

            setManagerBatchQueue((current) =>
                current.map((item) =>
                    item.key === image.key
                        ? { ...item, status: "uploading", error: "" }
                        : item
                )
            );

            const formData = new FormData();
            formData.append("image", image.croppedFile);
            formData.append("upload_id", image.uploadId);
            formData.append("alt_text", image.altText);
            formData.append("display_order", String(image.displayOrder));
            formData.append("is_primary", String(image.isPrimary));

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
                    throw new Error(
                        getApiError(data, "Unable to upload image.")
                    );
                }

                uploadedCount += 1;

                setManagerBatchQueue((current) =>
                    current.map((item) =>
                        item.key === image.key
                            ? { ...item, status: "uploaded", error: "" }
                            : item
                    )
                );
            } catch (err) {
                failedImage = {
                    key: image.key,
                    name: image.originalFile.name,
                    message: err.message,
                };

                // Keep the exact cropped file, metadata and upload ID.
                setManagerBatchQueue((current) =>
                    current.map((item) =>
                        item.key === image.key
                            ? {
                                  ...item,
                                  status: "failed",
                                  error: err.message,
                              }
                            : item
                    )
                );

                // Stop here. A later retry skips confirmed uploads.
                break;
            }
        }

        await handleManageImages(selectedProduct);

        if (failedImage) {
            setManagerBatchUploadError(
                `${failedImage.name}: ${failedImage.message} The other confirmed uploads are safe. Retry the batch to continue from this image.`
            );
            setManagerBatchUploadProgress(
                `${uploadedCount} of ${managerBatchQueue.length} images uploaded.`
            );
        } else {
            setManagerBatchQueue([]);
            setManagerBatchUploadProgress(
                `Successfully uploaded ${uploadedCount} image(s).`
                );
            }
        } finally {
        setManagerBatchUploading(false);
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
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ is_primary: true }),
                }
            );
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(getApiError(data, "Unable to update primary image."));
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
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        alt_text: editingImageAltText.trim(),
                        display_order: displayOrder,
                    }),
                }
            );
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(getApiError(data, "Unable to update image details."));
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
    if (managerBatchUploading) {
        setManagerBatchUploadError(
            "Images are currently uploading. Please let the upload finish."
        );
        return;
    }

    if (imageUploading) {
        setImageUploadError(
            "An image is currently uploading. Please let the upload finish."
        );
        return;
    }

    const batchHasAttemptedUploads = managerBatchQueue.some((image) =>
        ["uploading", "uploaded", "failed"].includes(image.status)
    );

    if (batchHasAttemptedUploads) {
        setManagerBatchUploadError(
            "This batch has already started uploading. Retry the remaining images before closing the manager."
        );
        return;
    }

    if (managerBatchQueue.length > 0) {
        setManagerBatchUploadError(
            "You still have selected images. Discard Batch to clear them before closing the manager."
        );
        return;
    }

    if (imageUploadId !== null) {
        setImageUploadError(
            "An image upload is pending. Retry it before closing the manager."
        );
        return;
    }

    setShowImages(false);
    setSelectedProduct(null);
    setImageFile(null);
    setImageUploadId(null);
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

    setManagerBatchQueue([]);
    setManagerBatchCropIndex(0);
    setManagerBatchCropPreviewUrl("");
    setShowManagerBatchCropper(false);
    setManagerBatchUploadProgress("");
    setManagerBatchUploadError("");
};

    const handleDeleteImage = async () => {
        if (!selectedProduct || !imageToDelete) return;

        const imageId = imageToDelete.id;

        if (selectedProduct.is_published && productImages.length === 1) {
            setImagesError("Unpublish this product before deleting its last image.");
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
                throw new Error(getApiError(data, "Unable to delete image."));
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

    // ----- Variant management -----

    const resetVariantForm = () => {
        setVariantName("");
        setVariantSku("");
        setVariantCondition("new");
        setVariantGrade("");
        setVariantPrice("");
        setVariantCompareAtPrice("");
        setVariantStock("0");
        setEditingVariantId(null);
        setVariantFormError("");
    };

    const handleEditVariant = (variant) => {
        setEditingVariantId(variant.id);
        setVariantName(variant.name);
        setVariantSku(variant.sku);
        setVariantCondition(variant.condition);
        setVariantGrade(variant.condition_grade || "");
        setVariantPrice(String(variant.price));
        setVariantCompareAtPrice(variant.compare_at_price ?? "");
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

        if (variantCondition === "pre_owned" && !variantGrade) {
            setVariantFormError("Select a condition grade for pre-owned products.");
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
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    sku,
                    condition: variantCondition,
                    condition_grade: variantCondition === "pre_owned" ? variantGrade : "",
                    price: variantPrice,
                    compare_at_price: variantCompareAtPrice.trim()
                        ? variantCompareAtPrice
                        : null,
                    stock: Number(variantStock),
                }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(getApiError(data, "Unable to save variant."));
            }

            resetVariantForm();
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
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ is_active: !variant.is_active }),
                }
            );
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(getApiError(data, "Unable to update variant status."));
            }

            await handleManageVariants(selectedProduct);
        } catch (err) {
            setVariantsError(err.message);
        } finally {
            setVariantUpdatingId(null);
        }
    };

    // ----- Product actions -----

    const handleToggleProductStatus = async (product, field) => {
        if (!["is_active", "is_published"].includes(field)) return;

        setStatusUpdatingId(product.id);
        setActionError("");

        try {
            const response = await apiFetch(
                `/api/catalog/products/${product.id}/`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ [field]: !product[field] }),
                }
            );
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(getApiError(data, "Unable to update product status."));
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

        if (productToDelete.id === pendingImageUploadProductId) {
            setActionError("Finish or resume the pending image uploads before deleting this product.");
            setProductToDelete(null);
            return;
        }

        setProductDeleting(true);
        setActionError("");

        try {
            const response = await apiFetch(
                `/api/catalog/products/${productToDelete.id}/`,
                { method: "DELETE" }
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(getApiError(data, "Unable to delete product."));
            }

            setProductToDelete(null);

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
        // Do not switch products while an earlier creation still has image uploads pending.
        if (pendingImageUploadProductId !== null) {
            setActionError(
                "Resume and complete the pending product image uploads before editing another product."
            );
            return;
        }

        setProductLoading(true);
        setFormError("");

        try {
            const response = await apiFetch(`/api/catalog/products/${product.id}/`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Unable to load product details.");
            }

            setEditingProductId(data.id);
            setProductName(data.name || "");
            setProductBrand(data.brand || "");
            setCategoryId(String(data.category ?? ""));
            setProductDescription(data.description || "");
            setHighlightsInput(
                Array.isArray(data.highlights) ? data.highlights.join("\n") : ""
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

        const isEditing = editingProductId !== null;
        const existingProductId = editingProductId ?? pendingImageUploadProductId;
        const isUpdating = existingProductId !== null;

        // Every selected image must be cropped before the product is submitted.
        if (
            !isEditing &&
            creationImageFiles.length > 0 &&
            (
                creationCroppedImages.length !== creationImageFiles.length ||
                creationCroppedImages.some((file) => !file) ||
                creationImageUploadIds.length !== creationImageFiles.length ||
                creationImageUploadIds.some((id) => !id)
            )
        ) {
            setFormError("Please crop every selected image before saving.");
            return;
        }

        const highlights = highlightsInput
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean);

        const url = isUpdating
            ? `/api/catalog/products/${existingProductId}/`
            : "/api/catalog/products/";

        setSubmitting(true);
        setFormError("");
        setCreationImageUploadProgress("");

        try {
            // Create the product once, or update the same product on a retry.
            const response = await apiFetch(url, {
                method: isUpdating ? "PATCH" : "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(isUpdating
                        ? {}
                        : { "Idempotency-Key": creationKey }),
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
                throw new Error(getApiError(data, "Unable to save product."));
            }

            const productId = isUpdating ? existingProductId : data.id;
            if (!productId) {
                throw new Error("Product was saved, but its ID was not returned.");
            }

            // Image uploads are only part of new-product creation, not product editing.
            if (!isEditing && creationImageFiles.length > 0) {
                // Keep the product ID so failed image uploads can be resumed.
                setPendingImageUploadProductId(productId);

                // Each image has a stable UUID. If the browser loses the response,
                // retrying the same request returns the existing image instead of
                // creating a duplicate.
                for (let index = 0; index < creationCroppedImages.length; index++) {
                    const originalFile = creationImageFiles[index];
                    const croppedFile = creationCroppedImages[index];
                    const uploadId = creationImageUploadIds[index];

                    if (!uploadId) {
                        throw new Error(`Upload ID missing for image ${index + 1}.`);
                    }

                    const altText = (
                        `Initial upload ${index + 1}: ${originalFile.name}`
                    ).slice(0, 200);

                    setCreationImageUploadProgress(
                        `Uploading image ${index + 1} of ${creationCroppedImages.length}: ${originalFile.name}`
                    );

                    const formData = new FormData();
                    formData.append("image", croppedFile);
                    formData.append("upload_id", uploadId);
                    formData.append("alt_text", altText);
                    formData.append("display_order", String(index));
                    formData.append("is_primary", "false");

                    let uploadResponse;
                    try {
                        uploadResponse = await apiFetch(
                            `/api/catalog/products/${productId}/images/`,
                            { method: "POST", body: formData }
                        );
                    } catch (uploadError) {
                        setCreationImageUploadProgress(
                            "Upload response was interrupted. Retry will reuse the same upload IDs."
                        );
                        throw new Error(
                            `Upload status for "${originalFile.name}" could not be confirmed. ${uploadError.message}`,
                            { cause: uploadError }
                        );
                    }

                    const uploadData = await uploadResponse.json().catch(() => ({}));
                    if (!uploadResponse.ok) {
                        const message = getApiError(
                            uploadData,
                            "Unable to upload image."
                        );

                        setCreationUploadedCount(index);
                        setCreationImageUploadProgress(
                            `${index} of ${creationCroppedImages.length} images uploaded. Retry after resolving the error.`
                        );
                        throw new Error(
                            `Product saved, but image ${index + 1} ("${originalFile.name}") failed: ${message}`
                        );
                    }

                    // Both 201 (new image) and 200 (idempotent retry) are success.
                    setCreationUploadedCount(index + 1);
                    setCreationImageUploadProgress(
                        `Uploaded ${index + 1} of ${creationCroppedImages.length} images.`
                    );
                }
            }

            // Everything completed. Clear the product form and pending upload state.
            setProductName("");
            setProductBrand("");
            setCategoryId("");
            setProductDescription("");
            setHighlightsInput("");
            setCreationImageFiles([]);
            setCreationCroppedImages([]);
            setCreationImageUploadIds([]);
            setCreationCropIndex(0);
            setCreationCropPreviewUrl("");
            setShowCreationImageCropper(false);
            setCreationImageUploadProgress("");
            setCreationUploadedCount(0);
            setPendingImageUploadProductId(null);
            setCreationKey(crypto.randomUUID());
            setShowProductForm(false);
            setSearchInput("");
            setSearchTerm("");
            setCurrentPage(1);
            setEditingProductId(null);
            setRefreshKey((current) => current + 1);
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    // ----- Load categories and products -----

    useEffect(() => {
        let cancelled = false;

        const fetchCategories = async () => {
            setFormLoading(true);
            setFormError("");

            try {
                const response = await apiFetch("/api/catalog/categories/?page_size=50");
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.detail || "Unable to load categories.");
                }

                if (!cancelled) {
                    setCategories(data.results || []);
                }
            } catch (err) {
                if (!cancelled) setFormError(err.message);
            } finally {
                if (!cancelled) setFormLoading(false);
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
                if (searchTerm) params.set("search", searchTerm);
                params.set("page", String(currentPage));

                const response = await apiFetch(
                    `/api/catalog/products/?${params.toString()}`
                );
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.detail || "Unable to load products.");
                }

                if (!cancelled) {
                    setProducts(data.results || []);
                    setTotalCount(data.count ?? 0);
                    setTotalPages(Math.max(1, Math.ceil((data.count ?? 0) / PAGE_SIZE)));
                }
            } catch (err) {
                if (!cancelled) setError(err.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchProducts();
        return () => {
            cancelled = true;
        };
    }, [apiFetch, searchTerm, currentPage, refreshKey]);

    const handleOpenProductForm = () => {
        // A pending creation must keep its form values and selected local files.
        if (pendingImageUploadProductId !== null) {
            setEditingProductId(null);
            setShowProductForm(true);
            setFormError("");
            return;
        }

        setEditingProductId(null);
        setProductName("");
        setProductBrand("");
        setCategoryId("");
        setProductDescription("");
        setHighlightsInput("");
        setFormError("");
        setCreationImageFiles([]);
        setCreationCroppedImages([]);
        setCreationImageUploadIds([]);
        setCreationCropIndex(0);
        setCreationCropPreviewUrl("");
        setShowCreationImageCropper(false);
        setCreationImageUploadProgress("");
        setCreationUploadedCount(0);
        setShowProductForm(true);
    };

    return (
        <AdminLayout>
            <div className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">Product Management</h1>

                        {actionError && (
                            <div className="mt-3 flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-4">
                                <p className="text-sm text-red-700">{actionError}</p>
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
                        onClick={handleOpenProductForm}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
                    >
                        {pendingImageUploadProductId !== null
                            ? "Resume Product Setup"
                            : "+ Add Product"}
                    </button>
                </div>

                <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-3">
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
                {error && <p className="text-red-600">{error}</p>}

                {!loading && !error && (
                    <div className="rounded-xl border bg-white p-6">
                        <p className="text-sm text-slate-500">Total products: {totalCount}</p>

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
                                            <td className="p-4 font-medium">{product.name}</td>
                                            <td className="p-4">{product.brand}</td>
                                            <td className="p-4">{product.category_name}</td>
                                            <td className="p-4">{product.variants_count}</td>
                                            <td className="p-4">
                                                <span className={product.total_stock === 0
                                                    ? "font-medium text-red-600"
                                                    : "font-medium text-slate-700"}
                                                >
                                                    {product.total_stock}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <span className={`rounded-full px-2 py-1 text-xs font-medium ${product.is_active
                                                    ? "bg-green-100 text-green-700"
                                                    : "bg-red-100 text-red-700"}`}
                                                >
                                                    {product.is_active ? "Active" : "Inactive"}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <span className={`rounded-full px-2 py-1 text-xs font-medium ${product.is_published
                                                    ? "bg-blue-100 text-blue-700"
                                                    : "bg-slate-100 text-slate-600"}`}
                                                >
                                                    {product.is_published ? "Published" : "Draft"}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={productLoading || pendingImageUploadProductId !== null}
                                                        onClick={() => handleEditProduct(product)}
                                                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={statusUpdatingId !== null}
                                                        onClick={() => handleToggleProductStatus(product, "is_active")}
                                                        className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                                                    >
                                                        {statusUpdatingId === product.id
                                                            ? "Updating..."
                                                            : product.is_active ? "Deactivate" : "Activate"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={statusUpdatingId !== null}
                                                        onClick={() => handleToggleProductStatus(product, "is_published")}
                                                        className="rounded-lg border border-purple-300 px-3 py-1.5 text-sm text-purple-700 hover:bg-purple-50 disabled:opacity-50"
                                                    >
                                                        {statusUpdatingId === product.id
                                                            ? "Updating..."
                                                            : product.is_published ? "Unpublish" : "Publish"}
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
                                                        disabled={productDeleting || product.id === pendingImageUploadProductId}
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

                {/* Product create/edit modal */}
                {showProductForm && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="product-form-title"
                            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
                        >
                            <h2 id="product-form-title" className="mb-5 text-xl font-semibold">
                                {editingProductId !== null
                                    ? "Edit Product"
                                    : pendingImageUploadProductId !== null
                                        ? "Resume Product Setup"
                                        : "Add Product"}
                            </h2>

                            <form onSubmit={handleCreateProduct} className="space-y-4">
                                <div>
                                    <label htmlFor="productName">Product Name</label>
                                    <input
                                        id="productName"
                                        type="text"
                                        maxLength={200}
                                        required
                                        value={productName}
                                        onChange={(event) => setProductName(event.target.value)}
                                        className="mt-1 w-full rounded-lg border p-2"
                                        placeholder="e.g. Sony Alpha 7 IV"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="productBrand">Brand</label>
                                    <input
                                        id="productBrand"
                                        type="text"
                                        maxLength={120}
                                        required
                                        value={productBrand}
                                        onChange={(event) => setProductBrand(event.target.value)}
                                        className="mt-1 w-full rounded-lg border p-2"
                                        placeholder="e.g. Sony"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="productCategory">Category</label>
                                    <select
                                        id="productCategory"
                                        required
                                        value={categoryId}
                                        onChange={(event) => setCategoryId(event.target.value)}
                                        disabled={formLoading}
                                        className="mt-1 w-full rounded-lg border p-2"
                                    >
                                        <option value="">
                                            {formLoading ? "Loading categories..." : "Select a category"}
                                        </option>
                                        {categories.map((category) => (
                                            <option key={category.id} value={category.id}>
                                                {category.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor="productDescription">Description</label>
                                    <textarea
                                        id="productDescription"
                                        rows={3}
                                        value={productDescription}
                                        onChange={(event) => setProductDescription(event.target.value)}
                                        className="mt-1 w-full rounded-lg border p-2"
                                        placeholder="Describe the product..."
                                    />
                                </div>

                                <div>
                                    <label htmlFor="productHighlights">Product Highlights</label>
                                    <textarea
                                        id="productHighlights"
                                        rows={4}
                                        value={highlightsInput}
                                        onChange={(event) => setHighlightsInput(event.target.value)}
                                        className="mt-1 w-full rounded-lg border p-2"
                                        placeholder="One highlight per line"
                                    />
                                    <p className="mt-1 text-xs text-slate-500">
                                        Enter each product highlight on a separate line.
                                    </p>
                                </div>

                                {/* Multiple images can be selected and cropped one at a time. */}
                                {editingProductId === null && (
                                    <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                                        <div>
                                            <h3 className="font-semibold text-slate-800">Product Images</h3>
                                            <p className="mt-1 text-xs text-slate-500">
    Select images one at a time or together. You can add more images
    before or after cropping.
</p>
                                        </div>

                                        {showCreationImageCropper && creationCropPreviewUrl ? (
                                            <div className="space-y-3">
                                                <p className="text-sm font-medium text-blue-700">
                                                    Cropping image {creationCropIndex + 1} of {creationImageFiles.length}
                                                </p>
                                                <ImageCropper
                                                    imageSrc={creationCropPreviewUrl}
                                                    originalFileName={creationImageFiles[creationCropIndex]?.name || "product-image"}
                                                    onApply={handleApplyCreationImageCrop}
                                                    onCancel={handleCancelCreationImageCropping}
                                                />
                                            </div>
                                        ) : (
                                            <>
                                                <div>
                                                    <label
                                                        htmlFor="creationProductImages"
                                                        className="block text-sm font-medium text-slate-700"
                                                    >
                                                        {creationImageFiles.length > 0 ? "Add More Images" : "Select Images"}
                                                    </label>
                                                    <input
                                                        id="creationProductImages"
                                                        type="file"
                                                        accept="image/*"
                                                        multiple
                                                        disabled={submitting || pendingImageUploadProductId !== null}
                                                        onChange={handleSelectCreationImages}
                                                        className="mt-2 block w-full text-sm"
                                                    />
                                                </div>

                                                {creationImageFiles.length > 0 && (
                                                    <div className="space-y-3">
                                                        <p className="text-sm font-medium text-slate-700">
                                                            {creationImageFiles.length} image(s) selected
                                                        </p>
                                                        <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border bg-white p-3">
                                                            {creationImageFiles.map((file, index) => (
                                                                <div
    key={`${file.name}-${index}`}
    className="flex items-center justify-between gap-3 text-xs text-slate-600"
>
    <span className="truncate">
        {index + 1}. {file.name}
    </span>

    <span className="shrink-0 font-medium">
        {creationCroppedImages[index]
            ? "Cropped"
            : "Pending crop"}
    </span>
</div>
                                                            ))}
                                                        </div>

                                                        {creationImageFiles.length > 0 && (
                                                            <p className="text-sm text-emerald-700">
                                                              {creationCroppedImages.filter(Boolean).length} of{" "}
{creationImageFiles.length} images cropped.
                                                            </p>
                                                        )}

                                                        {creationImageFiles.some(
    (_, index) => !creationCroppedImages[index]
) && (
    <button
        type="button"
        disabled={
            submitting ||
            pendingImageUploadProductId !== null ||
            showCreationImageCropper
        }
        onClick={startCreationImageCropping}
        className="rounded-lg border border-blue-300 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
    >
        {creationCroppedImages.some(Boolean)
            ? "Continue Cropping Images"
            : "Start Cropping Images"}
    </button>
)}
                                                    </div>
                                                )}
                                            </>
                                        )}

                                        {creationImageUploadProgress && (
                                            <p role="status" className="text-sm text-blue-700">
                                                {creationImageUploadProgress}
                                            </p>
                                        )}
                                        {creationUploadedCount > 0 && (
                                            <p className="text-sm text-emerald-700">
                                                {creationUploadedCount} of {creationImageFiles.length} images uploaded.
                                            </p>
                                        )}
                                    </section>
                                )}

                                {formError && <p className="text-sm text-red-600">{formError}</p>}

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
                                            ? pendingImageUploadProductId !== null
                                                ? "Uploading Images..."
                                                : editingProductId !== null
                                                    ? "Updating..."
                                                    : "Creating..."
                                            : pendingImageUploadProductId !== null
                                                ? "Retry Image Uploads"
                                                : editingProductId !== null
                                                    ? "Update Product"
                                                    : "Create Product"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Variant manager modal */}
                {showVariants && selectedProduct && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="variants-title"
                            className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
                        >
                            <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-5 flex items-center justify-between bg-white px-6 pb-4 pt-6">
                                <div>
                                    <h2 id="variants-title" className="text-xl font-semibold">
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
                                            setShowVariantForm(false);
                                            setSelectedProduct(null);
                                            resetVariantForm();
                                        }}
                                        className="rounded-lg border px-3 py-2 hover:bg-slate-100"
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            resetVariantForm();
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
                                    <h3 className="text-lg font-semibold">
                                        {editingVariantId !== null ? "Edit Product Variant" : "Add Product Variant"}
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
                                            <label htmlFor="variantComparePrice">Compare-at Price (₹)</label>
                                            <input
                                                id="variantComparePrice"
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                value={variantCompareAtPrice}
                                                onChange={(event) => setVariantCompareAtPrice(event.target.value)}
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
                                        <p className="text-sm text-red-600">{variantFormError}</p>
                                    )}
                                    <div className="flex justify-end gap-3">
                                        <button
                                            type="button"
                                            disabled={variantSubmitting}
                                            onClick={() => {
                                                setShowVariantForm(false);
                                                resetVariantForm();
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

                            {variantsLoading && <p className="py-6 text-center">Loading variants...</p>}
                            {variantsError && <p className="text-red-600">{variantsError}</p>}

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
                                                    <tr key={variant.id} className="border-t border-slate-100">
                                                        <td className="p-3 font-medium">{variant.name}</td>
                                                        <td className="p-3">{variant.sku}</td>
                                                        <td className="p-3">{variant.condition}</td>
                                                        <td className="p-3">{variant.condition_grade || "—"}</td>
                                                        <td className="p-3">
                                                            ₹{Number(variant.price).toLocaleString("en-IN")}
                                                        </td>
                                                        <td className="p-3">{variant.stock}</td>
                                                        <td className="p-3">{variant.is_active ? "Active" : "Inactive"}</td>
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
                                                                        : variant.is_active ? "Deactivate" : "Activate"}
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

                {/* Existing product image manager modal */}
                {showImages && selectedProduct && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="images-title"
                            className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
                        >
                            <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-5 flex items-center justify-between bg-white px-6 pb-4 pt-6">
                                <div>
                                    <h2 id="images-title" className="text-xl font-semibold">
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

                            <div className="mb-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
    <div>
        <h3 className="text-lg font-semibold">
            Upload Multiple Product Images
        </h3>
        <p className="mt-1 text-sm text-slate-600">
            Select images one at a time or together. You can add more
before cropping and uploading.
        </p>
    </div>

    <div>
        <label
            htmlFor="productImageBatchFiles"
            className="text-sm font-medium text-blue-600"
        >
            {managerBatchQueue.length > 0
    ? "Add More Images"
    : "Select Images"}
        </label>

        <input
            id="productImageBatchFiles"
            type="file"
            accept="image/*"
            multiple
            disabled={
                managerBatchUploading ||
                managerBatchQueue.some((image) =>
                    ["uploading", "uploaded", "failed"].includes(image.status)
                    ) ||
                imageUploading ||
                imageUploadId !== null ||
                Boolean(imageFile) ||
                showImageCropper ||
                showManagerBatchCropper
            }
            onChange={handleSelectManagerBatchImages}
            className="mt-1 block w-full text-sm"
        />
    </div>

    {showManagerBatchCropper && managerBatchCropPreviewUrl && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="mb-3 text-sm font-medium">
                Cropping image {managerBatchCropIndex + 1} of{" "}
                {managerBatchQueue.length}
            </p>

            <ImageCropper
                imageSrc={managerBatchCropPreviewUrl}
                originalFileName={
                    managerBatchQueue[managerBatchCropIndex]?.originalFile.name ||
                    "product-image"
                }
                onApply={handleApplyManagerBatchImageCrop}
                onCancel={handleCancelManagerBatchImageCrop}
            />
        </div>
    )}

    {managerBatchQueue.length > 0 && (
        <div className="space-y-3">
            <h4 className="text-sm font-semibold">
                Selected Images ({managerBatchQueue.length})
            </h4>

            <div className="space-y-2">
                {managerBatchQueue.map((image) => (
                    <div
                        key={image.key}
                        className="flex flex-col gap-1 rounded-lg border bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                        <div className="min-w-0">
                            <p className="break-all text-sm font-medium">
                                {image.originalFile.name}
                            </p>
                            <p className="text-xs text-slate-500">
                                {(image.originalFile.size / 1024).toFixed(1)} KB
                            </p>
                            {image.error && (
                                <p className="mt-1 text-xs text-red-600">
                                    {image.error}
                                </p>
                            )}
                        </div>

                        <span className="text-xs font-medium">
                            {image.status === "needs_crop"
                                ? "Awaiting crop"
                                : image.status === "ready"
                                  ? "Ready"
                                  : image.status === "uploading"
                                    ? "Uploading"
                                    : image.status === "uploaded"
                                      ? "Uploaded"
                                      : image.status === "failed"
                                        ? "Failed"
                                        : image.status}
                        </span>
                    </div>
                ))}
            </div>

            {managerBatchQueue.some((image) => !image.croppedFile) &&
                !showManagerBatchCropper && (
                    <button
                        type="button"
                        onClick={handleStartManagerBatchCropping}
                        disabled={managerBatchUploading}
                        className="rounded-lg border border-blue-600 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                    >
                        Continue Cropping
                    </button>
                )}

            {!managerBatchQueue.some((image) => !image.croppedFile) && (
                <button
                    type="button"
                    onClick={handleUploadManagerBatchImages}
                    disabled={managerBatchUploading}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                    {managerBatchUploading
                        ? "Uploading..."
                        : managerBatchQueue.some(
                              (image) => image.status === "failed"
                          )
                          ? "Retry Remaining Uploads"
                          : `Upload ${managerBatchQueue.filter(
                                (image) => image.status !== "uploaded"
                            ).length} Images`}
                </button>
            )}

            <button
                type="button"
                onClick={handleDiscardManagerBatch}
                disabled={
                    managerBatchUploading ||
                    managerBatchQueue.some((image) =>
                        ["uploading", "uploaded", "failed"].includes(image.status)
                    )
                }
                className="ml-2 rounded-lg border px-4 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
            >
                Discard Batch
            </button>
        </div>
    )}

    {managerBatchUploadProgress && (
        <p className="text-sm text-green-700">
            {managerBatchUploadProgress}
        </p>
    )}

    {managerBatchUploadError && (
        <p className="text-sm text-red-600">
            {managerBatchUploadError}
        </p>
    )}
</div>

                            {managerBatchQueue.length > 0 ? null : showImageCropper && imagePreviewUrl ? (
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
                                    <h3 className="text-lg font-semibold">Upload Product Image</h3>
                                    <div className="bg-slate-100">
                                        <label htmlFor="productImageFile" className="text-blue-600">
                                            Select Image
                                        </label>
                                        <input
                                            key={imageInputKey}
                                            id="productImageFile"
                                            type="file"
                                            accept="image/*"
                                            disabled={
    imageUploading ||
    imageUploadId !== null ||
    managerBatchQueue.length > 0 ||
    managerBatchUploading
}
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
                                        <label htmlFor="imageAltText">Image Description</label>
                                        <input
                                            id="imageAltText"
                                            type="text"
                                            value={imageAltText}
                                            disabled={imageUploadId !== null}
                                            onChange={(event) => setImageAltText(event.target.value)}
                                            className="mt-1 w-full rounded-lg border p-2"
                                            placeholder="e.g. Front view of Canon EOS R6 Mark II"
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor="imageDisplayOrder">Display Order</label>
                                        <input
                                            id="imageDisplayOrder"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={imageDisplayOrder}
                                            disabled={imageUploadId !== null}
                                            onChange={(event) => setImageDisplayOrder(event.target.value)}
                                            className="mt-1 w-full rounded-lg border p-2"
                                        />
                                    </div>

                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={imageIsPrimary}
                                            disabled={imageUploadId !== null}
                                            onChange={(event) => setImageIsPrimary(event.target.checked)}
                                        />
                                        Set as primary image
                                    </label>

                                    {imageUploadError && (
                                        <p className="text-sm text-red-600">{imageUploadError}</p>
                                    )}

                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={
    imageUploading ||
    !imageFile ||
    managerBatchQueue.length > 0 ||
    managerBatchUploading
}
                                            className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                                        >
                                            {imageUploading
                                                ? "Uploading..."
                                                : imageUploadId !== null
                                                    ? "Retry Upload"
                                                    : "Upload Image"}
                                        </button>
                                    </div>
                                </form>
                            )}

                            {imagesLoading && (
                                <p className="py-8 text-center">Loading product images...</p>
                            )}
                            {imagesError && <p className="text-red-600">{imagesError}</p>}

                            {!imagesLoading && (productImages.length > 0 || !imagesError) && (
                                <>
                                    {productImages.length === 0 ? (
                                        <p className="py-8 text-center text-slate-500">
                                            This product has no images yet.
                                        </p>
                                    ) : (
                                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
                                            {productImages.map((image) => (
                                                <div key={image.id} className="overflow-hidden rounded-xl border">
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
                                                                        onChange={(event) => setEditingImageAltText(event.target.value)}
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
                                                                        onChange={(event) => setEditingImageDisplayOrder(event.target.value)}
                                                                        className="mt-1 w-full rounded-lg border p-2 text-sm"
                                                                    />
                                                                </div>
                                                                {imageEditError && (
                                                                    <p className="text-sm text-red-600">{imageEditError}</p>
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
                                                                        {updatingImageId === image.id ? "Saving..." : "Save Details"}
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
                                                                            if (selectedProduct.is_published && productImages.length === 1) {
                                                                                setImagesError(
                                                                                    "Unpublish this product before deleting its last image."
                                                                                );
                                                                                return;
                                                                            }
                                                                            setImageToDelete(image);
                                                                        }}
                                                                        className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                                                                    >
                                                                        {deletingImageId === image.id ? "Deleting..." : "Delete Image"}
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
                    message={imageToDelete
                        ? `Are you sure you want to permanently delete "${imageToDelete.alt_text || "this image"}"?`
                        : ""}
                    confirmText="Delete Image"
                    cancelText="Keep Image"
                    loading={deletingImageId !== null}
                    onConfirm={handleDeleteImage}
                    onCancel={() => setImageToDelete(null)}
                />

                <ConfirmationDialog
                    isOpen={productToDelete !== null}
                    title="Delete product?"
                    message={productToDelete
                        ? `Are you sure you want to delete "${productToDelete.name}"? It will be removed from the active catalogue.`
                        : ""}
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
