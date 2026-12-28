
import { Link } from "react-router-dom";

export default function NotFoundPage() {
    return (
        <main className="flex min-h-screen items-center justify-center bg-[#0D1420] px-6 text-[#f5f5f4]">
            <div className="max-w-xl text-center">

                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
                    LensMarket · Navigation
                </p>

                <h1 className="mt-6 text-8xl font-light tracking-tight text-sky-300">
                    404
                </h1>

                <h2 className="mt-5 text-2xl font-semibold">
                    Looks like we lost focus.
                </h2>

                <p className="mt-4 text-sm leading-relaxed text-white/55">
                    The page you're looking for doesn't exist or may have moved.
                    Let's get you back to the collection.
                </p>

                <Link
                    to="/store"
                    className="mt-8 inline-block rounded-lg bg-[#3B72B5] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4a82c6]"
                >
                    Return to Store
                </Link>

            </div>
        </main>
    );
}
