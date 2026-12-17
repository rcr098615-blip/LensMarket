import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";

export default function ProtectedRoute({ children }) {

    const {
        isAuthenticated,
        user,
        userLoading
    } = useAuth();

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (userLoading) {
        return <div>Checking account access...</div>;
    }

    if (!user || user.role !== "customer") {
        return (
            <Navigate
                to={user?.role === "admin" ? "/admin" : "/store"}
                replace
            />
        );
    }

    return children;
}