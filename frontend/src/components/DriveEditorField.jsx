import { field as fieldStyle } from "./styles.js";
import { cn } from "@/lib/utils";

export default function DriveEditorField({ label, field, value, onChange, options, multiline, invalid, className, controlClassName, ...props }) {
  const shared = { className: cn(fieldStyle, "mt-1.5", invalid && "border-destructive", controlClassName), "data-editor-field": field, "aria-invalid": invalid || undefined, value: value ?? "", onChange: event => onChange(event.target.value), ...props };
  return <label className={cn("block min-w-0 text-[13px] leading-5", className)}>{label}{options ? <select {...shared}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select> : multiline ? <textarea rows={4} maxLength={20000} {...shared} /> : <input {...shared} />}</label>;
}
