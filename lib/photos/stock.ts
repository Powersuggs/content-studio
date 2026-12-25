/**
 * Free stock photographs, from Pixabay.
 *
 * The photo bank is meant to be filled with real pictures, and most of the
 * time the picture wanted is a kind of place rather than a particular one:
 * a desert road, keys on a counter, an empty conference room. Hunting for
 * those on the open web means wading through images that cannot legally be
 * used. Everything Pixabay returns is free for commercial use, so a photo
 * taken from here can go straight onto a slide without a second thought.
 *
 * Pexels was the obvious first choice and is the better known library, but
 * it stopped handing out API keys in September 2026 with no stated end
 * date. Pixabay issues them freely and allows roughly thirty times the
 * request rate, so it is what this is built on.
 */

const ENDPOINT = "https://pixabay.com/api/";

/**
 * Hosts a downloadable image may legitimately live on.
 *
 * The browser asks to import a photo by its Pixabay id, never by URL, and
 * the URL is then read back out of Pixabay's own answer. This list is the
 * second lock on that door: even if Pixabay returned something unexpected,
 * nothing outside these hosts is ever fetched.
 */
const ALLOWED_HOSTS = new Set(["pixabay.com", "cdn.pixabay.com"]);

export type StockOrientation = "all" | "horizontal" | "vertical";

export interface StockPhoto {
  /** Pixabay's own id. The only thing the browser sends back to import one. */
  id: number;
  /** Small, for showing in the results grid. */
  previewUrl: string;
  /** Roughly 1280px on the long edge: what actually gets saved. */
  fullUrl: string;
  width: number;
  height: number;
  /** Comma separated, straight from Pixabay. Becomes the label and tags. */
  tags: string;
  /** The photographer's Pixabay username. */
  by: string;
  /** The photo's page on Pixabay, for crediting by hand if ever wanted. */
  pageUrl: string;
}

export class StockKeyMissing extends Error {
  constructor() {
    super(
      "No Pixabay key is set. Add PIXABAY_API_KEY in the Vercel project settings, " +
        "then redeploy.",
    );
    this.name = "StockKeyMissing";
  }
}

function key(): string {
  const k = process.env.PIXABAY_API_KEY?.trim();
  if (!k) throw new StockKeyMissing();
  return k;
}

interface Hit {
  id: number;
  pageURL: string;
  previewURL: string;
  webformatURL: string;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  tags: string;
  user: string;
}

function toStock(h: Hit): StockPhoto {
  return {
    id: h.id,
    previewUrl: h.webformatURL || h.previewURL,
    // largeImageURL is about 1280px on the long edge, which is more than a
    // 1080 wide slide needs and small enough to sit in the database happily.
    fullUrl: h.largeImageURL || h.webformatURL,
    width: h.imageWidth,
    height: h.imageHeight,
    tags: h.tags ?? "",
    by: h.user ?? "",
    pageUrl: h.pageURL ?? "",
  };
}

async function call(params: Record<string, string>): Promise<Hit[]> {
  const url = new URL(ENDPOINT);
  url.searchParams.set("key", key());
  url.searchParams.set("image_type", "photo");
  url.searchParams.set("safesearch", "true");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url, {
    // Pixabay asks that identical searches be cached rather than repeated.
    next: { revalidate: 3600 },
  });

  if (res.status === 429) {
    throw new Error("Pixabay is rate limiting. Wait a minute and search again.");
  }
  if (!res.ok) {
    throw new Error(
      res.status === 400
        ? "Pixabay rejected that key. Check PIXABAY_API_KEY in Vercel."
        : `Pixabay answered ${res.status}.`,
    );
  }

  const data = (await res.json()) as { hits?: Hit[] };
  return data.hits ?? [];
}

export async function searchStock(
  q: string,
  opts: { orientation?: StockOrientation; perPage?: number } = {},
): Promise<StockPhoto[]> {
  const term = q.trim();
  if (!term) return [];

  const hits = await call({
    q: term.slice(0, 100),
    orientation: opts.orientation ?? "all",
    // Pixabay's floor is 3. Twenty four fills a grid without a wall of
    // thumbnails to scroll past.
    per_page: String(Math.min(Math.max(opts.perPage ?? 24, 3), 200)),
    order: "popular",
  });

  return hits.map(toStock);
}

/** One photo, looked up by the id the browser sent back. */
export async function getStockById(id: number): Promise<StockPhoto | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const hits = await call({ id: String(id) });
  return hits.length ? toStock(hits[0]) : null;
}

/**
 * The bytes of a stock photo, fetched server side.
 *
 * Pixabay's terms do not allow their images to be linked to permanently
 * from somewhere else, so a photo chosen here is copied into the photo
 * bank the same way an uploaded one is, and the link is never kept.
 */
export async function downloadStock(
  url: string,
  maxBytes = 6 * 1024 * 1024,
): Promise<{ mime: string; bytes: Buffer }> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("That image address could not be read.");
  }
  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error("That image is not hosted by Pixabay.");
  }

  const res = await fetch(parsed, { redirect: "error" });
  if (!res.ok) throw new Error(`Could not download that photo (${res.status}).`);

  const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
    throw new Error(`That file came back as ${mime || "something unreadable"}.`);
  }

  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.byteLength === 0) throw new Error("That photo came back empty.");
  if (bytes.byteLength > maxBytes) {
    throw new Error(
      `That photo is ${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB, which is too big to store.`,
    );
  }

  return { mime, bytes };
}

/**
 * Pixabay's tag string turned into something readable.
 *
 * "desert road, highway, arizona" becomes "Desert road, highway" for the
 * label, because a label is read at a glance and the full tag list is kept
 * separately anyway.
 */
export function labelFrom(tags: string): string {
  const parts = tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 2);
  if (!parts.length) return "Stock photo";
  const joined = parts.join(", ");
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}
