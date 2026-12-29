
import { useEffect, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { apiUrl } from "../../../config/api";


function getRegistrationResendSeconds(email) {
    const requestedAt = Number(
        sessionStorage.getItem("registrationOtpRequestedAt")
    );

    const requestedEmail = sessionStorage.getItem(
        "registrationOtpRequestedEmail"
    );

    if (
        !requestedAt ||
        requestedEmail !== email.trim().toLowerCase()
    ) {
        return 0;
    }

    return Math.max(
        0,
        Math.ceil((requestedAt + 60000 - Date.now()) / 1000)
    );
}


export default function VerifyPage() {
    const location = useLocation();
    const navigate = useNavigate();

    const [email, setEmail] = useState(location.state?.email || sessionStorage.getItem("pendingVerificationEmail") || "");

    const [otp, setOtp] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [verifying, setVerifying] = useState(false);
    const [resending, setResending] = useState(false);
    const [verified, setVerified] = useState(false);

    const [resendSeconds, setResendSeconds] = useState(() =>
        getRegistrationResendSeconds(
            location.state?.email ||
            sessionStorage.getItem("pendingVerificationEmail") ||
            ""
        )
    );

    const isRegistrationRecovery =
        location.state?.registrationRecovery === true ||
        sessionStorage.getItem("registrationRecovery") === "true";

    const handleOtpChange = (e) => {
        const value = e.target.value.replace(/\D/g, "").slice(0, 6);
        setOtp(value);
    };

    useEffect(() => {
    const updateCountdown = () => {
        setResendSeconds(getRegistrationResendSeconds(email));
    };

    updateCountdown();

    const intervalId = window.setInterval(
        updateCountdown,
        1000
    );

    return () => window.clearInterval(intervalId);
}, [email]);

    const handleVerify = async (e) => {
        e.preventDefault();
        setError("");
        setMessage("");

        if (!email.trim()) {
            setError("Please enter your email address.");
            return;
        }

        if (!/^\d{6}$/.test(otp)) {
            setError("Please enter a valid six-digit OTP.");
            return;
        }

        setVerifying(true);

        try {
            const response = await fetch(apiUrl("/api/auth/verify-email/"), {method: "POST",
                headers: { "Content-Type": "application/json",},
                body: JSON.stringify({email: email.trim(),otp_code: otp,
                }),
            });

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                const detail =
                    result.message ||
                    result.detail ||
                    result.otp_code?.[0] ||
                    result.email?.[0] ||
                    "Verification failed.";

                throw new Error(detail);
            }

            sessionStorage.removeItem("registrationRecovery");
            sessionStorage.removeItem("pendingVerificationEmail");
            sessionStorage.removeItem("registrationOtpRequestedAt");
            sessionStorage.removeItem("registrationOtpRequestedEmail");
            setVerified(true);
            setMessage(result.detail || "Email verified successfully!");


        } catch (error) {
            setError(error.message);
        } finally {
            setVerifying(false);
        }
    };

    const handleResend = async () => {
        setError("");
        setMessage("");

        if (!email.trim()) {
            setError("Please enter your email address.");
            return;
        }

        if (resendSeconds > 0 || resending || verifying) {
            return;
        }
        setResending(true);

        try {
            const response = await fetch(apiUrl("/api/auth/resend-otp/"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email: email.trim(),
                }),
            });

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    result.detail || result.email?.[0] || "Unable to resend OTP."
                );
            }

            const requestedAt = Date.now();

sessionStorage.setItem(
    "registrationOtpRequestedAt",
    String(requestedAt)
);

sessionStorage.setItem(
    "registrationOtpRequestedEmail",
    email.trim().toLowerCase()
);

