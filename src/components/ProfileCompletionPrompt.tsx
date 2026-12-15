"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ProfileCompletionPrompt({
  href,
  title,
  description,
  action,
}: {
  href: string;
  title: string;
  description: string;
  action: string;
}) {
  const pathname = usePathname();
  if (pathname === href || pathname.startsWith(`${href}/`)) return null;

  return (
    <aside className="mb-4 flex flex-col gap-2 rounded-2xl border border-brand/20 bg-brand-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between" data-testid="profile-completion-prompt">
      <div className="min-w-0">
        <p className="font-semibold text-brand-dark">{title}</p>
        <p className="text-sm text-ink/75">{description}</p>
      </div>
      <Link href={href} className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
        {action}
      </Link>
    </aside>
  );
}
