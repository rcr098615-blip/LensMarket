import { useState, useEffect, useCallback } from "react";
import {useAuth} from "../../../context/useAuth";
import { apiUrl } from "../../../config/api";


const emptyAddress = {
    label: "home",
    recipient_name: "",
    phone: "",
    address_line1: "",
    address_line2: "",
    landmark: "",
    area: "",
    city: "",
    district: "",
    state: "",
    postal_code: "",
    country: "India",
};

const inputClass =
    "h-11 w-full rounded border border-[#24344d] bg-[#121c2b] px-3 text-sm text-[#F3F1EA] focus:border-[#82b6fd] focus:outline-none focus:ring-2 focus:ring-[#82b6fd]/30";

const labelClass =
    "mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#D6D2C4]";

function getErrorMessage(data) {
    if (data.detail) return data.detail;

    const firstError = Object.values(data).flat()[0];

    return typeof firstError === "string"
        ? firstError
        : "Something went wrong. Please try again.";
}

export default function AddressBook()
{
    const {apiFetch} = useAuth();
    const [addresses, setAddresses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState(emptyAddress);

    const [postOffices, setPostOffices] = useState([]);
    const [selectedPostOffice, setSelectedPostOffice] = useState("");
    const [pincodeLoading, setPincodeLoading] = useState(false);
    const [pincodeError, setPincodeError] = useState("");


    const handlePostOfficeChange = (e) => {
        const index = e.target.value;

        setSelectedPostOffice(index);

        const office = postOffices[Number(index)];

        if (!office) return;

        setFormData((prev) => ({
            ...prev,
            area: office.name || "",
            district: office.district || "",
            state: office.state || "",
            country: office.country || "India",
        }));
    };

    // Load saved addresses
        const loadAddresses = useCallback(async () => {
             try {
            const response = await apiFetch("/api/accounts/addresses/");
            const result = await response.json();

            if (!response.ok) {
            throw new Error(getErrorMessage(result));
            }

            setAddresses(result);
    } catch (error) {
        setError(error.message);
    } finally {
        setLoading(false);
    }
}, [apiFetch]);

    // Automatically look up the PIN code
    useEffect(() => {
        const pincode = formData.postal_code.trim();

        if (!/^\d{6}$/.test(pincode)) 
        {
            return;
        }

        const controller = new AbortController();


        const timer = setTimeout(async () => {
            try {
                const response = await fetch(
                    apiUrl(`/api/accounts/pincode/${pincode}/`),
                    {
                        signal: controller.signal,
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.detail || "Unable to find this PIN code."
                    );
                }

                const offices = result.post_offices || [];

                setPostOffices(offices);

                // Automatically select when only one post office exists.
                if (offices.length === 1) {
                    const office = offices[0];

                    setSelectedPostOffice("0");

                    setFormData((prev) => ({
                        ...prev,
                        area: office.name || "",
                        district: office.district || "",
                        state: office.state || "",
                        country: office.country || "India",
                    }));
                } else if (offices.length === 0) {
                    setPincodeError(
                        "No post offices found for this PIN code."
                    );
                }
            } catch (error) {
                if (error.name !== "AbortError") {
                    setPincodeError(error.message);
                    setPostOffices([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setPincodeLoading(false);
                }
            }
        }, 500);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [formData.postal_code]);

    // Load addresses when the component mounts
// Load addresses when the component mounts
useEffect(() => {
    let cancelled = false;

    apiFetch("/api/accounts/addresses/")
        .then(async (response) => {
            const result = await response.json();

            if (!response.ok) {
                throw new Error(getErrorMessage(result));
            }

            return result;
        })
        .then((result) => {
            if (!cancelled) {
                setAddresses(result);
            }
        })
        .catch((error) => {
            if (!cancelled) {
                setError(error.message);
            }
        })
        .finally(() => {
            if (!cancelled) {
                setLoading(false);
            }
        });

    return () => {
        cancelled = true;
    };
}, [apiFetch]);

    const handleAdd = () => {
        setEditingId(null);
        setFormData({ ...emptyAddress });
        setPostOffices([]);
        setSelectedPostOffice("");
        setPincodeError("");
        setError("");
        setShowForm(true);
        setPincodeLoading(false);
    };

    // Edit an existing address
    const handleEdit = (address) => {
        setEditingId(address.id);
        setPincodeLoading(/^\d{6}$/.test(address.postal_code));

        setFormData({
            label: address.label,
            recipient_name: address.recipient_name,
            phone: address.phone,
            address_line1: address.address_line1,
            address_line2: address.address_line2 || "",
            landmark: address.landmark || "",
            area: address.area || "",
            city: address.city,
            district: address.district || "",
            state: address.state,
            postal_code: address.postal_code,
            country: address.country,
        });

        setPostOffices([]);
        setSelectedPostOffice("");
        setPincodeError("");
        setError("");
        setShowForm(true);
    };

    const handleCancel = () => {
        setShowForm(false);
        setEditingId(null);
        setFormData({ ...emptyAddress });
        setPostOffices([]);
        setSelectedPostOffice("");
        setPincodeError("");
        setError("");
        setPincodeLoading(false);
    };

    // Handle form inputs
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => {
            if (name === "postal_code") {
                return {
                    ...prev,
                    postal_code: value,
                    area: "",
                    district: "",
                    state: "",
                };
            }

            return {
                ...prev,
                [name]: value,
            };
        });

        if (name === "postal_code") {
            setSelectedPostOffice("");
            setPostOffices([]);
            setPincodeError("");
            setPincodeLoading(/^\d{6}$/.test(value.trim()));
        }
    };

    // Save or update an address
    const handleSubmit = async (e) => {
        e.preventDefault();

        setSaving(true);
        setError("");



        const url = editingId
            ? `/api/accounts/addresses/${editingId}/`
            : "/api/accounts/addresses/";

        const method = editingId ? "PATCH" : "POST";

        try {
const response = await apiFetch(url, {
    method,
    headers: {
        "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
});

            const result = await response.json();

            if (!response.ok) {
                throw new Error(getErrorMessage(result));
            }

            setShowForm(false);
            setEditingId(null);
            setFormData({ ...emptyAddress });
            setPostOffices([]);
            setSelectedPostOffice("");
            setPincodeError("");

            await loadAddresses();
        } catch (error) {
            setError(error.message);
        } finally {
            setSaving(false);
        }
    };

    // Set an address as default
    const handleSetDefault = async (addressId) => {
        setSaving(true);
        setError("");


        try {
const response = await apiFetch(
    `/api/accounts/addresses/${addressId}/`,
    {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ is_default: true }),
    }
);

            const result = await response.json();

            if (!response.ok) {
                throw new Error(getErrorMessage(result));
            }

            await loadAddresses();
        } catch (error) {
            setError(error.message);
        } finally {
            setSaving(false);
        }
    };

    // Delete an address
    const handleDelete = async (addressId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this address?"
        );

        if (!confirmed) return;

        setSaving(true);
        setError("");



        try {
const response = await apiFetch(
    `/api/accounts/addresses/${addressId}/`,
    {
        method: "DELETE",
    }
);

            if (!response.ok) {
                const result = await response.json().catch(() => ({}));
                throw new Error(getErrorMessage(result));
            }

            await loadAddresses();
        } catch (error) {
            setError(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="mt-6 w-full rounded-xl border border-[#24344d] bg-[#162032] p-6 shadow-lg shadow-black/20">

            <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-[#A8A498]">
                        Delivery Information
                    </p>

                    <h2 className="mt-1 font-['Newsreader',serif] text-2xl text-[#F3F1EA]">
                        Saved Addresses
                    </h2>
                </div>

                <button
                    type="button"
                    onClick={handleAdd}
                    disabled={saving}
                    className="flex h-10 items-center gap-2 rounded bg-[#F3F1EA] px-3 text-xs font-semibold text-[#101827] transition hover:bg-white disabled:opacity-60"
                >
                    <span className="text-lg">+</span>
                    Add Address
                </button>
            </div>

            {error && (
                <div
                    role="alert"
                    className="mb-4 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-400"
                >
                    {error}
                </div>
            )}

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="mb-5 rounded-lg border border-[#24344d] bg-[#121c2b] p-4"
                >
                    <h3 className="mb-4 font-['Newsreader',serif] text-xl text-[#F3F1EA]">
                        {editingId ? "Edit Address" : "Add New Address"}
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                        {/* Address Type */}
                        <div>
                            <label htmlFor="label" className={labelClass}>
                                Address Type
                            </label>

                            <select
                                id="label"
                                name="label"
                                value={formData.label}
                                onChange={handleChange}
                                className={inputClass}
                            >
                                <option value="home">Home</option>
                                <option value="office">Office</option>
                                <option value="other">Other</option>
                            </select>
                        </div>

                        {/* Recipient Name */}
                        <div>
                            <label
                                htmlFor="recipient_name"
                                className={labelClass}
                            >
                                Recipient Name
                            </label>

                            <input
                                id="recipient_name"
                                name="recipient_name"
                                value={formData.recipient_name}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="Full name"
                                required
                                maxLength={150}
                            />
                        </div>

                        {/* Contact Number */}
                        <div>
                            <label htmlFor="phone" className={labelClass}>
                                Contact Number
                            </label>

                            <input
                                id="phone"
                                name="phone"
                                type="tel"
                                value={formData.phone}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="Phone number"
                                required
                                maxLength={16}
                            />
                        </div>

                        {/* PIN Code */}
                        <div>
                            <label
                                htmlFor="postal_code"
                                className={labelClass}
                            >
                                PIN Code
                            </label>

                            <input
                                id="postal_code"
                                name="postal_code"
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={formData.postal_code}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="Enter 6-digit PIN"
                                required
                            />

                            {pincodeLoading && (
                                <p className="mt-1 text-xs text-[#82b6fd]">
                                    Looking up PIN code...
                                </p>
                            )}

                            {pincodeError && (
                                <p className="mt-1 text-xs text-red-400">
                                    {pincodeError}
                                </p>
                            )}

                            {!pincodeLoading && postOffices.length > 0 && (
                                <p className="mt-1 text-xs text-emerald-400">
                                    PIN code found.
                                </p>
                            )}
                        </div>

                        {/* Area / Post Office */}
                        <div>
                            <label htmlFor="area" className={labelClass}>
                                Area / Post Office
                            </label>

                            {postOffices.length > 0 ? (
                                <select
                                    id="area"
                                    value={
                                        selectedPostOffice ||
                                        (postOffices.some(
                                            (office) =>
                                                office.name === formData.area
                                        )
                                            ? String(
                                                  postOffices.findIndex(
                                                      (office) =>
                                                          office.name ===
                                                          formData.area
                                                  )
                                              )
                                            : "")
                                    }
                                    onChange={handlePostOfficeChange}
                                    className={inputClass}
                                    required
                                >
                                    <option value="">
                                        Select your area
                                    </option>

                                    {postOffices.map((office, index) => (
                                        <option
                                            key={`${office.name}-${index}`}
                                            value={String(index)}
                                        >
                                            {office.name}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    id="area"
                                    name="area"
                                    value={formData.area}
                                    onChange={handleChange}
                                    className={inputClass}
                                    placeholder="Area / locality"
                                />
                            )}
                        </div>

                        {/* Address Line 1 */}
                        <div className="sm:col-span-2">
                            <label
                                htmlFor="address_line1"
                                className={labelClass}
                            >
                                Address Line 1
                            </label>

                            <input
                                id="address_line1"
                                name="address_line1"
                                value={formData.address_line1}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="House number, building, street"
                                required
                                maxLength={255}
                            />
                        </div>

                        {/* Address Line 2 */}
                        <div className="sm:col-span-2">
                            <label
                                htmlFor="address_line2"
                                className={labelClass}
                            >
                                Address Line 2
                            </label>

                            <input
                                id="address_line2"
                                name="address_line2"
                                value={formData.address_line2}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="Apartment, area (optional)"
                                maxLength={255}
                            />
                        </div>

                        {/* Landmark */}
                        <div className="sm:col-span-2">
                            <label
                                htmlFor="landmark"
                                className={labelClass}
                            >
                                Landmark
                            </label>

                            <input
                                id="landmark"
                                name="landmark"
                                value={formData.landmark}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="Nearby landmark (optional)"
                                maxLength={255}
                            />
                        </div>

                        {/* City */}
                        <div>
                            <label htmlFor="city" className={labelClass}>
                                City
                            </label>

                            <input
                                id="city"
                                name="city"
                                value={formData.city}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="City"
                                required
                                maxLength={100}
                            />
                        </div>

                        {/* District */}
                        <div>
                            <label
                                htmlFor="district"
                                className={labelClass}
                            >
                                District
                            </label>

                            <input
                                id="district"
                                name="district"
                                value={formData.district}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="District"
                            />
                        </div>

                        {/* State */}
                        <div>
                            <label htmlFor="state" className={labelClass}>
                                State
                            </label>

                            <input
                                id="state"
                                name="state"
                                value={formData.state}
                                onChange={handleChange}
                                className={inputClass}
                                placeholder="State"
                                required
                                maxLength={100}
                            />
                        </div>

                        {/* Country */}
                        <div>
                            <label htmlFor="country" className={labelClass}>
                                Country
                            </label>

                            <input
                                id="country"
                                name="country"
                                value={formData.country}
                                onChange={handleChange}
                                className={inputClass}
                                required
                                maxLength={100}
                            />
                        </div>
                    </div>

                    <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                        <button
                            type="submit"
                            disabled={saving}
                            className="h-11 flex-1 rounded bg-[#F3F1EA] text-sm font-semibold text-[#101827] transition hover:bg-white disabled:opacity-60"
                        >
                            {saving
                                ? "Saving..."
                                : editingId
                                  ? "Update Address"
                                  : "Save Address"}
                        </button>

                        <button
                            type="button"
                            onClick={handleCancel}
                            disabled={saving}
                            className="h-11 rounded border border-[#24344d] px-5 text-sm text-[#D6D2C4] transition hover:bg-[#1f2e44] disabled:opacity-60"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {/* Loading */}
            {loading && (
                <p className="py-4 text-sm text-[#D6D2C4]">
                    Loading addresses...
                </p>
            )}

            {/* Empty State */}
            {!loading && addresses.length === 0 && (
                <div className="rounded-lg border border-dashed border-[#24344d] p-6 text-center">
                    <p className="text-sm text-[#D6D2C4]">
                        You haven't saved any addresses yet.
                    </p>

                    {!showForm && (
                        <button
                            type="button"
                            onClick={handleAdd}
                            className="mt-3 text-sm font-semibold text-[#82b6fd] hover:text-white"
                        >
                            Add your first address
                        </button>
                    )}
                </div>
            )}

            {/* Address Cards */}
            {!loading && addresses.length > 0 && (
                <div className="flex flex-col gap-3">
                    {addresses.map((address) => (
                        <div
                            key={address.id}
                            className="rounded-lg border border-[#24344d] bg-[#121c2b] p-4"
                        >
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <h3 className="font-semibold capitalize text-[#F3F1EA]">
                                        {address.label}
                                    </h3>

                                    {address.is_default && (
                                        <span className="rounded-full border border-[#82b6fd]/30 bg-[#82b6fd]/15 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#82b6fd]">
                                            Default
                                        </span>
                                    )}
                                </div>

                                <span className="text-xs text-[#A8A498]">
                                    {address.city}
                                </span>
                            </div>

                            <p className="text-sm font-medium text-[#F3F1EA]">
                                {address.recipient_name}
                            </p>

                            <p className="mt-1 text-sm leading-relaxed text-[#D6D2C4]">
                                {address.address_line1}
                                {address.address_line2 &&
                                    `, ${address.address_line2}`}
                                {address.landmark &&
                                    `, ${address.landmark}`}
                            </p>

                            {address.area && (
                                <p className="text-sm text-[#D6D2C4]">
                                    {address.area}
                                </p>
                            )}

                            <p className="text-sm text-[#D6D2C4]">
                                {address.city}
                                {address.district &&
                                    `, ${address.district}`}
                                , {address.state} - {address.postal_code}
                            </p>

                            <p className="mt-1 text-xs text-[#A8A498]">
                                {address.country}
                            </p>

                            <p className="mt-2 text-xs text-[#A8A498]">
                                Phone: {address.phone}
                            </p>

                            {/* Address Actions */}
                            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#24344d] pt-3">
                                <button
                                    type="button"
                                    onClick={() => handleEdit(address)}
                                    disabled={saving}
                                    className="text-xs font-semibold text-[#82b6fd] transition hover:text-white disabled:opacity-50"
                                >
                                    Edit
                                </button>

                                {!address.is_default && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleSetDefault(address.id)
                                        }
                                        disabled={saving}
                                        className="text-xs font-semibold text-[#D6D2C4] transition hover:text-white disabled:opacity-50"
                                    >
                                        Set as Default
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleDelete(address.id)}
                                    disabled={saving}
                                    className="ml-auto text-xs font-semibold text-red-400 transition hover:text-red-300 disabled:opacity-50"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}