// import {useState} from 'react';
// import {useNavigate} from 'react-router-dom';

// export default function Login()
// {
//     const navigate = useNavigate();
//     const [data,setData] = useState({"email":"","password":""})

//     const handleChange = (e) => {
//         const {name ,value}= e.target;

//     setData((prev) => ({...prev,[name]:value}));
// }
//     const onSubmit = async (e) => {
//         e.preventDefault();

//             try
//             {
//                 const response = await fetch("/api/auth/login/", {
//                     method:"POST", headers:{ "Content-Type" : "application/json",},
//                     body:JSON.stringify(data),
//                 });
//                 const result = await response.json()
//                 if(response.ok)
//                 {
//                     if(result.access && result.refresh)
//                     {
//                         sessionStorage.setItem("accessToken",result.access);
//                         sessionStorage.setItem("refreshToken",result.refresh);
//                         navigate("/account")
//                     }
//                     else
//                     {
//                         throw new Error("Token verification failed.")
//                     }

//                 }
//                 else
//                 {
//                     throw new Error(result.email || result.detail || result.message || `HTTP Error! Status: ${response.status}`)

//                 }
//             }
//             catch(error)
//             {
//                 console.error("POST request failed:",error.message);
//             }


// }
//     return(
//         <div>
//             <form onSubmit={onSubmit}>
//                 <div>
//                     <label htmlFor="email">E-Mail</label>
//                     <input type="email" name="email" id="email" value={data.email} onChange={handleChange} placeholder="123@gmail.com" required/>
//                 </div>
//                 <div>
//                     <label htmlFor="password">Password</label>
//                     <input type="password" name="password" id="password" value={data.password} onChange={handleChange} required/>
//                 </div>
//                 <button type="submit" >Sign-in</button>
//             </form>
//         </div>
//     )
// }


import  {useAuth} from "../../../context/useAuth";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";


const labelClass = "mb-2 block text-[11px] font-medium uppercase tracking-[0.12em] text-slate-300";
const inputWrap =
  "relative flex items-center rounded-xl border border-white/10 bg-[#080d17] transition focus-within:border-sky-400/60 focus-within:ring-1 focus-within:ring-sky-400/40";
const inputClass =
  "w-full bg-transparent py-3.5 pl-11 pr-11 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none";
const iconClass = "pointer-events-none absolute left-4 h-4 w-4 text-slate-400";

export default function Login() {
  const navigate = useNavigate();
  const { login, user, userLoading } = useAuth();
  const [data, setData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loginPending, setLoginPending] = useState(false);

useEffect(() => {

    if (!loginPending || userLoading || !user) {
        return;
    }

    const isAdmin =
        user.role === "admin" && user.is_staff === true;

    navigate(isAdmin ? "/admin" : "/store", {
        replace: true,
    });
}, [loginPending, userLoading, user, navigate]);


  const handleChange = (e) => {
    const { name, value } = e.target;
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await fetch("/api/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();

      if (response.ok)
      {
        if (result.access && result.refresh) {
    login(result.access, result.refresh);
    setLoginPending(true);
        }
        else
        {
          throw new Error("Token verification failed.");
        }
      }
      else
      {
        throw new Error(result.email || result.detail || result.message || `HTTP Error! Status: ${response.status}`);
      }
    }
    catch (error)
    {
      console.error("POST request failed:", error.message);
      setError(error.message);
    }
  };



  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0d1420] px-4 py-10 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111c2e] p-6 shadow-2xl shadow-black/50 sm:p-7">

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#080d17] p-1 text-sm">
          <span
            aria-current="page"
            className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#172740] py-2.5 font-medium text-white"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
            </svg>
            Sign In
          </span>
          <Link
            to="/register"
            className="flex items-center justify-center gap-2 rounded-lg py-2.5 text-slate-400 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M19 8v6M22 11h-6" />
            </svg>
            Create Account
          </Link>
        </div>

        <h1 className="mt-7 text-2xl font-semibold tracking-tight">Welcome Back</h1>
        <p className="mt-2 text-sm text-slate-400">Enter your credentials to access your account.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="email" className={labelClass}>Email Address</label>
            <div className={inputWrap}>
              <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3 7l9 6 9-6" />
              </svg>
              <input
                type="email"
                name="email"
                id="email"
                value={data.email}
                onChange={handleChange}
                placeholder="name@example.com"
                autoComplete="email"
                className={inputClass}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className={labelClass}>Password</label>
            <div className={inputWrap}>
              <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                id="password"
                value={data.password}
                onChange={handleChange}
                placeholder="Enter your password"
                autoComplete="current-password"
                className={inputClass}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 rounded p-1 text-slate-400 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  {showPassword ? (
                    <>
                      <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3 3.6M6.5 7.5C4 9.2 2.5 12 2.5 12S6 18 12 18c1.4 0 2.7-.3 3.8-.8" />
                      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                    </>
                  ) : (
                    <>
                      <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  )}
                </svg>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            {/* <label className="flex cursor-pointer items-center gap-2 text-slate-300">
              <input type="checkbox" name="remember" className="h-4 w-4 rounded border-white/20 accent-sky-500" />
              Remember Me
            </label> */}
            <Link to="/forgot-password" className="font-medium text-sky-400 transition hover:text-sky-300">
              Forgot Password?
            </Link>
          </div>

          {(error || (loginPending && !userLoading && !user)) && (
    <p
        role="alert"
        className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
    >
        {error || "Unable to retrieve your account information. Please sign in again."}
    </p>
)}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3b72b5] py-3.5 text-sm font-semibold text-white transition hover:bg-[#4a82c6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            Sign In
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Don't have an account?{" "}
          <Link to="/register" className="font-medium text-sky-400 transition hover:text-sky-300">
            Create Account
          </Link>
        </p>
      </div>

      <Link to="/store" className="mt-7 flex items-center gap-2 text-sm text-slate-400 transition hover:text-white">
        <span aria-hidden="true">←</span> Continue as Guest to Storefront
      </Link>
    </div>
  );
}
