export default function RequestEligibilityWarning({ warnings }) {
  if (!warnings?.length) return null;
  return <div className="mt-5 rounded-xl bg-warning/10 p-4 text-[14px] leading-5">
    <p className="text-warning">Corrected details need eligibility review</p>
    <p className="mt-1">When this request was sent, the corrected details did not meet these role requirements:</p>
    <ul className="mt-2 list-inside list-disc space-y-1">{warnings.map(message => <li key={message}>{message}</li>)}</ul>
    <p className="mt-2">Approving the correction updates the recorded details. Selection or rejection remains a separate placement-team decision.</p>
  </div>;
}
