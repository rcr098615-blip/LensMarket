

import { Link } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import SiteHeader from "../../home/components/SiteHeader";
import AddressBook from "../components/AddressBook";
import {useAuth} from "../../../context/AuthContext";




const inputBase =
    "w-full h-11 rounded bg-[#121c2b] border border-[#24344d] text-[#F3F1EA] text-sm " +
    "placeholder:text-[#A8A498] transition-all focus:outline-none focus:bg-[#162032] " +
    "focus:ring-2 focus:ring-[#82b6fd]/40 focus:border-[#82b6fd] disabled:opacity-60 disabled:cursor-not-allowed";

const labelBase = "mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#D6D2C4]";

const ICONS = {
    error: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>,
    verified: <><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" /><path d="m9 12 2 2 4-4" /></>,
    verified_user: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>,
    gpp_maybe: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="M12 8v4M12 16h.01" /></>,
    photo_camera: <><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></>,
    edit: <><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" /></>,
    lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
    phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
    local_shipping: <><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" /><circle cx="17" cy="18" r="2" /><circle cx="7" cy="18" r="2" /></>,
    progress_activity: <path d="M21 12a9 9 0 1 1-6.219-8.56" />,
};

function Icon({ name, className = "", filled = false }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill={filled ? "currentColor" : "none"}
            fillOpacity={filled ? 0.2 : undefined}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            {ICONS[name]}
        </svg>
    );
}

export default function ProfilePage()
{
    const {apiFetch,isAuthenticated} = useAuth();

    const [imageFile, setImageFile] = useState(null);
    const [imageSaving, setImageSaving] = useState(false);
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({ first_name: "", last_name: "", phone: "" });
    const [saving, setSaving] = useState(false);
    const [passwordData, setPasswordData] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
});

const [passwordSaving, setPasswordSaving] = useState(false);
const [passwordError, setPasswordError] = useState("");
const [passwordSuccess, setPasswordSuccess] = useState("");

const [showCurrentPassword, setShowCurrentPassword] = useState(false);
const [showNewPassword, setShowNewPassword] = useState(false);
const [showConfirmPassword, setShowConfirmPassword] = useState(false);
const [showPasswordForm, setShowPasswordForm] = useState(false);
const [emailChangeOpen, setEmailChangeOpen] = useState(false);
const [emailChangeStep, setEmailChangeStep] = useState("request");

const [emailChangeData, setEmailChangeData] = useState({
    new_email: "",
    current_password: "",
    otp_code: "",
});

const [emailChangeSaving, setEmailChangeSaving] = useState(false);
const [emailChangeError, setEmailChangeError] = useState("");
const [emailChangeSuccess, setEmailChangeSuccess] = useState("");
const [showEmailCurrentPassword, setShowEmailCurrentPassword] = useState(false);
const [profileNotice, setProfileNotice] = useState("");


    const fileInputRef = useRef(null);

useEffect(() => {
    if (!isAuthenticated) {
        setError("Please login to view your profile.");
        setLoading(false);
        return;
    }

    const fetchProfile = async () => {
        try {
            const response = await apiFetch("/api/accounts/profile/");

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.detail || "Unable to load profile."
                );
            }

            setProfile(result);
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    fetchProfile();
}, [apiFetch, isAuthenticated]);

    const handleEdit = () => {
        setFormData({
            first_name: profile.first_name,
            last_name: profile.last_name,
            phone: (profile.phone || "").replace(/^\+91/, ""),
        });
        setError("");
        setIsEditing(true);
    };

    const handleCancel = () => {
        setError("");
        setIsEditing(false);
    };

const handleChange = (e) => {
    const { name, value } = e.target;

    const updatedValue =
        name === "phone"
            ? value.replace(/\D/g, "").slice(0, 10)
            : value;

    setFormData((prev) => ({
        ...prev,
        [name]: updatedValue,
    }));
};



const handleEmailChangeField = (e) => {
    const { name, value } = e.target;

    const updatedValue = name === "otp_code"
        ? value.replace(/\D/g, "").slice(0, 6)
        : value;

    setEmailChangeData((prev) => ({
        ...prev,
        [name]: updatedValue,
    }));

    setEmailChangeError("");
    setEmailChangeSuccess("");
};

