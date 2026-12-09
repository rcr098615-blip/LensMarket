import {Routes,Route} from "react-router-dom";
import IntroPage from "../features/intro/pages/IntroPage";
import Dissected_Page from "../features/intro/pages/DissectedCamera";
import StorePage from "../features/home/pages/StorePage";
import LoginPage from "../features/auth/pages/LoginPage";
import ProfilePage from "../features/profile/pages/ProfilePage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import VerifyEmailPage from "../features/auth/pages/VerifyEmailPage"
import ForgotPasswordPage from "../features/auth/pages/ForgotPasswordPage";
import ResetPasswordPage from "../features/auth/pages/ResetPasswordPage";
import ProtectedRoute from "./ProtectedRoute";
import AdminProtectedRoute from "./AdminProtectedRoute";
import AdminDashboard from "../features/admin/pages/AdminDashboard";
import AdminCustomers from "../features/admin/pages/AdminCustomers";
import AdminCategories from "../features/admin/pages/AdminCategories";
import AdminProducts from "../features/admin/pages/AdminProducts";

export default function AppRouter()
{
    return(
        <div>
        <Routes>
            <Route path="/" element={<IntroPage/>}/>
            <Route path="/dissect" element={<Dissected_Page/>}/>
            <Route path="/store" element={<StorePage/>}/>
            <Route path="/login" element={<LoginPage/>}/>
            <Route path="/account" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}/>
            <Route path="/register" element={<RegisterPage/>}/>
            <Route path="/verify" element={<VerifyEmailPage/>}/>
            <Route path="/forgot-password" element={<ForgotPasswordPage/>}/>
            <Route path="/reset-password" element={<ResetPasswordPage/>}/>
            <Route path="/admin" element={
                    <AdminProtectedRoute>
                        <AdminDashboard />
                    </AdminProtectedRoute>
                    }/>
            <Route path="/admin/users" element={
                    <AdminProtectedRoute>
                        <AdminCustomers/>
                    </AdminProtectedRoute>
                    }/>
            <Route path="/admin/categories" element={
                <AdminProtectedRoute>
                        <AdminCategories/>
                </AdminProtectedRoute>
                    }/>
            <Route path="/admin/products" element={
                <AdminProtectedRoute>
                    <AdminProducts />
                </AdminProtectedRoute>
    }
/>
        </Routes>
        </div>
    )
}

