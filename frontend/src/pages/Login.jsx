import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import API from "../api/axios";
import { useNavigate, Navigate } from "react-router-dom";
import { clearGuestSession, createGuestUser } from "../utils/guestSession";

import Logo from "../components/Logo.jsx";
import { ArrowUpRight, GraduationCap, Moon, Sun } from "../components/icons.js";
import useTheme from "../theme/useTheme.js";
import useAuth from "../auth/useAuth.js";
import SessionStatus from "../auth/SessionStatus.jsx";
import { sessionDestination } from "../utils/session.js";
import { isStaffRole } from "../utils/permissions.js";

function Login() {
  const { user, loading, error: sessionError, retry, updateUser } = useAuth();
  const navigate = useNavigate(), { theme, toggle } = useTheme();
  const [googleError, setGoogleError] = useState("");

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
    <main className="app-shell flex min-h-dvh flex-col gap-1.5 p-3 sm:p-[30px] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,38%)]">
      <section className="insight-surface flex min-h-[250px] flex-col justify-between rounded-xl p-6 text-brand-foreground sm:p-10">
        <div className="flex items-center gap-2.5 text-[14px]"><GraduationCap weight="fill" aria-hidden="true" className="h-5 w-5" />Campus placements</div>
        <h1 className="max-w-[9ch] text-[46px] font-normal leading-[0.98] tracking-[-0.035em] sm:text-[72px] xl:text-[92px]">MAIT Placement Portal</h1>
      </section>

      <section aria-labelledby="sign-in" className="flex flex-1 flex-col rounded-xl bg-card p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <Logo className="h-[34px]" />
          <button type="button" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{theme === "dark" ? <Sun weight="fill" className="h-4 w-4" /> : <Moon weight="fill" className="h-4 w-4" />}</button>
        </div>

        <div className="my-auto w-full max-w-[380px] py-12">
          <h2 id="sign-in" className="text-[34px] font-normal leading-none tracking-[-0.03em]">Sign in</h2>
          <p className="mt-3 text-[14px] leading-6 text-muted-foreground">Use the Google account your placement office approved.</p>

          {sessionError && <div role="status" className="mt-6 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
            <p>{sessionError}</p>
            <button type="button" onClick={retry} className="mt-2 font-medium underline underline-offset-4">Reconnect</button>
          </div>}

          <div className="mt-8 min-h-[44px]" style={{ colorScheme: "light" }}>
            <GoogleLogin
              key={theme}
              onSuccess={handleGoogleSuccess}
              onError={() => {
                setGoogleError(
                  "Google could not open the sign-in window. Allow pop-ups for this site and try again."
                );
              }}
              theme={theme === "dark" ? "filled_black" : "outline"}
              shape="rectangular"
              size="large"
              text="continue_with"
              width="300"
            />
          </div>
          {googleError && <p className="mt-3 text-sm text-destructive" role="alert">{googleError}</p>}
        </div>

        <div className="border-t border-border pt-6">
          <button type="button" onClick={handleGuestLogin} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-[14px] text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Continue as guest<ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5" /></button>
          <p className="mt-3 max-w-[380px] text-[12px] leading-5 text-muted-foreground">Look around with a sample profile. Guest applications stay in this browser tab and never reach the placement office.</p>
        </div>
      </section>
    </main>
  );
}

export default Login;
