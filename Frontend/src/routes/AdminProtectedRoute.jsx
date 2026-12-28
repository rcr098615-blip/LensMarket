import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function AdminProtectedRoute({ children }) {
    const { isAuthenticated, user, userLoading } = useAuth();



    // 1. Not logged in? Return to the public storefront.
    if (!isAuthenticated) {
        return <Navigate to="/store" replace />;
    }

    // 2. Still retrieving user information? Wait.
    if (userLoading) {
        return <div>Checking admin access...</div>;
    }

    // 3. Logged in, but not an admin? Redirect.
    if (!user || user.role !== "admin" || user.is_staff !== true) {
        return <Navigate to="/store" replace />;
    }

    // 4. Valid admin? Allow access.
    return children;
}