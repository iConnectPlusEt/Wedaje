"use client";

export function ConfirmSubmit({ label, confirmMessage, className, confirm = true, analyticsEvent }: { label: string; confirmMessage: string; className: string; confirm?: boolean; analyticsEvent?: string }) {
  return (
    <button type="submit" className={className} data-analytics-event={analyticsEvent} onClick={(event) => {
      if (confirm && !window.confirm(confirmMessage)) event.preventDefault();
    }}>
      {label}
    </button>
  );
}
