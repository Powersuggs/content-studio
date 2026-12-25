"use client";

import { useState, useTransition } from "react";
import { Trash2, X, Loader2 } from "lucide-react";
import { deleteBookAction } from "@/app/books/actions";

/**
 * Throwing a book away.
 *
 * Two steps rather than one, and the second step says what is about to be
 * lost. A book is not a photo: the row says "10 chapters, 1 written" and
 * those written words took a real call and a real wait to produce, so the
 * count goes in front of him before the button does anything.
 *
 * The chapters go with it. The foreign key cascades, so there is nothing
 * to tidy up afterwards and no orphaned chapter sitting in the database
 * belonging to a book that is gone.
 */
export default function DeleteBook({
  id,
  title,
  chapters,
  drafted,
}: {
  id: number;
  title: string;
  chapters: number;
  drafted: number;
}) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!confirm) {
    return (
      <button
        type="button"
        onClick={() => setConfirm(true)}
        title={`Delete ${title}`}
        aria-label={`Delete ${title}`}
        className="shrink-0 rounded-lg border border-border p-2 text-faint transition-colors hover:border-warn hover:text-warn"
      >
        <Trash2 size={14} />
      </button>
    );
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1 py-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() =>
            startTransition(async () => {
              setError(null);
              try {
                await deleteBookAction(id);
              } catch {
                setError("Could not delete it.");
              }
            })
          }
          disabled={isPending}
          className="inline-flex items-center gap-1 rounded-lg border border-warn/40 bg-warn/10 px-2 py-1 text-[11px] text-warn disabled:opacity-50"
        >
          {isPending && <Loader2 size={11} className="animate-spin" />}
          {isPending ? "Deleting" : "Delete"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirm(false);
            setError(null);
          }}
          aria-label="Cancel"
          className="rounded-lg border border-border p-1 text-faint hover:text-text"
        >
          <X size={11} />
        </button>
      </div>

      <span className="text-right text-[10px] leading-tight text-faint">
        {drafted > 0
          ? `${chapters} chapters, ${drafted} written. This cannot be undone.`
          : `${chapters} chapters. This cannot be undone.`}
      </span>

      {error && <span className="text-[10px] text-warn">{error}</span>}
    </div>
  );
}
