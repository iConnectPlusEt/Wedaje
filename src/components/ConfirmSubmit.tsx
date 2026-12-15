"use client";

export function ConfirmSubmit({ label, confirmMessage, className, confirm = true }: { label: string; confirmMessage: string; className: string; confirm?: boolean }) {
  return (
    <button type="submit" className={className} onClick={(event) => {
      if (confirm && !window.confirm(confirmMessage)) event.preventDefault();
    }}>
      {label}
    </button>
  );
}