const handleEmailChangeRequest = async (e) => {
    e.preventDefault();

    setEmailChangeError("");
    setEmailChangeSuccess("");
    setEmailChangeSaving(true);

    try {
        const response = await apiFetch("/api/auth/email/change/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                new_email: emailChangeData.new_email.trim().toLowerCase(),
                current_password: emailChangeData.current_password,
            }),
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                result.new_email?.[0] ||
                result.current_password?.[0] ||
                result.detail ||
                "Unable to request email change."
            );
        }

        setEmailChangeStep("verify");

        setEmailChangeData((prev) => ({
            ...prev,
            current_password: "",
        }));

        setEmailChangeSuccess(
            result.detail || "Verification code sent."
        );

    } catch (error) {
        setEmailChangeError(error.message);
    } finally {
        setEmailChangeSaving(false);
    }
};

const handleEmailChangeVerify = async (e) => {
    e.preventDefault();

    setEmailChangeError("");
    setEmailChangeSuccess("");
    setEmailChangeSaving(true);

    try {
        const response = await apiFetch(
            "/api/auth/email/verify-change/",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    new_email: emailChangeData.new_email.trim().toLowerCase(),
                    otp_code: emailChangeData.otp_code,
                }),
            }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                result.new_email?.[0] ||
                result.detail ||
                "Unable to verify the new email."
            );
        }

        setProfile((prev) => ({
    ...prev,
    email: result.email,
    email_verified: true,
}));

setProfileNotice(
    result.detail || "Primary email changed successfully."
);

setEmailChangeData({
    new_email: "",
    current_password: "",
    otp_code: "",
});

setEmailChangeStep("request");
setEmailChangeOpen(false);
setShowEmailCurrentPassword(false);

    } catch (error) {
        setEmailChangeError(error.message);
    } finally {
        setEmailChangeSaving(false);
    }
};



