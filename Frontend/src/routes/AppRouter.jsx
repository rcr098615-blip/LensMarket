
import { Routes, Route } from "react-router-dom";

import IntroPage from "../features/intro/pages/IntroPage";
import Dissected_Page from "../features/intro/pages/DissectedCamera";

import StorePage from "../features/home/pages/StorePage";

import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import VerifyEmailPage from "../features/auth/pages/VerifyEmailPage";
import ForgotPasswordPage from "../features/auth/pages/ForgotPasswordPage";
import ResetPasswordPage from "../features/auth/pages/ResetPasswordPage";

import ProfilePage from "../features/profile/pages/ProfilePage";

import AdminDashboard from "../features/admin/pages/AdminDashboard";
import AdminCustomers from "../features/admin/pages/AdminCustomers";
import AdminCategories from "../features/admin/pages/AdminCategories";
import AdminProducts from "../features/admin/pages/AdminProducts";

import ProductListPage from "../features/catalog/pages/ProductListPage";
import ProductDetailPage from "../features/catalog/pages/ProductDetailPage";

import CartPage from "../features/cart/pages/CartPage";
import CheckoutPage from "../features/checkout/pages/CheckoutPage";

import WishlistPage from "../features/wishlist/pages/WishlistPage";

import ProtectedRoute from "./ProtectedRoute";
import AdminProtectedRoute from "./AdminProtectedRoute";
import PageTransitionLayout from "./PageTransitionLayout";
import OrderHistoryPage from "../features/orders/pages/OrderHistoryPage";
import OrderDetailPage from "../features/orders/pages/OrderDetailPage";

import AdminOrders from "../features/admin/pages/AdminOrders";
import AdminOrderDetail from "../features/admin/pages/AdminOrderDetail";

import AdminReturns from "../features/admin/pages/AdminReturns";

import WalletPage from "../features/wallet/pages/WalletPage";
import NotFoundPage from "../features/errors/pages/NotFoundPage";


export default function AppRouter() {
    return (
        <div>
            <Routes>

                <Route element={<PageTransitionLayout />}>

                    {/* Public pages */}

                    <Route path="/" element={<IntroPage />} />
                    <Route path="/dissect" element={<Dissected_Page />} />
                    <Route path="/store" element={<StorePage />} />

                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/verify" element={<VerifyEmailPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />

                    {/* Customer pages */}

                    <Route
                        path="/account"
                        element={
                            <ProtectedRoute>
                                <ProfilePage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/cart"
                        element={
                            <ProtectedRoute>
                                <CartPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
    path="/wishlist"
    element={
        <ProtectedRoute>
            <WishlistPage />
        </ProtectedRoute>
    }
/>

                    <Route
                        path="/checkout"
                        element={
                            <ProtectedRoute>
                                <CheckoutPage />
                            </ProtectedRoute>
                        }
                    />
                    {/* Customer order pages */}

<Route
    path="/orders"
    element={
        <ProtectedRoute>
            <OrderHistoryPage />
        </ProtectedRoute>
    }
/>

<Route
    path="/orders/:orderId"
    element={
        <ProtectedRoute>
            <OrderDetailPage />
        </ProtectedRoute>
    }
/>

<Route
    path="/wallet"
    element={
        <ProtectedRoute>
            <WalletPage />
        </ProtectedRoute>
    }
/>

                    {/* Product pages */}

                    <Route path="/products" element={<ProductListPage />} />

                    <Route
                        path="/products/:id"
                        element={<ProductDetailPage />}
                    />

                    {/* Admin pages */}

                    <Route
                        path="/admin"
                        element={
                            <AdminProtectedRoute>
                                <AdminDashboard />
                            </AdminProtectedRoute>
                        }
                    />

                    <Route
                        path="/admin/users"
                        element={
                            <AdminProtectedRoute>
                                <AdminCustomers />
                            </AdminProtectedRoute>
                        }
                    />

                    <Route
                        path="/admin/categories"
                        element={
                            <AdminProtectedRoute>
                                <AdminCategories />
                            </AdminProtectedRoute>
                        }
                    />

                    <Route
                        path="/admin/products"
                        element={
                            <AdminProtectedRoute>
                                <AdminProducts />
                            </AdminProtectedRoute>
                        }
                    />
                    <Route
                        path="/admin/orders"
                        element={
                            <AdminProtectedRoute>
                                <AdminOrders />
                            </AdminProtectedRoute>
                        }
                    />

                </Route>

                <Route
                    path="/admin/orders/:orderId"
                    element={
                    <AdminProtectedRoute>
                        <AdminOrderDetail />
                    </AdminProtectedRoute>
                    }
                />

                <Route
                    path="/admin/returns"
                    element={
                    <AdminProtectedRoute>
                        <AdminReturns />
                    </AdminProtectedRoute>
                    }
                />

                {/* Catch-all route for unknown URLs */}
                <Route
                    path="*"
                    element={<NotFoundPage />}
                />

            </Routes>

                    


        </div>
    );
}
