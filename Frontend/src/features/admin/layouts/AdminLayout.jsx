import { NavLink } from "react-router-dom";

export default function AdminLayout({ children }) {
    const navClass = ({ isActive }) =>
        `block rounded-lg px-4 py-3 text-sm transition-colors ${
            isActive
                ? "bg-slate-700 text-white"
                : "text-slate-300 hover:bg-slate-800 hover:text-white"
        }`;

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

                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-8">
                    <div>
                        <p className="text-xs font-semibold tracking-widest text-slate-400">
                            ADMINISTRATION
                        </p>
                        <h2 className="text-lg font-semibold">
                            Management Dashboard
                        </h2>
                    </div>
                </header>

                <main className="p-8">
                    {children}
                </main>

            </div>
        </div>
    );
}