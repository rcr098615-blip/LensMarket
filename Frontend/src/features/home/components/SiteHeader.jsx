
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/useAuth";
import { useWishlist } from "../../../context/useWishlist";
import { useState } from "react";
import ConfirmationDialog from "../../admin/components/ConfirmationDialog";

export default function SiteHeader() {
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
    const {
        isAuthenticated,
        user,
        userLoading,
        logout,
    } = useAuth();

    const isAdmin = Boolean(
        isAuthenticated &&
        !userLoading &&
        user?.role === "admin" &&
        user?.is_staff === true
    );

    const isCustomer = Boolean(
        isAuthenticated &&
        !userLoading &&
        user?.role === "customer"
    );
    const { wishlist } = useWishlist();
    const wishlistCount = wishlist?.length ?? 0;
    const navigate = useNavigate();

    const handleLogout = () => {
        setLogoutConfirmOpen(false);

        navigate("/store", { replace: true });

        void logout();
    };

    const linkClass = ({ isActive }) =>
        `text-sm transition-colors ${
            isActive
                ? "text-sky-300"
                : "text-white/65 hover:text-white"
        }`;

    return (
        <>
        <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0D1420]/95 text-white backdrop-blur">

            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">

                {/* Logo */}
                <Link to="/store" className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg border border-sky-400/60 font-semibold text-sky-300">
                        L
                    </span>

                    <span className="text-sm font-semibold tracking-[0.15em]">
                        LENS MARKET
                    </span>
                </Link>

                {/* Navigation */}
                <nav className="hidden items-center gap-7 md:flex">
                    <NavLink to="/" className={linkClass}>
                        Home
                    </NavLink>

                    <NavLink to="/store" className={linkClass}>
                        Store
                    </NavLink>

                    {isCustomer && (
    <>
        <NavLink to="/wishlist" className={linkClass}>
            Wishlist
            {wishlistCount > 0 && ` (${wishlistCount})`}
        </NavLink>

        <NavLink to="/cart" className={linkClass}>
            Cart
        </NavLink>

        <NavLink to="/orders" className={linkClass}>
            Orders
        </NavLink>

        <NavLink to="/wallet" className={linkClass}>
            Wallet
        </NavLink>
    </>
)}

{isAdmin && (
    <NavLink to="/admin" className={linkClass}>
        Admin Dashboard
    </NavLink>
)}
                </nav>

                {/* Account actions */}
<div className="flex items-center gap-3">

    {(isCustomer || isAdmin) && (
        <>
            {isCustomer && (
                <Link
                    to="/account"
                    className="rounded-lg border border-sky-400/40 px-3 py-2 text-sm text-sky-300 transition hover:bg-sky-400/10"
                >
                    My Account
                </Link>
            )}

            {isAdmin && (
                <Link
                    to="/admin"
                    className="rounded-lg border border-sky-400/40 px-3 py-2 text-sm text-sky-300 transition hover:bg-sky-400/10 md:hidden"
                >
                    Admin Dashboard
                </Link>
            )}

            <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm text-white/70 transition hover:border-red-400/50 hover:text-red-400"
            >
                Sign Out
            </button>
        </>
    )}

    {!isAuthenticated && (
        <>
            <Link
                to="/login"
                className="rounded-lg border border-white/20 px-4 py-2 text-sm font-medium transition hover:border-sky-300/60"
            >
                Sign In
            </Link>

            <Link
                to="/register"
                className="hidden rounded-lg bg-[#3B72B5] px-4 py-2 text-sm font-semibold transition hover:bg-[#4a82c6] sm:block"
            >
                Create Account
            </Link>
        </>
    )}

</div>
            </div>
        </header>

        <ConfirmationDialog
            isOpen={logoutConfirmOpen}
            title="Sign out of LensMarket?"
            message="Are you sure you want to sign out of your account?"
            confirmText="Sign Out"
            cancelText="Stay Logged In"
            onConfirm={handleLogout}
            onCancel={() => setLogoutConfirmOpen(false)}
        />

        </>
    );
}
