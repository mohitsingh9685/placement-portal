// The submitted details people compare when reviewing an application or a correction.
export function snapshotFields(snapshot = {}) {
  const diploma = snapshot.entryQualification === "DIPLOMA", schoolMarks = diploma ? snapshot.diplomaPercentage : snapshot.twelfthPercentage;
  const marks = value => value == null ? null : `${value}%`;
  return [
    ["Name", snapshot.name], ["Email", snapshot.email], ["Roll number", snapshot.enrollmentNo],
    ["Course / branch", [snapshot.course, snapshot.branch].filter(Boolean).join(" / ")], ["Graduating year", snapshot.passingYear], ["Phone", snapshot.contactNo],
    ["CGPA", snapshot.cgpa], ["Active / total backlogs", snapshot.activeBacklogs == null ? null : `${snapshot.activeBacklogs} / ${snapshot.totalBacklogs ?? "—"}`],
    ["10th marks", marks(snapshot.tenthPercentage)], [diploma ? "Diploma marks" : "12th marks", marks(schoolMarks)],
  ];
}
export function additionalSnapshotFields(snapshot = {}) {
  return [
    ["College", snapshot.collegeName], ["Semester", snapshot.semester], ["WhatsApp", snapshot.whatsappNo], ["Counselor group", snapshot.counselorGroup],
    ["Skills", snapshot.skills?.join(", ")], ["GitHub", snapshot.githubUrl], ["LinkedIn", snapshot.linkedinUrl],
    ...(snapshot.entryQualification === "DIPLOMA" ? [["Diploma branch", snapshot.diplomaBranch], ["Diploma college", snapshot.diplomaCollege], ["Diploma passing year", snapshot.diplomaPassingYear]] : [["12th stream", snapshot.twelfthStream]]),
  ];
}
// Every submitted detail that differs, as [label, before, after].
export function snapshotChanges(before = {}, after = {}) {
  const lines = snapshot => [...snapshotFields(snapshot), ...additionalSnapshotFields(snapshot),
    ["Entry route", snapshot.entryQualification === "DIPLOMA" ? "Diploma" : snapshot.entryQualification ? "12th" : null],
    ["Semester CGPA", snapshot.semesterCgpa?.map(item => `Sem ${item.sem}: ${item.cgpa}`).join(", ")],
    ...(snapshot.projects || []).map((project, index) => [`Project ${index + 1}`, [project.title, project.description, project.projectUrl].filter(Boolean).join(" · ")]),
    ["Portfolio links", snapshot.portfolioLinks?.map(link => `${link.label}: ${link.url}`).join(", ")]];
  const old = new Map(lines(before)), next = new Map(lines(after)), text = value => value == null || value === "" ? "Not provided" : String(value);
  const changes = [...new Set([...old.keys(), ...next.keys()])].map(label => [label, text(old.get(label)), text(next.get(label))]).filter(([, from, to]) => from !== to);
  // A new upload can keep the old file name, so resumes are compared by version.
  const from = before.resume, to = after.resume, name = resume => resume?.versionId ? resume.fileName || "Uploaded resume" : "Not provided";
  if (String(from?.versionId || "") !== String(to?.versionId || "")) changes.push(["Resume", name(from), name(from) === name(to) ? `${name(to)} (new file)` : name(to)]);
  return changes;
}
