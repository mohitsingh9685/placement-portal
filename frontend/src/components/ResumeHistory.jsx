import { useEffect, useState } from "react";
import API from "../api/axios.js";
import { openDocument } from "../utils/openDocument.js";
export default function ResumeHistory({ currentVersionId }) {
  const [versions, setVersions] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    API.get("/v1/upload/resume/versions").then(response => { if (!cancelled) { setVersions(response.data.versions); setError(""); } })
      .catch(() => { if (!cancelled) setError("Unable to load resume history"); });
    return () => { cancelled = true; };
  }, [currentVersionId]);
  async function open(versionId) {
    setError("");
    try {
      await openDocument(async () => (await API.get("/v1/upload/resume/view", { params: { versionId } })).data.signedUrl);
    } catch (failure) { setError(failure.response?.data?.message || failure.message || "Unable to open resume"); }
  }
  if (!versions.length && !error) return null;
  return <details className="mt-5 border-t border-border pt-4 text-[14px]"><summary className="disclosure cursor-pointer">Earlier versions ({versions.length})</summary>
    {error && <p role="alert" className="mt-2 text-destructive">{error}</p>}
    <ul className="mt-3 divide-y divide-border">{versions.map(version => <li key={version._id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><span className="block truncate">{version.fileName || "Resume"}</span><span className="block text-[12px] text-muted-foreground">{new Date(version.uploadedAt || version.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}{version._id === currentVersionId ? " · Current" : ""}</span></span><button type="button" aria-label={`View ${version.fileName || "resume"}`} className="shrink-0 underline-offset-4 hover:underline" onClick={() => open(version._id)}>View</button></li>)}</ul>
  </details>;
}