const handlePasswordFieldChange = (e) => {
    const { name, value } = e.target;

    setPasswordData((prev) => ({
        ...prev,
        [name]: value,
    }));

    setPasswordError("");
    setPasswordSuccess("");
};

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");


        try {
const response = await apiFetch("/api/accounts/profile/", {
    method: "PATCH",
    headers: {
        "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
});
            const result = await response.json();

            if (!response.ok)
            {
                const message = result.detail ||
    result.phone?.[0] ||
    result.first_name?.[0] ||
    result.last_name?.[0] ||
    result.non_field_errors?.[0] ||
    "Unable to update profile.";

                throw new Error(message);

            }
            setProfile(result);
            setIsEditing(false);
        } catch (error) {
            setError(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleCancelPasswordChange = () => {
    setPasswordData({
        current_password: "",
        new_password: "",
        confirm_password: "",
    });

    setPasswordError("");
    setPasswordSuccess("");

    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);

    setShowPasswordForm(false);
};

    const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    setPasswordError("");
    setPasswordSuccess("");

    if (passwordData.new_password !== passwordData.confirm_password) {
        setPasswordError("New passwords do not match.");
        return;
    }

    setPasswordSaving(true);

    try {
        const response = await apiFetch(
            "/api/accounts/change-password/",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(passwordData),
            }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            const message =
                result.current_password?.[0] ||
                result.new_password?.[0] ||
                result.confirm_password?.[0] ||
                result.detail ||
                "Unable to change password.";

            throw new Error(message);
        }

        setPasswordData({
            current_password: "",
            new_password: "",
            confirm_password: "",
        });

        setPasswordSuccess(
            result.detail || "Password changed successfully."
        );

    } catch (error) {
        setPasswordError(error.message);
    } finally {
        setPasswordSaving(false);
    }
};

    const handleImageUpload = async () => {
        if (!imageFile) {
            setError("Please select an image first.");
            return;
        }
        if (imageFile.size > 5 * 1024 * 1024) {
            setError("Image must be smaller than 5 MB.");
            return;
        }
        setImageSaving(true);
        setError("");
        const data = new FormData();
        data.append("profile_image", imageFile);

        try {
 const response = await apiFetch("/api/accounts/profile/", {
    method: "PATCH",
    body: data,
});

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.profile_image?.[0] || result.detail || "Image upload failed.");
            }
            setProfile(result);
            setImageFile(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
        } catch (error) {
            setError(error.message);
        } finally {
            setImageSaving(false);
        }
    };

    const handleImageRemove = async () => {
        setImageSaving(true);
        setError("");

        try {
const response = await apiFetch("/api/accounts/profile/", {
    method: "PATCH",
    headers: {
        "Content-Type": "application/json",
    },
    body: JSON.stringify({
        remove_profile_image: true,
    }),
});

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.detail || "Unable to remove profile image.");
            }

            setProfile(result);
            setImageFile(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
        } catch (error) {
            setError(error.message);
        } finally {
            setImageSaving(false);
        }
    };

    const initials = profile
        ? `${profile.first_name?.[0] || ""}${profile.last_name?.[0] || ""}`.toUpperCase()
        : "";


    const values = isEditing ? formData : profile || formData;

    return (
        <>
        <SiteHeader/>
        <div>

        <main className="min-h-screen w-full bg-[#101827] font-['Geist',sans-serif] text-[#F3F1EA] antialiased">
            <div className="mx-auto flex w-full max-w-xl flex-col px-5 pb-10 pt-8">

                <h1 className="mb-6 font-['Newsreader',serif] text-[26px] leading-[34px] tracking-tight text-[#F3F1EA] sm:text-4xl sm:leading-[44px]">
                    Your account.
                </h1>

                {loading && (
                    <p className="mb-4 text-sm text-[#D6D2C4]">Loading profile...</p>
                )}

                {error && (
                    <div
                        role="alert"
                        className="mb-4 flex items-start gap-2 rounded-lg border border-[#ff8585]/40 bg-[#ff8585]/10 p-3 text-sm text-[#ff8585]"
                    >
                        <Icon name="error" className="shrink-0 h-[18px] w-[18px]" />
                        <span>{error}</span>
                    </div>
                )}
                {profileNotice && (
    <div
        role="status"
        className="mb-4 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-400"
    >
        {profileNotice}
    </div>
)}

                {profile && (
                      <>
                        <section className="mb-4 w-full rounded-xl border border-[#24344d] bg-[#162032] p-6 shadow-lg shadow-black/20">
                            <div className="flex flex-col items-center text-center">
                                <div className="relative mb-3">
                                    <div className="rounded-full border border-[#24344d]/70 bg-[#121c2b] p-1 shadow-sm">
                                        <div className="rounded-full bg-[#1A2638] p-0.5">
                                            {profile.profile_image ? (
                                                <img
                                                    src={profile.profile_image}
                                                    alt="Profile"
                                                    className="h-24 w-24 rounded-full object-cover ring-1 ring-white/10"
                                                />
                                            ) : (
                                                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#1f2e44] font-['Newsreader',serif] text-3xl text-[#F3F1EA] ring-1 ring-white/10">
                                                    {initials || "?"}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {profile.email_verified && (
                                        <div
                                            title="Email verified"
                                            className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full border border-[#24344d] bg-[#162032] shadow-md"
                                        >
                                            <Icon name="verified" className="h-[17px] w-[17px] text-[#82b6fd] shrink-0" filled />
                                        </div>
                                    )}
                                </div>

                                <h2 className="mb-1 text-lg font-semibold tracking-tight text-[#F3F1EA]">
                                    {profile.first_name} {profile.last_name}
                                </h2>

                                <div className="mb-4 inline-flex items-center gap-1 rounded-full border border-[#82b6fd]/30 bg-[#82b6fd]/15 px-2.5 py-0.5 text-[#82b6fd]">
                                    <Icon name={profile.email_verified ? "verified_user" : "gpp_maybe"} className="h-[14px] w-[14px] shrink-0" />
                                    <span className="text-[10px] font-semibold uppercase tracking-wide">
                                        {profile.email_verified ? "Email verified" : "Email not verified"}
                                        {profile.role ? ` · ${profile.role}` : ""}
                                    </span>
                                </div>


                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => setImageFile(e.target.files[0] || null)}
                                />

                                <div className="flex w-full items-center justify-center gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={imageSaving}
                                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded border border-[#24344d] bg-[#1f2e44] px-4 text-[15px] font-medium text-[#F3F1EA] transition-all hover:bg-[#24344d] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        <Icon name="photo_camera" className="h-[18px] w-[18px] shrink-0" />
                                        {imageFile ? "Change Photo" : "Choose Photo"}
                                    </button>

                                    {profile.profile_image && (
                                        <button
                                            type="button"
                                            onClick={handleImageRemove}
                                            disabled={imageSaving}
                                            className="flex h-11 items-center justify-center rounded border border-[#24344d]/70 px-4 text-[15px] font-medium text-[#D6D2C4] transition-colors hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>

                                {imageFile && (
                                    <div className="mt-3 flex w-full flex-col gap-2">
                                        <p className="truncate text-xs text-[#D6D2C4]">Selected: {imageFile.name}</p>
                                        <button
                                            type="button"
                                            onClick={handleImageUpload}
                                            disabled={imageSaving}
                                            className="flex h-11 w-full items-center justify-center gap-2 rounded bg-[#F3F1EA] text-[15px] font-semibold text-[#101827] shadow-md transition-all hover:bg-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            {imageSaving ? "Uploading..." : "Upload Photo"}
                                        </button>
                                    </div>
                                )}

                                <p className="mt-3 text-center text-xs text-[#A8A498]">
                                    JPG, PNG or WEBP up to 5MB. Square crop recommended for optical vault tokens.
                                </p>
                            </div>
                        </section>

                        <section className="w-full rounded-xl border border-[#24344d] bg-[#162032] p-6 shadow-lg shadow-black/20">
                            <div className="mb-4 flex items-center justify-between">
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-[#A8A498]">
                                        Archival Record
                                    </span>
                                    <h3 className="font-['Newsreader',serif] text-2xl font-medium tracking-tight text-[#F3F1EA]">
                                        Personal Details
                                    </h3>
                                </div>

                                {!isEditing && (
                                    <button
                                        type="button"
                                        onClick={handleEdit}
                                        aria-label="Edit profile fields"
                                        className="flex h-9 items-center gap-1 rounded border border-[#24344d] bg-[#1f2e44] px-3 text-xs font-medium tracking-wide text-[#F3F1EA] transition-colors hover:bg-[#24344d]"
                                    >
                                        <Icon name="edit" className="h-[16px] w-[16px] shrink-0" />
                                        Edit
                                    </button>
                                )}
                            </div>

                            <form onSubmit={handleSave} className="flex flex-col gap-4">

                                <div className="grid grid-cols-2 gap-2">
                                    <div className="flex min-w-0 flex-col">
                                        <label htmlFor="first_name" className={labelBase}>First Name</label>
                                        <input
                                            type="text"
                                            id="first_name"
                                            name="first_name"
                                            value={values.first_name}
                                            onChange={handleChange}
                                            disabled={!isEditing}
                                            required
                                            className={`${inputBase} px-3`}
                                        />
                                    </div>

                                    <div className="flex min-w-0 flex-col">
                                        <label htmlFor="last_name" className={labelBase}>Last Name</label>
                                        <input
                                            type="text"
                                            id="last_name"
                                            name="last_name"
                                            value={values.last_name}
                                            onChange={handleChange}
                                            disabled={!isEditing}
                                            required
                                            className={`${inputBase} px-3`}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-col">
                                    <div className="mb-1.5 flex items-center justify-between">
                                        <label htmlFor="email" className="text-[10px] font-semibold uppercase tracking-wider text-[#D6D2C4]">
                                            Primary Email
                                        </label>
                                        <span className="inline-flex items-center gap-1 text-[#A8A498]">
                                            <Icon name="lock" className="h-[13px] w-[13px] shrink-0" />
                                            <span className="text-[10px] font-semibold">Read-only for security</span>
                                        </span>
                                    </div>
                                    <div className="relative flex items-center">
                                        <input
                                            type="email"
                                            id="email"
                                            value={profile.email || ""}
                                            readOnly
                                            className="h-11 w-full cursor-not-allowed select-all rounded border border-[#24344d]/80 bg-[#121c2b]/70 pl-3 pr-10 text-sm text-[#D6D2C4] focus:outline-none"
                                        />
                                        <Icon name="verified_user" className="pointer-events-none absolute right-3 h-[18px] w-[18px] text-[#82b6fd]/70 shrink-0" />
                                    </div>
                                    <p className="mt-1.5 text-xs text-[#A8A498]">
                                        Identity anchored to your Hasselblad &amp; Leica serial registry.
                                    </p>
                                    <button
    type="button"
    onClick={() => {
        setEmailChangeOpen(true);
        setEmailChangeError("");
        setEmailChangeSuccess("");
        setProfileNotice("");
    }}
    className="mt-3 self-start text-sm font-medium text-[#82b6fd] hover:text-white hover:underline"
>
    Change primary email
</button>
                                </div>


<div className="flex flex-col">
    <label htmlFor="phone" className={labelBase}>
        Primary Phone
    </label>

    <div className="relative flex items-center">
        <span className="absolute left-3 text-sm text-[#A8A498]">
            +91
        </span>

        <input
            type="tel"
            id="phone"
            name="phone"
            value={(values.phone || "").replace(/^\+91/, "")}
            onChange={handleChange}
            disabled={!isEditing}
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            pattern="[6-9][0-9]{9}"
            required
            className={`${inputBase} pl-14 pr-3`}
        />
    </div>
</div>


                                <div className="mt-1 flex items-start gap-2 rounded-lg border border-[#24344d]/70 bg-[#121c2b] p-2">
                                    <Icon name="local_shipping" className="mt-0.5 shrink-0 h-[20px] w-[20px] text-[#82b6fd]" />
                                    <p className="text-xs leading-relaxed text-[#D6D2C4]">
                                        Your contact coordinates are restricted exclusively to courier dispatch for
                                        high-value insured equipment handoffs and appraisal manifests.
                                    </p>
                                </div>

                                {isEditing && (
                                    <div className="flex flex-col gap-1 pt-1">
                                        <button
                                            type="submit"
                                            disabled={saving}
                                            className="flex h-12 w-full items-center justify-center gap-2 rounded bg-[#F3F1EA] text-[15px] font-semibold text-[#101827] shadow-md transition-all hover:bg-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                                        >
                                            {saving ? "Saving.." : "Save Changes"}
                                            {saving && (
                                                <Icon name="progress_activity" className="animate-spin h-[18px] w-[18px] shrink-0" />
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCancel}
                                            disabled={saving}
                                            className="h-11 w-full rounded border border-[#24344d] bg-[#162032] text-[15px] font-medium text-[#D6D2C4] transition-colors hover:bg-[#1f2e44] hover:text-[#F3F1EA] disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                )}
                            </form>
                        </section>

                        {/* Change Primary Email */}

{emailChangeOpen && (
    <section className="mt-4 w-full rounded-xl border border-[#24344d] bg-[#162032] p-6 shadow-lg shadow-black/20">

        <div className="mb-5 flex items-center justify-between">

            <div>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[#A8A498]">
                    Account Security
                </span>

                <h3 className="mt-1 font-['Newsreader',serif] text-2xl text-[#F3F1EA]">
                    Change Email
                </h3>
            </div>

            <button
                type="button"
                onClick={() => {
    setEmailChangeOpen(false);
    setEmailChangeStep("request");

    setEmailChangeData({
        new_email: "",
        current_password: "",
        otp_code: "",
    });

    setEmailChangeError("");
    setEmailChangeSuccess("");
    setShowEmailCurrentPassword(false);
}}
                className="text-sm text-[#A8A498] hover:text-white"
            >
                Close
            </button>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-[#A8A498]">
            Your current email remains active until the new email
            address has been successfully verified.
        </p>

        {emailChangeStep === "request" ? (

            <form
                onSubmit={handleEmailChangeRequest}
                className="flex flex-col gap-4"
            >

                <div>
                    <label htmlFor="new_email" className={labelBase}>
                        New Email Address
                    </label>

                    <input
                        type="email"
                        id="new_email"
                        name="new_email"
                        value={emailChangeData.new_email}
                        onChange={handleEmailChangeField}
                        autoComplete="email"
                        required
                        disabled={emailChangeSaving}
                        className={`${inputBase} px-3`}
                        placeholder="Enter your new email"
                    />
                </div>

                <div>
                    <label htmlFor="email_current_password" className={labelBase}>
                        Current Password
                    </label>

                    <div className="relative">
                        <input
                            type={showEmailCurrentPassword ? "text" : "password"}
                            id="email_current_password"
                            name="current_password"
                            value={emailChangeData.current_password}
                            onChange={handleEmailChangeField}
                            autoComplete="current-password"
                            required
                            disabled={emailChangeSaving}
                            className={`${inputBase} px-3 pr-16`}
                        />

                        <button
                            type="button"
                            onClick={() => setShowEmailCurrentPassword(prev => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#82b6fd]"
                        >
                            {showEmailCurrentPassword ? "Hide" : "Show"}
                        </button>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={emailChangeSaving}
                    className="h-12 w-full rounded bg-[#F3F1EA] text-sm font-semibold text-[#101827] disabled:opacity-60"
                >
                    {emailChangeSaving ? "Sending OTP..." : "Send Verification Code"}
                </button>

            </form>

        ) : (

            <form
                onSubmit={handleEmailChangeVerify}
                className="flex flex-col gap-4"
            >

                <p className="text-sm text-[#D6D2C4]">
                    A six-digit verification code was sent to:
                </p>

                <p className="break-all font-semibold text-[#82b6fd]">
                    {emailChangeData.new_email}
                </p>

                <div>
                    <label htmlFor="email_otp_code" className={labelBase}>
                        Verification Code
                    </label>

                    <input
                        type="text"
                        id="email_otp_code"
                        name="otp_code"
                        value={emailChangeData.otp_code}
                        onChange={handleEmailChangeField}
                        inputMode="numeric"
                        maxLength={6}
                        pattern="[0-9]{6}"
                        autoComplete="one-time-code"
                        required
                        disabled={emailChangeSaving}
                        className={`${inputBase} px-3 tracking-[0.3em]`}
                        placeholder="000000"
                    />
                </div>

                <button
                    type="submit"
                    disabled={emailChangeSaving}
                    className="h-12 w-full rounded bg-[#F3F1EA] text-sm font-semibold text-[#101827] disabled:opacity-60"
                >
                    {emailChangeSaving ? "Verifying..." : "Verify New Email"}
                </button>
                <button
    type="button"
    onClick={() => {
        setEmailChangeStep("request");

        setEmailChangeData((prev) => ({
            ...prev,
            current_password: "",
            otp_code: "",
        }));

        setEmailChangeError("");
        setEmailChangeSuccess("");
    }}
    className="h-10 text-sm text-[#82b6fd] hover:underline"
>
    Start over
</button>

            </form>
        )}

        {emailChangeError && (
            <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                {emailChangeError}
            </p>
        )}

        {emailChangeSuccess && (
            <p role="status" className="mt-4 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-400">
                {emailChangeSuccess}
            </p>
        )}

    </section>
)}

                        {/* Change Password */}
                        <section className="mt-4 w-full rounded-xl border border-[#24344d] bg-[#162032] p-6 shadow-lg shadow-black/20">
                                <div className="mb-5 flex items-center justify-between gap-3">

    <div>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#A8A498]">
            Account Security
        </span>

        <h3 className="mt-1 font-['Newsreader',serif] text-2xl font-medium text-[#F3F1EA]">
            Password
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-[#A8A498]">
            Manage your account password and security.
        </p>
    </div>

    <button
        type="button"
        onClick={() => {
            if (showPasswordForm) {
                handleCancelPasswordChange();
            } else {
                setShowPasswordForm(true);
            }
        }}
        className="shrink-0 rounded border border-[#24344d] bg-[#1f2e44] px-4 py-2.5 text-sm font-medium text-[#F3F1EA] transition hover:bg-[#24344d]"
    >
        {showPasswordForm ? "Cancel" : "Change Password"}
    </button>

</div>

                            {showPasswordForm && (
                            <form
                                onSubmit={handlePasswordSubmit}
                                className="flex flex-col gap-4"
                            >

                                {/* Current Password */}
                                <div className="flex flex-col">
                                    <label htmlFor="current_password" className={labelBase}>
                                        Current Password
                                    </label>

                                    <div className="relative">
                                        <input
                                            type={showCurrentPassword ? "text" : "password"}
                                            id="current_password"
                                            name="current_password"
                                            value={passwordData.current_password}
                                            onChange={handlePasswordFieldChange}
                                            autoComplete="current-password"
                                            required
                                            disabled={passwordSaving}
                                            className={`${inputBase} px-3 pr-16`}
                                        />

                                        <button
                                            type="button"
                                            onClick={() => setShowCurrentPassword(prev => !prev)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#82b6fd]"
                                            aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                                        >
                                            {showCurrentPassword ? "Hide" : "Show"}
                                        </button>
                                    </div>
                                </div>

                                {/* New Password */}
                                <div className="flex flex-col">
                                    <label htmlFor="new_password" className={labelBase}>
                                        New Password
                                    </label>

                                    <div className="relative">
                                        <input
                                            type={showNewPassword ? "text" : "password"}
                                            id="new_password"
                                            name="new_password"
                                            value={passwordData.new_password}
                                            onChange={handlePasswordFieldChange}
                                            autoComplete="new-password"
                                            required
                                            disabled={passwordSaving}
                                            className={`${inputBase} px-3 pr-16`}
                                        />

                                        <button
                                            type="button"
                                            onClick={() => setShowNewPassword(prev => !prev)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#82b6fd]"
                                            aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                                        >
                                            {showNewPassword ? "Hide" : "Show"}
                                        </button>
                                    </div>
                                </div>

                                {/* Confirm Password */}
                                <div className="flex flex-col">
                                    <label htmlFor="confirm_password" className={labelBase}>
                                        Confirm New Password
                                    </label>

                                    <div className="relative">
                                        <input
                                            type={showConfirmPassword ? "text" : "password"}
                                            id="confirm_password"
                                            name="confirm_password"
                                            value={passwordData.confirm_password}
                                            onChange={handlePasswordFieldChange}
                                            autoComplete="new-password"
                                            required
                                            disabled={passwordSaving}
                                            className={`${inputBase} px-3 pr-16`}
                                        />

                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(prev => !prev)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#82b6fd]"
                                            aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                                        >
                                            {showConfirmPassword ? "Hide" : "Show"}
                                        </button>
                                    </div>
                                </div>

                                {/* Forgot Password */}
                                <div className="text-right">
                                    <Link
                                        to="/forgot-password"
                                        className="text-xs text-[#82b6fd] hover:text-white hover:underline"
                                    >
                                        Forgot your current password?
                                    </Link>
                                </div>

                                {/* Error */}
                                {passwordError && (
                                    <p
                                        role="alert"
                                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400"
                                    >
                                        {passwordError}
                                    </p>
                                )}

                                {/* Success */}
                                {passwordSuccess && (
                                    <p
                                        role="status"
                                        className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-400"
                                    >
                                        {passwordSuccess}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    disabled={passwordSaving}
                                    className="flex h-12 w-full items-center justify-center gap-2 rounded bg-[#F3F1EA] text-[15px] font-semibold text-[#101827] shadow-md transition-all hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {passwordSaving ? "Updating Password..." : "Update Password"}

                                    {passwordSaving && (
                                        <Icon
                                            name="progress_activity"
                                            className="h-[18px] w-[18px] animate-spin"
                                        />
                                    )}
                                </button>

                            </form>
                            )}
                        </section>

                        <AddressBook />
                    </>
                )}
            </div>
        </main>
        </div>

        </>
    );
}