setResendSeconds(60);

            setMessage(
                result.detail || "If your account is eligible, a new OTP will be sent."
            );

        } catch (error) {
            setError(error.message);
        } finally {
            setResending(false);
        }
    };

    if (verified) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#101827] px-4 py-10 text-[#F3F1EA]">
                <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#162032] p-7 text-center shadow-2xl">
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/10 text-green-400">
                        <span className="material-symbols-outlined text-4xl">
                            check_circle
                        </span>
                    </div>

                    <h1 className="font-['Newsreader',serif] text-3xl">
                        Email Verified.
                    </h1>

                    <p className="mt-3 text-sm leading-relaxed text-[#A8A498]">
                        Your LensMarket account is now active.
                        You're ready to sign in.
                    </p>

                    <button
                        type="button"
                        onClick={() => navigate("/login", { replace: true })}
                        className="mt-7 w-full rounded-lg bg-[#3B72B5] py-3 font-semibold text-white transition hover:bg-[#4a82c6]"
                    >
                        Continue to Sign In
                    </button>

                    <Link
                        to="/store"
                        className="mt-5 inline-block text-sm text-[#A8A498] hover:text-[#F3F1EA]"
                    >
                        Return to Store
                    </Link>
                </section>
            </main>
        );
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-[#101827] px-4 py-10 text-[#F3F1EA]">
            <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#162032] p-7 shadow-2xl">

                <div className="mb-6 flex justify-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#82b6fd]/20 bg-[#82b6fd]/10 text-[#82b6fd]">
                        <span className="material-symbols-outlined text-3xl">
                            mail
                        </span>
                    </div>
                </div>

                <h1 className="text-center font-['Newsreader',serif] text-3xl">
                    One last step.
                </h1>

                <p className="mt-3 text-center text-sm leading-relaxed text-[#A8A498]">
                    {isRegistrationRecovery
                    ? "We couldn't confirm whether your account was created. Enter the email address you used during registration. You can request a new code if an eligible account exists."
                    : "Your account has been created. Enter the six-digit verification code sent to your email."}
                </p>

                <form onSubmit={handleVerify} className="mt-7 space-y-5">

                    <div>
                        <label htmlFor="email" className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-[#D6D2C4]">
                            Email Address
                        </label>

                        <input
                            type="email"
                            id="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="h-12 w-full rounded-lg border border-[#24344d] bg-[#121c2b] px-4 text-sm text-[#F3F1EA] focus:border-[#82b6fd] focus:outline-none focus:ring-2 focus:ring-[#82b6fd]/30"
                        />
                    </div>

                    <div>
                        <label htmlFor="otp" className="mb-2 block text-center text-[11px] font-semibold uppercase tracking-wider text-[#D6D2C4]">
                            Verification Code
                        </label>

                        <input
                            type="text"
                            id="otp"
                            name="otp_code"
                            value={otp}
                            onChange={handleOtpChange}
                            placeholder="000000"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            required
                            className="h-16 w-full rounded-lg border border-[#24344d] bg-[#121c2b] text-center text-3xl font-semibold tracking-[0.4em] text-[#F3F1EA] placeholder:text-[#40516A] focus:border-[#82b6fd] focus:outline-none focus:ring-2 focus:ring-[#82b6fd]/30"
                        />

                        <p className="mt-2 text-center text-xs text-[#A8A498]">
                            Enter the six-digit code from your email.
                        </p>
                    </div>

                    {error && (
                        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                            {error}
                        </p>
                    )}

                    {message && (
                        <p role="status" className="rounded-lg border border-[#82b6fd]/20 bg-[#82b6fd]/10 p-3 text-sm text-[#82b6fd]">
                            {message}
                        </p>
                    )}

                    <button
    type="submit"
    disabled={
        verifying ||
        resending ||
        otp.length !== 6
    }
    className="w-full rounded-lg bg-[#3B72B5] py-3.5 text-sm font-semibold text-white transition hover:bg-[#4a82c6] disabled:cursor-not-allowed disabled:opacity-50"
>
    {verifying ? "Verifying..." : "Verify Email"}
</button>

                </form>

                <div className="mt-6 text-center">
                    <p className="text-sm text-[#A8A498]">
                        Didn't receive the code?
                    </p>

                    <button
    type="button"
    onClick={handleResend}
    disabled={
        resending ||
        verifying ||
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
                </div>

                <div className="mt-7 border-t border-white/10 pt-5 text-center">
                    <Link
                        to="/"
                        className="text-sm text-[#A8A498] transition hover:text-[#F3F1EA]"
                    >
                        ← Return to Home
                    </Link>
                </div>

            </section>
        </main>
    );
}
