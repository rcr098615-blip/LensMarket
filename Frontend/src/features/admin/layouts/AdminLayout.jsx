
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../../context/useAuth";
import ConfirmationDialog from "../components/ConfirmationDialog";

export default function AdminLayout({ children }) {
    const [accountMenuOpen, setAccountMenuOpen] = useState(false);
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);


    const { logout } = useAuth();


    const navClass = ({ isActive }) =>
        `block rounded-lg px-4 py-3 text-sm transition-colors ${
            isActive
                ? "bg-slate-700 text-white"
                : "text-slate-300 hover:bg-slate-800 hover:text-white"
        }`;

    const handleLogout = () => {
        void logout();
    };

    return (
        <div className="min-h-screen bg-slate-100 text-slate-900">

            {/* Sidebar */}
            <aside className="fixed inset-y-0 left-0 flex w-64 flex-col bg-[#111C2E] p-5 text-white">

                <div className="mb-10">
                    <h1 className="text-xl font-bold tracking-wider">
                        LENSMARKET
                    </h1>
                    <p className="mt-1 text-xs tracking-[0.2em] text-slate-400">
                        ADMIN CONSOLE
                    </p>
                </div>

                <p className="mb-3 px-4 text-xs font-semibold tracking-widest text-slate-500">
                    WORKSPACE
                </p>

                <nav className="space-y-2">
                    <NavLink to="/admin" end className={navClass}>
                        Overview
                    </NavLink>

                    <NavLink to="/admin/users" className={navClass}>
                        Customers
                    </NavLink>

                    <NavLink to="/admin/categories" className={navClass}>
                        Categories
                    </NavLink>

                    <NavLink to="/admin/products" className={navClass}>
                        Products
                    </NavLink>

                    <NavLink to="/admin/orders" className={navClass}>
                        Orders
                    </NavLink>

                    <NavLink to="/admin/returns" className={navClass}>
                        Returns
                    </NavLink>
                </nav>

                <div className="mt-auto border-t border-slate-700 pt-5">
                    <p className="text-xs text-slate-400">
                        LensMarket Administration
                    </p>
                </div>
            </aside>

            {/* Main content */}
            <div className="ml-64">

                {/* Header */}
                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-8">

                    <div>
                        <p className="text-xs font-semibold tracking-widest text-slate-400">
                            ADMINISTRATION
                        </p>
                        <h2 className="text-lg font-semibold">
                            Management Dashboard
                        </h2>
                    </div>

                    {/* Header actions */}
                    <div className="flex items-center gap-4">

                        <Link
                            to="/store"
                            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-500 hover:bg-slate-50"
                        >
                            Visit Store
                        </Link>

                        {/* Admin account menu */}
                        <div className="relative">

                            <button
                                type="button"
                                onClick={() =>
                                    setAccountMenuOpen((current) => !current)
                                }
                                aria-expanded={accountMenuOpen}
                                aria-haspopup="true"
                                className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 transition hover:bg-slate-50"
                            >
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111C2E] text-sm font-semibold text-white">
                                    A
                                </span>

                                <span className="text-sm font-medium text-slate-700">
                                    Admin Account
                                </span>

                                <span className="text-xs text-slate-500">
                                    {accountMenuOpen ? "▲" : "▼"}
                                </span>
                            </button>

                            {accountMenuOpen && (
                                <div
                                    role="menu"
                                    className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white py-2 shadow-lg"
                                >
                                    <p className="border-b border-slate-100 px-4 py-3 text-xs text-slate-500">
                                        Administrator
                                    </p>

                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                            setAccountMenuOpen(false);
                                            setLogoutConfirmOpen(true);
                                        }}
                                        className="w-full px-4 py-3 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                                    >
                                        Sign Out
                                    </button>
                                </div>
                            )}

                        </div>
                    </div>
                </header>

                <main className="p-8">
                    {children}
                </main>

            </div>

            {/* Logout confirmation */}
            <ConfirmationDialog
                isOpen={logoutConfirmOpen}
                title="Sign out of LensMarket?"
                message="Are you sure you want to sign out of the admin console?"
                confirmText="Sign Out"
                cancelText="Stay Logged In"

                onConfirm={handleLogout}
                onCancel={() => setLogoutConfirmOpen(false)}
            />

        </div>
    );
}
