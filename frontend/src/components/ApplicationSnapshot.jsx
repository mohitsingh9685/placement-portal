import { useState } from "react";
import API from "../api/axios.js";
import { ArrowUpRight, FileText } from "./icons.js";
import { focusRing } from "./styles.js";
import { cn } from "@/lib/utils";
import { openDocument } from "../utils/openDocument.js";
import { additionalSnapshotFields, snapshotFields } from "../utils/snapshot.js";
import { formatPortalDate } from "../utils/studentExperience.js";

const Fields = ({ items, className }) => <dl className={cn("grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-6 gap-y-5", className)}>{items.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[12px] leading-5 text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-[15px] leading-6">{value || value === 0 ? value : "Not provided"}</dd></div>)}</dl>;

export default function ApplicationSnapshot({ snapshot = {}, canViewResume = true, studentId }) {
  const [error, setError] = useState("");
  async function openResume() {
    setError("");
    try {
      await openDocument(async () => (await API.get(`/v1/upload/resume/view${studentId ? `/${studentId}` : ''}`, { params: { versionId: snapshot.resume.versionId } })).data.signedUrl);
    } catch (failure) { setError(failure.response?.data?.message || failure.message || "Unable to open this resume version. Please try again."); }
  }
  const file = snapshot.resume?.versionId && <><FileText weight="fill" aria-hidden="true" className="h-5 w-5 shrink-0" /><span className="min-w-0 flex-1"><span className="block break-words text-[14px] leading-5">{snapshot.resume.fileName || "Uploaded resume"}</span><span className="block text-[12px] leading-5 text-muted-foreground">Uploaded {formatPortalDate(snapshot.resume.uploadedAt)}</span></span></>;
  return <div className="space-y-6">
    <Fields items={snapshotFields(snapshot)} />
    {file ? canViewResume ? <button type="button" aria-label="View this resume version" className={cn("group flex w-full items-center gap-3 rounded-lg bg-muted p-4 text-left", focusRing)} onClick={openResume}>{file}<ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></button> : <div className="flex items-center gap-3 rounded-lg bg-muted p-4">{file}</div> : <p className="text-[14px] text-muted-foreground">No resume version recorded.</p>}
    {error && <p role="alert" className="text-[14px] text-destructive">{error}</p>}
    {snapshot.portfolioLinks?.length > 0 && <div><h4 className="text-[14px] leading-5 text-muted-foreground">Portfolio links</h4><Fields className="mt-3" items={snapshot.portfolioLinks.map(link => [link.label, /^https?:\/\//.test(link.url) ? <a href={link.url} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">{link.url}</a> : link.url])} /></div>}
    <details className="border-t border-border pt-4"><summary className="disclosure cursor-pointer rounded text-[14px] leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Additional submitted details</summary>
      <Fields className="mt-5" items={additionalSnapshotFields(snapshot)} />
      {snapshot.semesterCgpa?.length > 0 && <p className="mt-5 text-[14px] leading-6"><span className="block text-[12px] leading-5 text-muted-foreground">Semester CGPA</span>{snapshot.semesterCgpa.map(item => `Sem ${item.sem}: ${item.cgpa}`).join(" · ")}</p>}
      {snapshot.projects?.length > 0 && <div className="mt-5 space-y-4 text-[14px] leading-6"><h4 className="leading-5 text-muted-foreground">Projects</h4>{snapshot.projects.map((project, index) => <div key={index} className="break-words"><p>{project.title}</p><p className="whitespace-pre-wrap text-muted-foreground">{project.description}</p><p className="text-muted-foreground">{project.projectUrl}</p></div>)}</div>}
    </details>
  </div>;
}
