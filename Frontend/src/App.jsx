import './App.css';

import AppRouter from "./routes/AppRouter";
import { AuthProvider } from "./context/AuthContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { WishlistProvider } from "./context/WishlistContext.jsx";


function App() {

    return (
        <AuthProvider>
            <CartProvider>
                <WishlistProvider>
                    <AppRouter />
                </WishlistProvider>
            </CartProvider>
        </AuthProvider>
    );
}

export default App;