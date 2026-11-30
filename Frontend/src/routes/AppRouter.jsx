import {Routes,Route} from "react-router-dom";
import IntroPage from "../features/intro/pages/IntroPage";
import Dissected_Page from "../features/intro/pages/DissectedCamera";
import StorePage from "../features/home/pages/StorePage";
import LoginPage from "../features/auth/pages/LoginPage";
import ProfilePage from "../features/profile/pages/ProfilePage";


export default function AppRouter()
{
    return(
        <div>
        <Routes>
            <Route path="/" element={<IntroPage/>}/>
            <Route path="/dissect" element={<Dissected_Page/>}/>
            <Route path="/store" element={<StorePage/>}/>
            <Route path="/login" element={<LoginPage/>}/>
            <Route path="/account" element={<ProfilePage/>}/>
        </Routes>
        </div>
    )
}