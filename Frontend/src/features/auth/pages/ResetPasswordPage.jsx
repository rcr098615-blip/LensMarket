
import { useEffect, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { apiUrl } from "../../../config/api";

export default function ResetPasswordPage() {
    const location = useLocation();

    const [data, setData] = useState({
        email: location.state?.email ||
            sessionStorage.getItem("passwordResetEmail") || "",
        otp_code: "",
        new_password: "",
        confirm_password: ""
    });

    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [resending, setResending] = useState(false);
    const [message, setMessage] = useState("");

    const [resendSeconds, setResendSeconds] = useState(() => {
        const requestedAt = Number(
        sessionStorage.getItem("passwordResetRequestedAt")
        );

        if (!requestedAt) return 0;

        return Math.max(
            0,
            Math.ceil((requestedAt + 60000 - Date.now()) / 1000)
        );
        });

    useEffect(() => {
    const updateCountdown = () => {
        const requestedAt = Number(
            sessionStorage.getItem("passwordResetRequestedAt")
        );

        if (!requestedAt) {
            setResendSeconds(0);
            return;
        }

        const remaining = Math.max(
            0,
            Math.ceil((requestedAt + 60000 - Date.now()) / 1000)
        );

        setResendSeconds(remaining);
        };

        updateCountdown();

        const intervalId = window.setInterval(
            updateCountdown,
            1000
        );

        return () => window.clearInterval(intervalId);
    }, []);




    const handleChange = (e) => {
        const { name, value } = e.target;

        setData(prev => ({
            ...prev,
            [name]: name === "otp_code"
                ? value.replace(/\D/g, "").slice(0, 6)
                : value
        }));
    };

    const handleResend = async () => {
        setError("");
        setMessage("");

        if (!data.email.trim()) {
            setError("Please enter your email address.");
            return;
        }

        if (resendSeconds > 0 || resending) {
            return;
        }

        setResending(true);

        try {
            const response = await fetch(
                apiUrl("/api/auth/resend-password-reset-otp/"),
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        email: data.email.trim(),
                    }),
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    result.detail ||
                    result.message ||
                    result.email?.[0] ||
                    "Unable to resend the reset code."
                );
            }

            const requestedAt = Date.now();

            sessionStorage.setItem(
                "passwordResetRequestedAt",
                String(requestedAt)
            );

            setResendSeconds(60);

            setMessage(
                result.message ||
                "If an eligible account exists and the cooldown has elapsed, a new code will be sent."
            );

        } catch (error) {
            setError(error.message);
        } finally {
            setResending(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (data.new_password !== data.confirm_password) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(apiUrl("/api/auth/reset-password/"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                const message =
                    result.message ||
                    result.detail ||
                    result.new_password?.[0] ||
                    result.confirm_password?.[0] ||
                    result.otp_code?.[0] ||
                    "Password reset failed.";

                throw new Error(message);
            }

            sessionStorage.removeItem("passwordResetEmail");
            sessionStorage.removeItem("passwordResetRequestedAt");
            setSuccess(true);

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#101827] px-4 text-[#F3F1EA]">
                <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#162032] p-7 text-center">

                    <h1 className="font-['Newsreader',serif] text-3xl">
                        Password Updated.
                    </h1>

                    <p className="mt-4 text-sm text-[#A8A498]">
                        Your password has been successfully reset.
                        You can now sign in using your new password.
                    </p>

                    <Link
                        to="/login"
                        className="mt-7 block rounded-lg bg-[#3B72B5] py-3 font-semibold text-white hover:bg-[#4a82c6]"
                    >
                        Continue to Sign In
                    </Link>

                </section>
            </main>
        );
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-[#101827] px-4 py-10 text-[#F3F1EA]">

            <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#162032] p-7 shadow-2xl">

                <h1 className="text-center font-['Newsreader',serif] text-3xl">
                    Reset Password
                </h1>

                <p className="mt-3 text-center text-sm text-[#A8A498]">
                    Enter your reset code and choose a new password.
                </p>

                <form onSubmit={handleSubmit} className="mt-7 space-y-5">

                    <div>
                        <label htmlFor="email" className="mb-2 block text-xs uppercase tracking-wider text-[#D6D2C4]">
                            Email Address
                        </label>

                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={data.email}
                            onChange={handleChange}
                            required
                            className="w-full rounded-lg border border-[#24344d] bg-[#121c2b] p-3 text-sm"
                        />
                    </div>

                    <div>
                        <label htmlFor="otp_code" className="mb-2 block text-xs uppercase tracking-wider text-[#D6D2C4]">
                            Six-digit OTP
                        </label>

                        <input
                            type="text"
                            id="otp_code"
                            name="otp_code"
                            value={data.otp_code}
                            onChange={handleChange}
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="000000"
                            required
                            className="w-full rounded-lg border border-[#24344d] bg-[#121c2b] p-3 text-center text-2xl tracking-[0.5em]"
                        />
                    </div>

<div>
    <label htmlFor="new_password" className="mb-2 block text-xs uppercase tracking-wider text-[#D6D2C4]">
        New Password
    </label>

    <div className="relative">
        <input
            type={showNewPassword ? "text" : "password"}
            id="new_password"
            name="new_password"
            value={data.new_password}
            onChange={handleChange}
            autoComplete="new-password"
            required
            className="w-full rounded-lg border border-[#24344d] bg-[#121c2b] p-3 pr-16 text-sm"
        />

        <button
            type="button"
            onClick={() => setShowNewPassword(prev => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-sky-400"
            aria-label={showNewPassword ? "Hide password" : "Show password"}
        >
            {showNewPassword ? "Hide" : "Show"}
        </button>
    </div>
</div>

<div>
    <label htmlFor="confirm_password" className="mb-2 block text-xs uppercase tracking-wider text-[#D6D2C4]">
        Confirm Password
    </label>

    <div className="relative">
        <input
            type={showConfirmPassword ? "text" : "password"}
            id="confirm_password"
            name="confirm_password"
            value={data.confirm_password}
            onChange={handleChange}
            autoComplete="new-password"
            required
            className="w-full rounded-lg border border-[#24344d] bg-[#121c2b] p-3 pr-16 text-sm"
        />

        <button
            type="button"
            onClick={() => setShowConfirmPassword(prev => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-sky-400"
            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
        >
            {showConfirmPassword ? "Hide" : "Show"}
        </button>
    </div>
</div>

                    {error && (
                        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading || data.otp_code.length !== 6}
                        className="w-full rounded-lg bg-[#3B72B5] py-3.5 font-semibold text-white hover:bg-[#4a82c6] disabled:opacity-50"
                    >
                        {loading ? "Updating Password..." : "Reset Password"}
                    </button>

                </form>


                <div className="mt-6 text-center">

    <p className="text-sm text-[#A8A498]">
        Didn't receive your code?
    </p>

    <button
        type="button"
        onClick={handleResend}
        disabled={
            loading ||
            resending ||
            resendSeconds > 0
        }
        className="mt-2 text-sm font-semibold text-[#82b6fd] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
    >
        {resending
            ? "Sending..."
            : resendSeconds > 0
                ? `Resend available in ${resendSeconds}s`
                : "Resend OTP"}
    </button>

    {message && (
        <p role="status" className="mt-3 text-xs text-[#82b6fd]">
            {message}
        </p>
    )}

</div>

                <div className="mt-6 text-center">
                    <Link to="/login" className="text-sm text-[#82b6fd]">
                        Back to Sign In
                    </Link>
                </div>

            </section>
        </main>
    );
}
