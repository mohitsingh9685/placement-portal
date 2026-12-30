import { profileFormIssue } from "../utils/formValidation.js";
import { openDocument } from "../utils/openDocument.js";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api/axios";
import useAuth from "../auth/useAuth.js";
import Navbar from "../components/Navbar";
import ResumeHistory from "../components/ResumeHistory.jsx";
import SaveBar from "../components/SaveBar.jsx";
import { BigNumber, Gauge, TickColumns } from "../components/overview/Charts.jsx";
import { ArrowUpRight, FileText, Pencil, Upload } from "../components/icons.js";
import { focusRing, page, panel, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import { profileChecklist } from "../utils/studentExperience.js";
import { initials } from "../utils/overview.js";
import { cn } from "@/lib/utils";
import StudentProfileDetails, { ProfileField, ProfilePortfolio, ProfileProjects, ProfileIdentityFields } from "../components/StudentProfileDetails.jsx";
import { extraProfileState, profileExtrasPayload } from "../utils/profileFields.js";
import { isGuestUser } from "../utils/guestSession";
import { isStaffRole } from "../utils/permissions.js";

const heading = "text-[14px] font-normal leading-5 text-muted-foreground";

function formFromProfile(user = {}) {
  return {
    ...extraProfileState(user),
    name: user.name || "", contactNo: user.contactNo || user.phone || "", whatsappNo: user.whatsappNo || "",
    cgpa: user.cgpa ?? "", branch: user.branch ?? "",
    activeBacklogs: user.activeBacklogs ?? user.activebacklogs ?? 0,
    totalBacklogs: user.totalBacklogs ?? "", enrollmentNo: user.enrollmentNo ?? "",
    collegeName: user.collegeName ?? "", course: user.course ?? "",
    semester: user.semester ?? "", passingYear: user.passingYear ?? "",
  };
}

function resumeFileName(resume) {
  if (!resume) return "";
  if (resume.fileName || resume.name) return resume.fileName || resume.name;
  const raw = resume.key || resume.url || "";
  if (!raw) return "Uploaded resume";
  try {
    const pathname = raw.startsWith("http") ? new URL(raw).pathname : raw;
    const name = decodeURIComponent(pathname.split("/").filter(Boolean).pop() || "");
    return /^[0-9a-f-]{32,}\.(pdf|doc|docx)$/i.test(name) ? "Uploaded resume" : name;
  } catch { return "Uploaded resume"; }
}

export default function Profile() {
  const { user: sessionUser, updateUser } = useAuth();
  const navigate = useNavigate();
  const isGuest = isGuestUser(sessionUser);
  const [profileUser, setProfileUser] = useState(sessionUser);
  const [form, setForm] = useState(() => formFromProfile(sessionUser || {}));
  const [loading, setLoading] = useState(true);
  const [loadVersion, setLoadVersion] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState(sessionUser?.profilePicture?.url || "");
  const [brokenPhoto, setBrokenPhoto] = useState("");
  const [uploadingResume, setUploadingResume] = useState(false);
  const [selectedResume, setSelectedResume] = useState(null);
  const busy = saving || uploadingPhoto || uploadingResume;

  useEffect(() => {
    if (isGuest) { navigate("/dashboard", { replace: true }); return; }
    const controller = new AbortController();
    API.get("/auth/profile", { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const user = data.user || data;
      if (isStaffRole(user.role)) { navigate("/admin-profile", { replace: true }); return; }
      setProfileUser(user);
      setForm(formFromProfile(user));
      setPreviewPhoto(user.profilePicture?.url || "");
      setLoadError("");
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError("Unable to load your profile.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [navigate, isGuest, loadVersion]);

  useEffect(() => () => {
    if (previewPhoto.startsWith("blob:")) URL.revokeObjectURL(previewPhoto);
  }, [previewPhoto]);

  const change = patch => setForm(previous => ({ ...previous, ...patch }));
  const showError = (error, fallback) => setFeedback({ error: true, text: error.response?.data?.message || error.message || fallback });

  function cancelEditing() {
    setForm(formFromProfile(profileUser));
    setSelectedPhoto(null);
    setSelectedResume(null);
    setPreviewPhoto(profileUser.profilePicture?.url || "");
    setFeedback(null);
    setEditMode(false);
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/jpg"].includes(file.type) || file.size === 0 || file.size > 2 * 1024 * 1024) {
      setFeedback({ error: true, text: "Choose a JPG, PNG or WEBP photo up to 2 MB." });
      event.target.value = "";
      setSelectedPhoto(null);
      setPreviewPhoto(profileUser.profilePicture?.url || "");
      return;
    }
    setFeedback(null);
    setSelectedPhoto(file);
    setPreviewPhoto(URL.createObjectURL(file));
  }

  async function handlePhotoUpload() {
    if (!selectedPhoto || busy) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const body = new FormData();
      body.append("profilePhoto", selectedPhoto);
      const { data } = await API.post("/v1/upload/profile-photo", body, { headers: { "Content-Type": "multipart/form-data" } });
      const updatedUser = { ...profileUser, profilePicture: data.profilePicture };
      setProfileUser(updatedUser);
      updateUser(updatedUser);
      setPreviewPhoto(data.profilePicture?.url || "");
      setSelectedPhoto(null);
      setFeedback({ text: "Profile photo updated." });
    } catch (error) { showError(error, "Unable to upload your photo."); }
    finally { setUploadingPhoto(false); }
  }

  function handleResumeChange(event) {
    const file = event.target.files?.[0];
    if (file && (!/\.(pdf|doc|docx)$/i.test(file.name) || file.size === 0 || file.size > 5 * 1024 * 1024)) {
      event.target.value = "";
      setSelectedResume(null);
      setFeedback({ error: true, text: "Choose a non-empty PDF, DOC or DOCX resume up to 5 MB." });
      return;
    }
    setSelectedResume(file || null);
    setFeedback(null);
  }

  async function handleResumeUpload() {
    if (!selectedResume || busy) return;
    setUploadingResume(true);
    setFeedback(null);
    try {
      const body = new FormData();
      body.append("resume", selectedResume);
      const { data } = await API.post("/v1/upload/resume", body, { headers: { "Content-Type": "multipart/form-data" } });
      const updatedUser = { ...profileUser, resume: { ...data.resume, fileName: data.resume?.fileName || selectedResume.name } };
      setProfileUser(updatedUser);
      updateUser(updatedUser);
      setSelectedResume(null);
      setFeedback({ text: "Resume uploaded." });
    } catch (error) { showError(error, "Unable to upload your resume."); }
    finally { setUploadingResume(false); }
  }

  async function handleViewResume() {
    setFeedback(null);
    try {
      await openDocument(async () => {
        const { data } = await API.get("/v1/upload/resume/view");
        if (!data.signedUrl) throw new Error("Resume not found.");
        return data.signedUrl;
      });
    } catch (error) { showError(error, "Unable to open your resume."); }
  }

  async function handleUpdate(event) {
    event.preventDefault();
    if (!editMode || busy) return;
    const issue = profileFormIssue(form);
    if (issue) { setFeedback({ error: true, text: issue }); return; }
    setSaving(true);
    setFeedback(null);
    try {
      // Keep the immutable Google email and existing skills out of profile edits.
      const { data } = await API.put("/auth/update-profile", {
        ...profileExtrasPayload(form),
        name: form.name, contactNo: form.contactNo, whatsappNo: form.whatsappNo.trim(),
        cgpa: form.cgpa, branch: form.branch, activeBacklogs: form.activeBacklogs,
        totalBacklogs: form.totalBacklogs, enrollmentNo: form.enrollmentNo,
        collegeName: form.collegeName, course: form.course,
        semester: form.semester || undefined, passingYear: form.passingYear || undefined,
      });
      const updatedUser = data.user || data;
      setProfileUser(updatedUser);
      setForm(formFromProfile(updatedUser));
      updateUser(updatedUser);
      const uploadsPending = Boolean(selectedPhoto || selectedResume);
      setEditMode(uploadsPending);
      if (!selectedPhoto) setPreviewPhoto(updatedUser.profilePicture?.url || "");
      setFeedback({ text: uploadsPending ? "Profile saved. Upload your selected files to finish." : "Profile saved." });
    } catch (error) { showError(error, "Unable to save your profile."); }
    finally { setSaving(false); }
  }

  if (isGuest || !profileUser || isStaffRole(profileUser.role)) return null;
  const hasResume = Boolean(profileUser.resume?.versionId || profileUser.resume?.url || profileUser.resume?.key);
  const placed = profileUser.placementStatus === "PLACED", locked = !editMode || busy || Boolean(loadError);
  const checklist = profileChecklist(profileUser), ready = checklist.filter(item => item.complete).length, missing = checklist.filter(item => !item.complete);
  const semesters = [...(profileUser.semesterCgpa || [])].filter(item => Number(item.cgpa) > 0).sort((a, b) => Number(a.sem) - Number(b.sem));

  return <div className="app-shell"><Navbar />
    <main className={page}>
      <header className="flex flex-wrap items-end justify-between gap-6 pb-7 pt-8 sm:pt-12">
        <div className="flex min-w-0 max-w-full flex-wrap items-end gap-x-6 gap-y-4">
          {previewPhoto && previewPhoto !== brokenPhoto ? <img src={previewPhoto} alt={profileUser.name} onError={() => setBrokenPhoto(previewPhoto)} referrerPolicy="no-referrer" className="h-24 w-24 rounded-xl object-cover" /> : <span aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-xl bg-primary text-[30px] tracking-[-0.02em] text-primary-foreground">{initials(profileUser.name)}</span>}
          <div className="min-w-0 max-w-full"><p className="flex items-center gap-2 text-[13px] leading-5"><span aria-hidden="true" className={cn("h-2 w-2 rounded-full ring-1 ring-foreground/20", placed ? "bg-foreground" : "bg-brand")} />{placed ? "Placed" : "Open to roles"}</p><h1 className="mt-1.5 break-words text-[40px] font-normal leading-none tracking-[-0.035em] sm:text-[52px]">{profileUser.name}</h1></div>
        </div>
        {!editMode && <button type="button" disabled={loading || Boolean(loadError)} onClick={() => { setEditMode(true); setFeedback(null); }} className={primaryButton}><Pencil weight="fill" className="h-4 w-4" />Edit profile</button>}
      </header>
      {feedback && !editMode && <p role={feedback.error ? "alert" : "status"} className={cn("mb-1.5 rounded-xl p-5 text-[14px]", feedback.error ? "bg-destructive/10 text-destructive" : "bg-card")}>{feedback.text}</p>}
      {loadError && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 p-5 text-[14px] text-destructive">{loadError} <button type="button" className="ml-2 underline" onClick={() => { setLoading(true); setLoadVersion(value => value + 1); }}>Try again</button></p>}

      {loading ? <div role="status" className="grid gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]"><span className="sr-only">Loading your profile…</span><Skeleton className="h-80 rounded-xl" /><Skeleton className="h-80 rounded-xl" /></div> : <form id="student-profile-form" onSubmit={handleUpdate} aria-label="Student profile details">
        <div className="grid items-start gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]">
          <div className="grid min-w-0 gap-1.5">
            {!editMode && <div className="grid gap-1.5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <section aria-label="CGPA" className={cn(panel, "flex min-h-[270px] flex-col")}><div className="flex items-start justify-between gap-4"><h2 className={heading}>CGPA</h2><BigNumber value={Number(profileUser.cgpa) || 0} decimals={String(profileUser.cgpa ?? "").split(".")[1]?.length || 0} /></div>
                {semesters.length ? <div className="mt-auto pt-8"><TickColumns showValues max={10} height={110} label="CGPA in each semester" items={semesters.map((item, index) => ({ id: `${item.sem}-${index}`, value: Number(item.cgpa), label: `Sem ${item.sem}`, tone: index === semesters.length - 1 ? "brand" : "ink", tip: `Semester ${item.sem}: ${item.cgpa} CGPA` }))} /></div> : <p className="my-auto max-w-[36ch] text-[14px] leading-6 text-muted-foreground">Add your semester results to see how your marks have moved.</p>}</section>
              <section aria-label="Profile readiness" className={cn(panel, "flex flex-col overflow-hidden")}><h2 className={heading}>Profile readiness</h2><p className="mt-3 text-[14px] leading-5">{missing.length ? `Missing: ${missing.map(item => item.label.toLowerCase()).join("; ")}` : "Ready to apply"}</p><div className="mx-auto mt-auto w-full max-w-[250px] pt-6"><Gauge steps={checklist} label={`${ready} of ${checklist.length} profile sections complete`}><BigNumber value={Math.round(ready / checklist.length * 100)} suffix="%" /></Gauge></div></section>
            </div>}
            <StudentProfileDetails form={form} onChange={change} disabled={locked} editing={editMode} />
            <ProfileProjects form={form} onChange={change} disabled={locked} editing={editMode} />
          </div>

          <aside aria-label="Resume, contact and links" className={cn("grid min-w-0 gap-1.5", editMode && "order-first lg:order-none")}>
            <section className={panel} aria-labelledby="profile-resume-heading">
              <h2 id="profile-resume-heading" className={heading}>Resume</h2>
              {hasResume ? <button type="button" aria-label="View resume" onClick={handleViewResume} className={cn("group mt-4 flex w-full items-center gap-4 rounded-lg text-left", focusRing)}><span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground"><FileText weight="fill" className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block truncate text-[16px] leading-6">{resumeFileName(profileUser.resume)}</span><span className="block text-[13px] leading-5 text-muted-foreground">Open file</span></span><ArrowUpRight weight="bold" aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></button>
                : <p className="mt-3 text-[14px] leading-6 text-muted-foreground">No resume yet. {editMode ? "Choose a file below." : "Choose “Edit profile” to upload one."}</p>}
              {editMode && <FileUpload id="profile-resume" inputKey={profileUser.resume?.versionId || profileUser.resume?.url || "resume"} label={hasResume ? "Replace resume" : "Choose resume"} hint="PDF, DOC or DOCX, up to 5 MB" accept=".pdf,.doc,.docx" file={selectedResume} disabled={busy} uploading={uploadingResume} onChange={handleResumeChange} onUpload={handleResumeUpload} />}
              <ResumeHistory currentVersionId={profileUser.resume?.versionId} />
            </section>
            <section className={panel} aria-labelledby="profile-contact-heading"><h2 id="profile-contact-heading" className={heading}>{editMode ? "You" : "Contact"}</h2>
              {editMode ? <div className="mt-5"><ProfileIdentityFields form={form} onChange={change} disabled={busy} /><p className="mt-4 break-words text-[13px] leading-5 text-muted-foreground">Signed in as {profileUser.email}</p>
                <div className="mt-5 border-t border-border pt-5"><h3 className={heading}>Photo</h3><FileUpload id="profile-photo" inputKey={profileUser.profilePicture?.url || "photo"} label="Choose photo" hint="JPG, PNG or WEBP, up to 2 MB" accept="image/jpeg,image/png,image/webp" file={selectedPhoto} disabled={busy} uploading={uploadingPhoto} onChange={handlePhotoChange} onUpload={handlePhotoUpload} /></div></div>
                : <div className="mt-4 space-y-4"><ProfileField label="Email" value={profileUser.email} displayOnly /><ProfileField label="Phone" value={form.contactNo} displayOnly /><ProfileField label="WhatsApp" value={form.whatsappNo} displayOnly /></div>}
            </section>
            <ProfilePortfolio form={form} onChange={change} disabled={locked} editing={editMode} />
          </aside>
        </div>
        {editMode && <SaveBar error={feedback?.error} message={feedback?.text || "Changes are saved when you choose Save profile."}><button type="button" disabled={busy} onClick={cancelEditing} className={secondaryButton}>Cancel</button><button type="submit" disabled={busy} className={primaryButton}>{saving ? "Saving…" : "Save profile"}</button></SaveBar>}
      </form>}
    </main>
  </div>;
}

function FileUpload({ id, inputKey, label, hint, accept, file, disabled, uploading, onChange, onUpload }) {
  return <div className="mt-4"><div className="flex flex-wrap gap-1.5">
    <label htmlFor={id} className={cn(secondaryButton, "relative cursor-pointer hover:bg-border has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring", disabled && "pointer-events-none opacity-40")}>{label}<input id={id} key={inputKey} type="file" accept={accept} onChange={onChange} disabled={disabled} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></label>
    {(file || uploading) && <button type="button" disabled={disabled || !file} onClick={onUpload} className={primaryButton}><Upload weight="bold" className="h-4 w-4" />{uploading ? "Uploading…" : "Upload"}</button>}
  </div><p className="mt-2.5 break-words text-[13px] leading-5 text-muted-foreground">{file ? file.name : hint}</p></div>;
}
