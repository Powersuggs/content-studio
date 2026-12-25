import { NextResponse } from "next/server";
import { requireAccountId } from "@/lib/auth/current-account";
import { searchStock, StockKeyMissing, type StockOrientation } from "@/lib/photos/stock";

export const runtime = "nodejs";

const ORIENTATIONS: StockOrientation[] = ["all", "horizontal", "vertical"];

export async function GET(request: Request) {
  try {
    await requireAccountId();

    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    if (!q) {
      return NextResponse.json({ error: "Type what you are looking for." }, { status: 400 });
    }

    const asked = (url.searchParams.get("orientation") ?? "all") as StockOrientation;
    const orientation = ORIENTATIONS.includes(asked) ? asked : "all";

    const photos = await searchStock(q, { orientation });
    return NextResponse.json({ photos });
  } catch (err) {
    if (err instanceof StockKeyMissing) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("[photos/search]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "That search did not work." },
      { status: 502 },
    );
  }
}
