import { useEffect, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import API from "../api/axios";
import { useNavigate, Navigate } from "react-router-dom";
import { clearGuestSession, createGuestUser } from "../utils/guestSession";

import Logo from "../components/Logo.jsx";
import ProductBoard from "../components/login/ProductBoard.jsx";
import RisingTicks from "../components/login/RisingTicks.jsx";
import { ArrowUpRight, Moon, Sun } from "../components/icons.js";
import { iconButton, secondaryButton } from "../components/styles.js";
import { cn } from "@/lib/utils";
import useTheme from "../theme/useTheme.js";
import useAuth from "../auth/useAuth.js";
import SessionStatus from "../auth/SessionStatus.jsx";
import { sessionDestination } from "../utils/session.js";
import { isStaffRole } from "../utils/permissions.js";

function Login() {
  const { user, loading, error: sessionError, retry, updateUser } = useAuth();
  const navigate = useNavigate(), { theme, toggle } = useTheme();
  const [googleError, setGoogleError] = useState("");
  // Google draws its own button and needs a pixel width: the panel minus its padding.
  const [googleWidth] = useState(() => String(window.innerWidth >= 1024 ? 356 : Math.min(400, window.innerWidth - 48)));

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

  return (
    <main className="app-shell w-full p-2 lg:p-3">
      <div className="fill-cols grid gap-1.5 lg:grid-cols-[384px_minmax(0,1fr)] lg:!grid-rows-[minmax(0,1.35fr)_auto_minmax(264px,1fr)] lg:!overflow-hidden">
        <div className="grid min-w-0 gap-1.5 lg:row-span-3 lg:grid-rows-subgrid">
          <section aria-label="Welcome" className="insight-surface relative flex min-h-[230px] flex-col lg:row-span-2 overflow-hidden rounded-xl p-4 lg:min-h-0">
            <div className="flex shrink-0 items-center justify-between">
              <Logo name onBrand />
              <button type="button" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} className={cn(iconButton, "-m-1 hover:bg-foreground/10 focus-visible:outline-current")}>{theme === "dark" ? <Sun weight="fill" className="h-4 w-4" /> : <Moon weight="fill" className="h-4 w-4" />}</button>
            </div>
            <h1 className="mt-4 shrink-0 text-[36px] font-normal leading-[38px] tracking-[-0.04em] lg:mt-5 lg:text-[42px] lg:leading-[43px]">Every drive, test and offer on one&nbsp;screen.</h1>
            <RisingTicks className="-mx-4 -mb-4 mt-4 min-h-0 flex-1 px-4" />
          </section>

          <section aria-labelledby="sign-in" className="flex flex-col rounded-xl bg-card p-4">
            <h2 id="sign-in" className="text-[28px] font-normal leading-8 tracking-[-0.03em]">Sign in or sign up</h2>
            {/* One slot for guidance or a problem, so the panel never changes height. */}
            <div className="mb-3 mt-2 min-h-[44px] text-[14px] leading-[21px]">
              {googleError ? <p role="alert" className="text-destructive">{googleError}</p>
                : sessionError ? <p role="status">The server isn’t answering. Reconnecting… <button type="button" onClick={retry} className="underline underline-offset-4">Try now</button></p>
                  : <p className="text-muted-foreground">Use the Google account your placement office added. New students set up their profile next.</p>}
            </div>

            <div className="mt-auto min-h-[44px]" style={{ colorScheme: "light" }}>
              <GoogleLogin
                key={theme}
                onSuccess={handleGoogleSuccess}
                onError={() => {
                  setGoogleError(
                    "Google could not open the sign-in window. Allow pop-ups for this site and try again."
                  );
                }}
                theme={theme === "dark" ? "outline" : "filled_black"}
                shape="rectangular"
                size="large"
                text="continue_with"
                logo_alignment="left"
                width={googleWidth}
              />
            </div>
            <button type="button" onClick={handleGuestLogin} className={cn(secondaryButton, "mt-1 h-10 w-full shrink-0 justify-between")}>Look around as a guest<ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5" /></button>
            <p className="mt-2 text-[12px] leading-4 text-muted-foreground">Guests get a sample profile. Nothing they do reaches the placement office.</p>
          </section>
        </div>

        <ProductBoard />
      </div>
    </main>
  );
}

export default Login;
