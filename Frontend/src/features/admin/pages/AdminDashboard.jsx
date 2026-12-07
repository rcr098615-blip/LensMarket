import AdminLayout from "../layouts/AdminLayout";

export default function AdminDashboard() {
    return (
        <AdminLayout>
            <div className="space-y-6">

                <div>
                    <h1 className="text-2xl font-bold">
                        Dashboard Overview
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Welcome to LensMarket administration.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">

                    {["Customers", "Products", "Orders", "Revenue"].map((item) => (
                        <div
                            key={item}
                            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                        >
                            <p className="text-sm text-slate-500">{item}</p>
                            <h2 className="mt-3 text-3xl font-bold">—</h2>
                            <p className="mt-2 text-xs text-slate-400">
                                Awaiting data integration
                            </p>
                        </div>
                    ))}

                </div>

            </div>
        </AdminLayout>
    );
}