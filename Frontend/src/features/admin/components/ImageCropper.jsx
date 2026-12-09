
import { useState } from "react";
import Cropper from "react-easy-crop";

const loadImage = (imageSrc) => {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = () => reject(
            new Error("Unable to load the selected image.")
        );

        image.src = imageSrc;
    });
};

const createCroppedFile = async (
    imageSrc,
    crop,
    originalFileName
) => {
    const image = await loadImage(imageSrc);

    const croppedCanvas = document.createElement("canvas");
    croppedCanvas.width = crop.width;
    croppedCanvas.height = crop.height;

    const croppedContext = croppedCanvas.getContext("2d");

    if (!croppedContext) {
        throw new Error("Unable to process this image.");
    }

    croppedContext.drawImage(
        image,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        crop.width,
        crop.height
    );

    // Resize without enlarging smaller images.
    const maxDimension = 1600;
    const scale = Math.min(
        1,
        maxDimension / Math.max(crop.width, crop.height)
    );

    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = Math.round(crop.width * scale);
    outputCanvas.height = Math.round(crop.height * scale);

    const outputContext = outputCanvas.getContext("2d");

    if (!outputContext) {
        throw new Error("Unable to resize this image.");
    }

    // Use a white background for JPEG output.
    outputContext.fillStyle = "#ffffff";
    outputContext.fillRect(
        0,
        0,
        outputCanvas.width,
        outputCanvas.height
    );

    outputContext.drawImage(
        croppedCanvas,
        0,
        0,
        outputCanvas.width,
        outputCanvas.height
    );

    const blob = await new Promise((resolve) => {
        outputCanvas.toBlob(resolve, "image/jpeg", 0.88);
    });

    if (!blob) {
        throw new Error("Unable to generate the processed image.");
    }

    const baseName =
        originalFileName.replace(/\.[^.]+$/, "") || "product-image";

    return new File(
        [blob],
        `${baseName}-cropped.jpg`,
        {
            type: "image/jpeg",
            lastModified: Date.now(),
        }
    );
};

export default function ImageCropper({
    imageSrc,
    originalFileName,
    onApply,
    onCancel,
}) {
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [aspect, setAspect] = useState(4 / 3);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [cropError, setCropError] = useState("");

    const handleCropComplete = (_, croppedPixels) => {
        setCroppedAreaPixels(croppedPixels);
    };

    const handleApplyCrop = async () => {
        if (!croppedAreaPixels) {
            setCropError("Please select an image crop.");
            return;
        }

        setProcessing(true);
        setCropError("");

        try {
            const croppedFile = await createCroppedFile(
                imageSrc,
                croppedAreaPixels,
                originalFileName
            );

            await onApply(croppedFile);

        } catch (err) {
            setCropError(err.message);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="space-y-4">

            <div className="relative h-80 w-full overflow-hidden rounded-xl bg-slate-900">
                <Cropper
                    image={imageSrc}
                    crop={crop}
                    zoom={zoom}
                    aspect={aspect}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={handleCropComplete}
                />
            </div>

            <div>
                <label htmlFor="cropAspect">
                    Crop Ratio
                </label>

                <select
                    id="cropAspect"
                    value={aspect}
                    onChange={(event) =>
                        setAspect(Number(event.target.value))
                    }
                    className="mt-1 w-full rounded-lg border p-2"
                >
                    <option value={1}>Square (1:1)</option>
                    <option value={4 / 3}>Standard (4:3)</option>
                    <option value={3 / 2}>Classic (3:2)</option>
                    <option value={16 / 9}>Wide (16:9)</option>
                </select>
            </div>

            <div>
                <label htmlFor="cropZoom">
                    Zoom: {zoom.toFixed(1)}x
                </label>

                <input
                    id="cropZoom"
                    type="range"
                    min="1"
                    max="3"
                    step="0.1"
                    value={zoom}
                    onChange={(event) =>
                        setZoom(Number(event.target.value))
                    }
                    className="mt-2 w-full"
                />
            </div>

            {cropError && (
                <p className="text-sm text-red-600">
                    {cropError}
                </p>
            )}

            <div className="flex justify-end gap-3">

                <button
                    type="button"
                    disabled={processing}
                    onClick={onCancel}
                    className="rounded-lg border px-4 py-2 disabled:opacity-50"
                >
                    Cancel
                </button>

                <button
                    type="button"
                    disabled={processing || !croppedAreaPixels}
                    onClick={handleApplyCrop}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                >
                    {processing ? "Processing..." : "Apply Crop"}
                </button>

            </div>
        </div>
    );
}
