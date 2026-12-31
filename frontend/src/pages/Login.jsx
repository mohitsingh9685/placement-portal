import { useEffect, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import API from "../api/axios";
import { useNavigate, Navigate } from "react-router-dom";
import { clearGuestSession, createGuestUser } from "../utils/guestSession";

import Logo from "../components/Logo.jsx";
import campus from "../assets/campus.webp";
import campusSmall from "../assets/campus-small.webp";
import useAuth from "../auth/useAuth.js";
import SessionStatus from "../auth/SessionStatus.jsx";
import { BRAND } from "../brand.js";
import { sessionDestination } from "../utils/session.js";
import { isStaffRole } from "../utils/permissions.js";

// Google draws its own button at a fixed 40px height, so it is enlarged to match the page.
const GOOGLE_SCALE = 1.2;

function Login() {
  const { user, loading, error: sessionError, retry, updateUser } = useAuth();
  const navigate = useNavigate();
  const [googleError, setGoogleError] = useState("");
  const [googleWidth] = useState(() => String(Math.floor(Math.min(354, window.innerWidth - 82) / GOOGLE_SCALE)));

  // While the server is down, ask quietly every few seconds and carry on as soon as it answers.
  useEffect(() => {
    if (!sessionError) return;
    const timer = setInterval(() => API.get("/auth/profile", { skipAuthRedirect: true, timeout: 4000 }).then(retry, failure => { if ([401, 403].includes(failure.response?.status)) retry(); }), 5000);
    return () => clearInterval(timer);
  }, [sessionError, retry]);

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      setGoogleError("");

      if (!credentialResponse.credential) {
        throw new Error("Google did not return a sign-in credential.");
      }

      // A successful real sign-in must always replace any old guest state.
      clearGuestSession();
      localStorage.removeItem("user");
      localStorage.removeItem("token");

      const res = await API.post(
        "/auth/google",
        {
          token: credentialResponse.credential,
        },
        {
          withCredentials: true,
        }
      );

      updateUser(res.data.user);

      if (isStaffRole(res.data.user.role)) {
        navigate("/admin");
      } else if (!res.data.user.profileCompleted) {
        navigate("/complete-profile");
      } else {
        navigate("/dashboard");
      }
    } catch (error) {
      console.error("Google Login Error:", error);
      setGoogleError(
        error.response?.data?.message ||
          error.message ||
          "Google login failed. Please try again."
      );
    }
  };

  const handleGuestLogin = async () => {
    // Remove any previous authenticated browser session before starting the demo.
    try {
      await API.post("/auth/logout");
    } catch {
      // A guest can start even when there was no prior session to clear.
    }

    localStorage.removeItem("token");
    clearGuestSession();
    updateUser(createGuestUser());
    navigate("/dashboard");
  };

  if (loading && !user) return <SessionStatus />;
  if (user) return <Navigate to={sessionDestination(user)} replace />;

  // The photo is always an evening scene, so this page looks the same in both themes.
  return (
    <main className="relative isolate flex min-h-dvh items-end justify-center overflow-hidden bg-[#1b1630] p-4 text-white sm:items-center lg:justify-end lg:pr-[9vw]">
      <picture>
        <source media="(max-width: 767px)" srcSet={campusSmall} />
        <img src={campus} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_40%]" />
      </picture>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0d0a1c]/60 via-transparent to-transparent" />

      <section aria-labelledby="sign-in" className="flex w-full max-w-[420px] flex-col items-center rounded-[28px] border border-white/20 bg-[#17112e]/45 px-[24px] py-8 text-center shadow-[0_30px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-xl sm:px-[32px] sm:py-10">
        <div className="flex h-[92px] w-[92px] items-center justify-center rounded-full border border-white/20 bg-white/10 shadow-[0_0_60px_rgba(52,211,153,0.5)]"><Logo className="h-[50px]" /></div>
        <h1 id="sign-in" className="mt-6 text-[32px] font-semibold leading-10 tracking-[-0.03em]">Welcome to {BRAND}</h1>
        <p className="mt-1.5 text-[16px] leading-6 text-white/75">Sign in with your college account</p>

        <div className="mt-8 flex h-[48px] w-full items-center justify-center" style={{ colorScheme: "light" }}>
          <div style={{ transform: `scale(${GOOGLE_SCALE})` }}>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => {
                setGoogleError(
                  "Google could not open the sign-in window. Allow pop-ups for this site and try again."
                );
              }}
              theme="outline"
              shape="pill"
              size="large"
              text="continue_with"
              logo_alignment="center"
              width={googleWidth}
            />
          </div>
        </div>
        <div aria-hidden="true" className="my-4 flex w-full items-center gap-3 text-[14px] text-white/60 before:h-px before:flex-1 before:bg-white/20 after:h-px after:flex-1 after:bg-white/20">or</div>
        <button type="button" onClick={handleGuestLogin} className="h-[48px] w-full rounded-full border border-white/25 bg-white/10 text-[16px] font-medium transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Continue as guest</button>

        {googleError ? <p role="alert" className="mt-4 text-[14px] leading-[21px] text-[#ffc2c2]">{googleError}</p>
          : sessionError && <p role="status" className="mt-4 text-[14px] leading-[21px] text-white/80">The server isn’t answering. Reconnecting… <button type="button" onClick={retry} className="underline underline-offset-4">Try now</button></p>}
      </section>
    </main>
  );
}

export default Login;
