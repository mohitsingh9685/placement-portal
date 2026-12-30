export default function Logo({ className = "h-8" }) {
  return <svg viewBox="0 0 60 34" className={className} role="img" aria-label="MAIT Placement Portal">
    <rect width="60" height="34" rx="17" className="fill-brand" />
    <path d="M30 5.5 43.5 13 30 20.5 16.5 13z" fill="#0a0a0a" />
    <path d="M21.5 18.2 30 23l8.5-4.8v5.6C36.4 27 33.4 28.5 30 28.5s-6.4-1.5-8.5-4.7z" fill="#0a0a0a" />
    <path d="M43.5 13v9.5" stroke="#0a0a0a" strokeWidth="1.8" strokeLinecap="round" />
  </svg>;
}
