import { NextResponse } from "next/server";
import { savePhoto } from "@/lib/photos/queries";
import { requireAccountId } from "@/lib/auth/current-account";
import { explainDbError } from "@/lib/db-errors";
import { downloadStock, getStockById, labelFrom, StockKeyMissing } from "@/lib/photos/stock";

export const runtime = "nodejs";

/**
 * Copy one Pixabay photo into the photo bank.
 *
 * The browser sends an id and nothing else. The address the image is
 * actually fetched from is read back out of Pixabay's own answer here, so
 * no address supplied by a browser is ever fetched by the server.
 */
export async function POST(request: Request) {
  try {
    await requireAccountId();

    const body = (await request.json().catch(() => ({}))) as { id?: unknown };
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "No photo was named." }, { status: 400 });
    }

    const photo = await getStockById(id);
    if (!photo) {
      return NextResponse.json(
        { error: "Pixabay no longer has that photo." },
        { status: 404 },
      );
    }

    const { mime, bytes } = await downloadStock(photo.candidates);

    const savedId = await savePhoto({
      label: labelFrom(photo.tags),
      tags: photo.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6)
        .join(", "),
      mime,
      bytes,
      width: photo.width,
      height: photo.height,
      // Worth keeping: it is the only way to tell later which pictures came
      // from the library and which are his own.
      source: `pixabay:${photo.id}`,
    });

    return NextResponse.json({ id: savedId });
  } catch (err) {
    if (err instanceof StockKeyMissing) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("[photos/import]", err);
    const setup = explainDbError(err);
    if (setup) return NextResponse.json({ error: setup }, { status: 503 });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save that photo." },
      { status: 500 },
    );
  }
}
