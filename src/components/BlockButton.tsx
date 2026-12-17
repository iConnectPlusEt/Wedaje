// "Block this person": opens a short explanation first, so nobody blocks by accident. Works without JavaScript.
import { blockAction } from "@/app/actions/blocks";

export function BlockButton({ otherId, name, back, upcoming = false }: { otherId: string; name: string; back: string; upcoming?: boolean }) {
  return (
    <details className="text-sm" data-testid="block">
      <summary className="cursor-pointer text-muted underline">Block {name}</summary>
      <form action={blockAction} className="mt-2 space-y-2 rounded-xl bg-soft p-3">
        <input type="hidden" name="otherId" value={otherId} />
        <input type="hidden" name="back" value={back} />
        <p>
          You won&apos;t see each other on Wedaj, and {name} can&apos;t message or book you.
          {upcoming ? " Your upcoming meetings with them are cancelled." : ""} They aren&apos;t told that you blocked them.
        </p>
        <p className="text-muted">If they did something unsafe, please also report it so the safety team can act.</p>
        <button className="btn btn-secondary !min-h-0 !py-2" data-testid="block-confirm" data-analytics-event="block_person">Block {name}</button>
      </form>
    </details>
  );
}
