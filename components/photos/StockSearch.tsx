"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import MicButton from "@/components/voice/MicButton";
import { Search, Loader2, Check, Plus, ImageOff } from "lucide-react";

interface StockResult {
  id: number;
  previewUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  tags: string;
  by: string;
  pageUrl: string;
}

type Orientation = "all" | "horizontal" | "vertical";

const SHAPES: { value: Orientation; label: string; hint: string }[] = [
  { value: "all", label: "Any shape", hint: "Everything" },
  { value: "vertical", label: "Tall", hint: "For a slide or a story" },
  { value: "horizontal", label: "Wide", hint: "For the wide strip at the top of a slide" },
];

/**
 * Searching the free photo library without leaving the app.
 *
 * Anything chosen here is copied into the photo bank, not linked to, so it
 * behaves afterwards exactly like a photo uploaded from the phone: it can
 * be renamed, retagged, marked Person or Place, and deleted.
 */
export default function StockSearch() {
  const [q, setQ] = useState("");
  const [shape, setShape] = useState<Orientation>("all");
  const [results, setResults] = useState<StockResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const [added, setAdded] = useState<Set<number>>(new Set());
  const router = useRouter();

  async function run(term = q, orientation = shape) {
    if (!term.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/photos/search?q=${encodeURIComponent(term)}&orientation=${orientation}`,
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "That search did not work.");
        setResults(null);
      } else {
        setResults(data.photos ?? []);
      }
    } catch {
      setError("Could not reach the photo library.");
      setResults(null);
    } finally {
      setSearching(false);
    }
  }

  async function add(photo: StockResult) {
    setAdding(photo.id);
    setError(null);
    try {
      const res = await fetch("/api/photos/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: photo.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Could not add that one.");
      } else {
        setAdded((prev) => new Set(prev).add(photo.id));
        router.refresh();
      }
    } catch {
      setError("Could not add that one.");
    } finally {
      setAdding(null);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-panel p-4">
      <div className="flex items-center gap-2">
        <Search size={18} strokeWidth={1.75} className="text-accent" />
        <h2 className="text-sm font-semibold text-text">Find free photos</h2>
      </div>

      <div className="flex items-center gap-1.5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void run();
            }
          }}
          placeholder="desert highway, keys on a counter, family moving in"
          className="min-w-0 flex-1 rounded-lg border border-border bg-panel-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
        />
        <MicButton value={q} onChange={setQ} label="" size="sm" />
        <button
          type="button"
          onClick={() => void run()}
          disabled={searching || !q.trim()}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-bg disabled:opacity-50"
        >
          {searching ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
          {searching ? "Looking…" : "Search"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {SHAPES.map((s) => (
          <button
            key={s.value}
            type="button"
            title={s.hint}
            onClick={() => {
              setShape(s.value);
              if (results !== null) void run(q, s.value);
            }}
            className={`rounded-lg border px-2.5 py-1 text-[11px] ${
              shape === s.value
                ? "border-accent bg-accent/10 text-accent"
                : "border-border text-muted hover:border-accent hover:text-accent"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && <p className="text-xs text-warn">{error}</p>}

      {results !== null && results.length === 0 && !searching && (
        <p className="flex items-center gap-1.5 text-xs text-faint">
          <ImageOff size={13} /> Nothing came back for that. Try plainer words: a thing and a
          place, like &ldquo;kitchen counter keys&rdquo; rather than a whole sentence.
        </p>
      )}

      {results !== null && results.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {results.map((p) => {
            const isAdded = added.has(p.id);
            const isAdding = adding === p.id;
            return (
              <div
                key={p.id}
                className="group relative overflow-hidden rounded-lg border border-border bg-panel-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.previewUrl}
                  alt={p.tags}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => void add(p)}
                  disabled={isAdded || isAdding}
                  title={isAdded ? "Already in your photos" : `Add: ${p.tags}`}
                  className={`absolute inset-0 flex items-center justify-center text-xs font-medium transition-opacity ${
                    isAdded
                      ? "bg-bg/70 text-accent opacity-100"
                      : "bg-bg/70 text-text opacity-0 hover:opacity-100 focus:opacity-100"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {isAdding ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : isAdded ? (
                      <Check size={14} />
                    ) : (
                      <Plus size={14} />
                    )}
                    {isAdding ? "Adding…" : isAdded ? "Added" : "Add to my photos"}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-faint">
        Every photo here is free to use commercially, so these are safe on a post, an ad or a
        flyer. Whatever you add is copied into your own photos below, where you can rename it,
        mark it <span className="text-muted">Person</span> or{" "}
        <span className="text-muted">Place</span>, or delete it. Photos from Pixabay.
      </p>
    </div>
  );
}
