import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api/axios";
import useAuth from "../auth/useAuth.js";
import { isStaffRole } from "../utils/permissions.js";
import { extraProfileState, profileExtrasPayload } from "../utils/profileFields.js";
import { profileFormIssue } from "../utils/formValidation.js";
import Logo from "../components/Logo.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SaveBar from "../components/SaveBar.jsx";
import { page, panel, primaryButton } from "../components/styles.js";
import StudentProfileDetails, { ProfileIdentityFields, ProfilePortfolio, ProfileProjects } from "../components/StudentProfileDetails.jsx";

export default function CompleteProfile() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => ({
    ...extraProfileState(user || {}), name: user?.name || "", enrollmentNo: user?.enrollmentNo || "",
    collegeName: user?.collegeName || "", course: user?.course || "", branch: user?.branch || "",
    semester: user?.semester ?? "", passingYear: user?.passingYear ?? "", cgpa: user?.cgpa ?? "",
    contactNo: user?.contactNo || "", whatsappNo: user?.whatsappNo || "",
    totalBacklogs: user?.totalBacklogs ?? "", activeBacklogs: user?.activeBacklogs ?? "",
  }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const change = patch => setForm(previous => ({ ...previous, ...patch }));

  useEffect(() => {
    if (!user) navigate("/", { replace: true });
    else if (isStaffRole(user.role)) navigate("/admin", { replace: true });
    else if (user.profileCompleted) navigate("/dashboard", { replace: true });
  }, [navigate, user]);

  async function submit(event) {
    event.preventDefault();
    if (loading) return;
    const issue = profileFormIssue(form);
    if (issue) { setError(issue); return; }
    setLoading(true); setError("");
    try {
      const { data } = await API.put("/auth/update-profile", { ...form, ...profileExtrasPayload(form), whatsappNo: form.whatsappNo.trim() });
      updateUser(data.user);
      navigate("/dashboard", { replace: true });
    } catch (failure) { setError(failure.response?.data?.message || "Unable to save your profile. Please try again."); }
    finally { setLoading(false); }
  }

  if (!user || isStaffRole(user.role)) return null;
  return <div className="app-shell">
    <form onSubmit={submit} className={page} aria-label="Complete your profile">
      <div className="flex h-[52px] shrink-0 items-center"><Logo name /></div>
      <PageHeader kicker={`Welcome${user.name ? `, ${user.name.split(" ")[0]}` : ""}`} title="Set up your profile"><p className="max-w-[44ch] text-[14px] leading-6 text-muted-foreground">Recruiters see these details when you apply, and they decide which drives are open to you.</p></PageHeader>
      <div className="fill-cols grid items-start gap-1.5 lg:grid-cols-[minmax(320px,31%)_minmax(0,1fr)]">
        <aside className="contents min-w-0 gap-1.5 lg:grid [&>section:last-child]:order-last">
          <section className={panel}><h2 className="mb-5 text-[14px] font-normal leading-5 text-muted-foreground">You</h2><ProfileIdentityFields form={form} onChange={change} disabled={loading} /><p className="mt-4 break-words text-[13px] leading-5 text-muted-foreground">Signed in as {user.email}</p></section>
          <ProfilePortfolio form={form} onChange={change} disabled={loading} editing />
        </aside>
        <div className="grid min-w-0 gap-1.5">
          <StudentProfileDetails form={form} onChange={change} disabled={loading} editing />
          <ProfileProjects form={form} onChange={change} disabled={loading} editing />
        </div>
      </div>
      <SaveBar error={Boolean(error)} message={error || "You can change all of this later. Upload your resume from your profile."}><button type="submit" disabled={loading} className={primaryButton}>{loading ? "Saving…" : "Finish and continue"}</button></SaveBar>
    </form>
  </div>;
}
