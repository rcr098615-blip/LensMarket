import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { apiUrl } from "../../../config/api";

export default function RegisterPage() {
    const navigate = useNavigate();

    const [data, setData] = useState({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        password: "",
        confirm_password: ""
    });

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [canTryVerification, setCanTryVerification] = useState(false);

const handleChange = (e) => {
    const { name, value } = e.target;

    const updatedValue = name === "phone"
        ? value.replace(/\D/g, "").slice(0, 10)
        : value;

    setData((prev) => ({
        ...prev,
        [name]: updatedValue
    }));
};

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setCanTryVerification(false);

        if (data.password !== data.confirm_password) {
            setError("Passwords do not match.");
            return;
        }
        if (!/^[6-9]\d{9}$/.test(data.phone)) {
    setError("Enter a valid 10-digit Indian mobile number.");
    return;
}

        setLoading(true);

        try {
            const enableVerificationRecovery = () => {
                setCanTryVerification(true);
                sessionStorage.setItem(
                    "pendingVerificationEmail",
                    data.email.trim()
                );
                sessionStorage.removeItem("registrationOtpRequestedAt");
                sessionStorage.removeItem("registrationOtpRequestedEmail");
            };

            const response = await fetch(apiUrl("/api/auth/register/"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    first_name: data.first_name,
                    last_name: data.last_name,
                    email: data.email,
                    phone: `+91${data.phone}`,
                    password: data.password
                })
            });

            const result = await response.json().catch(() => null);

            if (!response.ok) {
                if (response.status >= 500) {
                    enableVerificationRecovery();
                }

                const message =
                    result?.detail ||
                    result?.message ||
                    (result && typeof result === "object"
                        ? Object.values(result)
                            .flat()
                            .filter((value) => typeof value === "string")
                            .join(" ")
                        : "") ||
                    (response.status >= 500
                        ? "We couldn't confirm your registration. Continue to verification to recover your account."
                        : "Registration failed. Please check your details and try again.");

                throw new Error(message);
            }
sessionStorage.setItem("pendingVerificationEmail", data.email);

sessionStorage.setItem(
    "registrationOtpRequestedAt",
    String(Date.now())
);
sessionStorage.setItem(
    "registrationOtpRequestedEmail",
    data.email.trim().toLowerCase()
);

sessionStorage.removeItem("registrationRecovery");

navigate("/verify", {
    state: { email: data.email },
    replace: true
});

        } catch (error) {
            // A network/CORS failure can happen after the server has already
            // created the pending account. Offer the same recovery path without
            // assuming an OTP was delivered or starting a client-side cooldown.
            if (error instanceof TypeError) {
                setCanTryVerification(true);
                sessionStorage.setItem(
                    "pendingVerificationEmail",
                    data.email.trim()
                );
                sessionStorage.removeItem("registrationOtpRequestedAt");
                sessionStorage.removeItem("registrationOtpRequestedEmail");
                setError(
                    "We couldn't confirm the registration response. Your account may have been created; continue to email verification and request a code."
                );
            } else {
                setError(error.message);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-[#101827] px-4 py-10 text-[#F3F1EA]">
            <div className="mx-auto max-w-md">

                <h1 className="mb-2 text-3xl font-semibold">
                    Create Account
                </h1>

                <p className="mb-8 text-sm text-slate-400">
                    Join the LensMarket photography community.
                </p>

                <form onSubmit={handleSubmit} className="space-y-5">

                    <div>
                        <label htmlFor="first_name">First Name</label>
                        <input
                            className="mt-2 w-full rounded-lg border border-white/10 bg-[#162032] p-3"
                            type="text"
                            name="first_name"
                            id="first_name"
                            value={data.first_name}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="last_name">Last Name</label>
                        <input
                            className="mt-2 w-full rounded-lg border border-white/10 bg-[#162032] p-3"
                            type="text"
                            name="last_name"
                            id="last_name"
                            value={data.last_name}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="email">Email Address</label>
                        <input
                            className="mt-2 w-full rounded-lg border border-white/10 bg-[#162032] p-3"
                            type="email"
                            name="email"
                            id="email"
                            value={data.email}
                            onChange={handleChange}
                            autoComplete="email"
                            required
                        />
                    </div>

<div>
    <label htmlFor="phone">Phone Number</label>

    <div className="mt-2 flex items-center rounded-lg border border-white/10 bg-[#162032]">
        <span className="border-r border-white/10 px-4 py-3 text-sm text-slate-300">
            🇮🇳 +91
        </span>

        <input
            type="tel"
            name="phone"
            id="phone"
            value={data.phone}
            onChange={handleChange}
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            pattern="[6-9][0-9]{9}"
            placeholder="9876543210"
            className="min-w-0 flex-1 bg-transparent p-3 text-sm text-white outline-none"
            required
        />
    </div>

    <p className="mt-1 text-xs text-slate-400">
        Enter your 10-digit Indian mobile number.
    </p>
</div>

<div>
    <label htmlFor="password">Password</label>

    <div className="relative mt-2">
        <input
            className="w-full rounded-lg border border-white/10 bg-[#162032] p-3 pr-16"
            type={showPassword ? "text" : "password"}
            name="password"
            id="password"
            value={data.password}
            onChange={handleChange}
            autoComplete="new-password"
            required
        />

        <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-sky-400"
            aria-label={showPassword ? "Hide password" : "Show password"}
        >
            {showPassword ? "Hide" : "Show"}
        </button>
    </div>
</div>

<div>
    <label htmlFor="confirm_password">
        Confirm Password
    </label>

    <div className="relative mt-2">
        <input
            className="w-full rounded-lg border border-white/10 bg-[#162032] p-3 pr-16"
            type={showConfirmPassword ? "text" : "password"}
            name="confirm_password"
            id="confirm_password"
            value={data.confirm_password}
            onChange={handleChange}
            autoComplete="new-password"
            required
        />

        <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-sky-400"
            aria-label={
                showConfirmPassword ? "Hide password" : "Show password"
            }
        >
            {showConfirmPassword ? "Hide" : "Show"}
        </button>
    </div>
</div>

                    {error && (
    <p role="alert" className="text-sm text-red-400">
        {error}
    </p>
)}

{canTryVerification && (
    <button
        type="button"
        onClick={() => {
    const email = data.email.trim();

    sessionStorage.setItem("pendingVerificationEmail", email);
    sessionStorage.setItem("registrationRecovery", "true");

    navigate("/verify", {
        state: {
            email,
            registrationRecovery: true,
        },
        replace: true,
    });
}}
        className="w-full rounded-lg border border-[#82b6fd]/30 p-3 text-sm font-semibold text-[#82b6fd] hover:bg-[#82b6fd]/10"
    >
        Continue to Email Verification
    </button>
)}

<button
    type="submit"
    disabled={loading}
    className="w-full rounded-lg bg-[#3B72B5] p-3 font-semibold hover:bg-[#4a82c6] disabled:opacity-60"
>
    {loading ? "Creating Account..." : "Create Account"}
</button>

                </form>

                <p className="mt-6 text-center text-sm text-slate-400">
                    Already have an account?{" "}
                    <Link to="/login" className="text-sky-400 hover:underline">
                        Sign In
                    </Link>
                </p>

            </div>
        </main>
    );
}