import {useState} from 'react';
import {useNavigate,Link} from "react-router-dom";
import { apiUrl } from "../../../config/api";

export default function ForgotPasswordPage()
{
    const navigate = useNavigate();

    const [email,setEmail] = useState("");
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState("");


    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try
        {
            const response = await fetch(apiUrl("/api/auth/forgot-password/"),
                {method:"POST",headers:{"Content-Type":"application/json",},
                body:JSON.stringify({email})});

                const result = await response.json().catch(() => ({}));

                if(!response.ok)
                {
                    throw new Error(result.email?.[0] || result.detail || result.message || "Unable to process request.");
                }

                const requestedAt = Date.now();

                sessionStorage.setItem("passwordResetEmail", email);
                sessionStorage.setItem(
                    "passwordResetRequestedAt",
                    String(requestedAt)
                );

                navigate("/reset-password", {
                    state: { email },
                });

        }
        catch(error)
        {
            setError(error.message)
        }
        finally
        {
            setLoading(false);
        }
    }
    return (
        <main className="flex min-h-screen items-center justify-center bg-[#101827] px-4 py-10 text-[#F3F1EA]">

            <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#162032] p-7 shadow-2xl">

                <div className="mb-6 flex justify-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#82b6fd]/10 text-[#82b6fd]">
                        <span className="material-symbols-outlined text-3xl">
                            lock_reset
                        </span>
                    </div>
                </div>

                <h1 className="text-center font-['Newsreader',serif] text-3xl">
                    Forgot Password?
                </h1>

                <p className="mt-3 text-center text-sm leading-relaxed text-[#A8A498]">
                    Enter your registered email address.
                    We'll send you a password reset code.
                </p>

                <form onSubmit={handleSubmit} className="mt-7 space-y-5">

                    <div>
                        <label
                            htmlFor="email"
                            className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-[#D6D2C4]"
                        >
                            Email Address
                        </label>

                        <input
                            type="email"
                            id="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@example.com"
                            autoComplete="email"
                            required
                            className="h-12 w-full rounded-lg border border-[#24344d] bg-[#121c2b] px-4 text-sm text-[#F3F1EA] placeholder:text-[#A8A498] focus:border-[#82b6fd] focus:outline-none focus:ring-2 focus:ring-[#82b6fd]/30"
                        />
                    </div>

                    {error && (
                        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-[#3B72B5] py-3.5 text-sm font-semibold text-white transition hover:bg-[#4a82c6] disabled:opacity-50"
                    >
                        {loading ? "Sending..." : "Send Reset Code"}
                    </button>

                </form>

                <div className="mt-6 text-center">
                    <Link
                        to="/login"
                        className="text-sm text-[#82b6fd] hover:text-white"
                    >
                        ← Back to Sign In
                    </Link>
                </div>

            </section>
        </main>
    );

}