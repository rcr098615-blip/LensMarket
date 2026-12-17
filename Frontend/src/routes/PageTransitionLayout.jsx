import { ViewTransition } from "react";
import { Outlet } from "react-router-dom";

export default function PageTransitionLayout() {

    return (
        <ViewTransition
            update="page-transition"
            default="none"
        >
            <div>
                <Outlet />
            </div>
        </ViewTransition>
    );
}