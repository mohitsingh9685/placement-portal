const escape = text => String(text ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char]);
const lines = text => escape(text).replace(/\n/g, "<br>");
const font = "font-family:Outfit,'Segoe UI',Helvetica,Arial,sans-serif";

// Plain tables and inline styles, because email apps ignore most modern CSS.
export function renderEmail({ subject, heading, message, sections = [], link }, { name, site }) {
  const url = path => `${site.replace(/\/$/, "")}${path}`, settings = url("/notifications?emails=1"), hello = `Hi ${name?.trim().split(/\s+/)[0] || "there"},`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(subject)}</title></head>
<body style="margin:0;background:#f4f4f4;${font};color:#0a0a0a"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e6e6e6;border-radius:14px"><tr><td style="padding:28px">
<p style="margin:0 0 24px;font-size:18px;font-weight:600"><span style="display:inline-block;width:12px;height:12px;margin-right:8px;border-radius:4px;background:#5cf08a"></span>Placemint</p>
<p style="margin:0 0 6px;font-size:15px;color:#666666">${escape(hello)}</p><h1 style="margin:0 0 14px;font-size:22px;line-height:28px;font-weight:600">${escape(heading)}</h1>
${message ? `<p style="margin:0 0 20px;font-size:15px;line-height:23px">${lines(message)}</p>` : ""}
${sections.map(section => `<h2 style="margin:22px 0 4px;font-size:13px;font-weight:600;color:#0f8a5a">${escape(section.title)}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${section.items.map(item => `<tr><td style="padding:10px 0;border-bottom:1px solid #eeeeee"><a href="${escape(url(item.path))}" style="font-size:16px;line-height:22px;font-weight:600;color:#0a0a0a;text-decoration:none">${escape(item.title)}</a>${item.detail ? `<br><span style="font-size:14px;line-height:20px;color:#666666">${lines(item.detail)}</span>` : ""}</td></tr>`).join("")}</table>${section.more ? `<p style="margin:8px 0 0;font-size:14px;color:#666666">and ${section.more} more</p>` : ""}`).join("")}
<p style="margin:24px 0 0"><a href="${escape(url(link.path))}" style="display:inline-block;padding:11px 18px;border-radius:9px;background:#0a0a0a;color:#ffffff;font-size:15px;text-decoration:none">${escape(link.label)}</a></p>
</td></tr></table><p style="margin:16px 0 0;font-size:13px;line-height:19px;color:#767676">You get these because you have a Placemint account.<br><a href="${escape(settings)}" style="color:#767676">Choose which emails you get</a></p></td></tr></table></body></html>`;
  const text = [hello, "", heading, ...(message ? ["", message] : []), ...sections.flatMap(section => ["", section.title, ...section.items.map(item => `- ${item.title}${item.detail ? ` (${item.detail.replace(/\n/g, ", ")})` : ""}\n  ${url(item.path)}`), ...(section.more ? [`and ${section.more} more`] : [])]), "", `${link.label}: ${url(link.path)}`, "", `Choose which emails you get: ${settings}`].join("\n");
  return { subject: String(subject).replace(/\s+/g, " ").slice(0, 150), html, text };
}
