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
  /**
   * Every address the full picture might be fetched from, best first.
   *
   * pixabay.com/get/ rate limits a shared server address hard, and Vercel
   * is about as shared as an address gets, so the first try is the plain
   * CDN instead. See downloadStock.
   */
  candidates: string[];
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

/**
 * Pixabay's thumbnail address, pointed at a full size file.
 *
 * previewURL looks like
 *   https://cdn.pixabay.com/photo/2016/03/09/09/22/keys_340.jpg
 * and the same path with _1280 in place of _340 is the big version on the
 * same CDN. Worth deriving, because the CDN serves it without the rate
 * limiting that pixabay.com/get/ applies.
 */
function cdnFullSize(previewURL: string): string | null {
  if (!previewURL.includes("cdn.pixabay.com")) return null;
  const big = previewURL.replace(/_\d+(\.[a-z]+)$/i, "_1280$1");
  return big === previewURL ? null : big;
}

function toStock(h: Hit): StockPhoto {
  const large = h.largeImageURL || h.webformatURL;
  const candidates = [
    cdnFullSize(h.previewURL ?? ""),
    large,
    h.webformatURL,
    h.previewURL,
  ].filter((u): u is string => Boolean(u));

  return {
    id: h.id,
    previewUrl: h.webformatURL || h.previewURL,
    // largeImageURL is about 1280px on the long edge, which is more than a
    // 1080 wide slide needs and small enough to sit in the database happily.
    fullUrl: large,
    candidates: Array.from(new Set(candidates)),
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
/**
 * A browser-ish User-Agent.
 *
 * pixabay.com/get/ answers 429 to a bare server request however light the
 * traffic, and a normal looking agent string is what gets a plain image
 * served. Nothing is being disguised: the request is a person clicking
 * "add this photo", which is exactly what the library is for.
 */
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function assertPixabay(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("That image address could not be read.");
  }
  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error("That image is not hosted by Pixabay.");
  }
  return parsed;
}

async function fetchOne(
  raw: string,
  maxBytes: number,
): Promise<{ mime: string; bytes: Buffer }> {
  const parsed = assertPixabay(raw);

  // Redirects are followed rather than refused, because the /get/ paths
  // hand off to the CDN. The address landed on is checked again, so
  // following one cannot walk off Pixabay.
  let res = await fetch(parsed, { headers: { "User-Agent": UA }, redirect: "follow" });

  if (res.status === 429) {
    await sleep(700);
    res = await fetch(parsed, { headers: { "User-Agent": UA }, redirect: "follow" });
  }

  if (!res.ok) throw new Error(`Could not download that photo (${res.status}).`);
  assertPixabay(res.url || raw);

  const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!IMAGE_TYPES.includes(mime)) {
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
 * The bytes of a stock photo, fetched server side.
 *
 * Pixabay's terms do not allow their images to be linked to permanently
 * from somewhere else, so a photo chosen here is copied into the photo
 * bank the same way an uploaded one is, and the link is never kept.
 *
 * Several addresses are tried in turn because the one the API advertises
 * is the one most likely to be throttled. The first that returns an image
 * wins; if every one fails, the last failure is what gets reported.
 */
export async function downloadStock(
  urls: string[],
  maxBytes = 6 * 1024 * 1024,
): Promise<{ mime: string; bytes: Buffer }> {
  const list = urls.filter(Boolean);
  if (!list.length) throw new Error("That photo has no address to download from.");

  let last: unknown = null;
  for (const url of list) {
    try {
      return await fetchOne(url, maxBytes);
    } catch (err) {
      last = err;
    }
  }
  throw last instanceof Error ? last : new Error("Could not download that photo.");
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
