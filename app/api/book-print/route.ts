import { getBook, getChapters } from "@/lib/books/queries";
import { requireAccountId } from "@/lib/auth/current-account";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * The book as a page built to be printed.
 *
 * A route handler rather than a page, because a page would arrive wrapped
 * in the app's sidebar and chrome, and a book interior cannot share a
 * document with a navigation rail.
 *
 * The PDF is made by the browser's own Save as PDF rather than on the
 * server. Rendering a seventy page book server-side means shipping a
 * headless browser into a serverless function: slow, heavy, and the first
 * thing to time out. The browser already has that engine, it is the same
 * engine, and it costs nothing.
 */

const NUM = ["ONE","TWO","THREE","FOUR","FIVE","SIX","SEVEN","EIGHT","NINE","TEN","ELEVEN","TWELVE",
             "THIRTEEN","FOURTEEN","FIFTEEN","SIXTEEN","SEVENTEEN","EIGHTEEN","NINETEEN","TWENTY"];

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * The chapter body, which is markdown, turned into book paragraphs.
 *
 * Deliberately small. A chapter only ever holds paragraphs, the odd `##`
 * section break, and the `###` blocks of an ending, so a markdown library
 * here would be a dependency earning nothing.
 */
function renderBody(md: string): string {
  const out: string[] = [];
  let inBox = false;
  for (const raw of md.split(/\n\s*\n/)) {
    const p = raw.trim();
    if (!p) continue;
    if (/^#\s/.test(p)) continue;                      // the chapter's own title
    if (/^###\s/.test(p)) {
      if (!inBox) { out.push('<div class="endbox">'); inBox = true; }
      out.push(`<h3>${esc(p.replace(/^###\s*/, ""))}</h3>`);
      continue;
    }
    if (/^##\s/.test(p)) {
      out.push(`<h4>${esc(p.replace(/^##\s*/, ""))}</h4>`);
      continue;
    }
    out.push(`<p>${esc(p)}</p>`);
  }
  if (inBox) out.push("</div>");
  return out.join("\n");
}

const CSS = `
@page { size: 5.5in 8.5in; margin: .75in .7in .8in .7in; }
* { box-sizing: border-box; }
html, body { margin:0; padding:0; background:#f3f3f1; }
body { font-family: Georgia,'Times New Roman',serif; font-size:10.6pt; line-height:1.52; color:#111; }
.sheet { background:#fff; width:5.5in; min-height:8.5in; margin:0 auto 14px auto;
         padding:.75in .7in .8in .7in; box-shadow:0 1px 6px rgba(0,0,0,.18); }
.bar { position:sticky; top:0; z-index:9; background:#111; color:#fff; padding:10px 14px;
       font-family:system-ui,sans-serif; font-size:13px; display:flex; gap:12px;
       align-items:center; justify-content:center; }
.bar button { font:inherit; background:#fff; color:#111; border:0; border-radius:6px;
              padding:6px 12px; cursor:pointer; }
.page { page-break-after: always; }
.blank { page-break-after: always; height:6.4in; }
.halftitle, .dedication { height:6.4in; display:flex; align-items:center; justify-content:center; text-align:center; }
.halftitle h1 { font-size:16pt; font-weight:normal; letter-spacing:1.2px; margin:0; }
.dedication p { text-indent:0; font-style:italic; font-size:11.5pt; max-width:3.1in; line-height:1.6; }
.titlepage { height:6.4in; display:flex; flex-direction:column; justify-content:center; text-align:center; }
.titlepage h1 { font-size:26pt; line-height:1.18; margin:0 0 .42in 0; font-weight:normal; }
.titlepage .rule { width:1.1in; border-top:1px solid #111; margin:0 auto .38in auto; }
.titlepage .sub { font-size:11.5pt; font-style:italic; color:#222; margin:0; line-height:1.45; }
.titlepage .by { margin-top:1.4in; font-size:11.5pt; letter-spacing:2.4px; }
.copyright { height:6.4in; display:flex; flex-direction:column; justify-content:flex-end;
             font-size:8.6pt; line-height:1.55; color:#222; }
.copyright p { text-indent:0; margin:0 0 .1in 0; }
.contents { height:6.4in; }
.contents h2 { font-size:13pt; font-weight:normal; letter-spacing:3.2px; text-align:center;
               margin:0 0 .36in 0; text-transform:uppercase; }
.contents ul { list-style:none; margin:0; padding:0; }
.contents li { display:flex; gap:.16in; font-size:10.2pt; margin-bottom:.13in; }
.contents .n { width:.3in; text-align:right; color:#555; flex:none; }
div.chapter { page-break-before: always; }
p.chnum { font-size:9.5pt; letter-spacing:3.2px; color:#555; margin:0 0 .12in 0; text-indent:0; }
h2.ctitle { font-size:17pt; font-weight:normal; line-height:1.22; margin:0 0 .32in 0; }
h4 { font-size:10.5pt; font-weight:normal; font-style:italic; margin:.28in 0 .12in 0; }
p { margin:0; text-indent:1.4em; text-align:justify; hyphens:auto; -webkit-hyphens:auto;
    orphans:2; widows:2; }
h2.ctitle + p, h4 + p { text-indent:0; }
h2.ctitle + p::first-letter { font-size:2.6em; float:left; line-height:.82; padding:.02em .08em 0 0; }
.endbox { border-top:1px solid #111; border-bottom:1px solid #111; padding:.2in 0 .22in 0;
          margin-top:.3in; page-break-inside:avoid; }
.endbox h3 { font-size:9.5pt; letter-spacing:2.6px; text-transform:uppercase;
             margin:.17in 0 .07in 0; font-weight:normal; }
.endbox h3:first-child { margin-top:0; }
.endbox p { text-indent:0; font-size:10.2pt; text-align:left; }
@media print {
  html, body { background:#fff; }
  .bar { display:none; }
  .sheet { width:auto; min-height:0; margin:0; padding:0; box-shadow:none; }
}`;

export async function GET(request: Request) {
  try {
    await requireAccountId();

    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id < 1) {
      return new Response("Which book?", { status: 400 });
    }

    const book = await getBook(id);
    if (!book) return new Response("That book is not there.", { status: 404 });
    const chapters = await getChapters(id);

    const year = new Date().getFullYear();
    const toc = chapters
      .map((c, i) => `<li><span class="n">${i + 1}</span><span>${esc(c.title)}</span></li>`)
      .join("");

    const body = chapters
      .map((c, i) => {
        const prose = (c.body ?? "").trim();
        const inner = prose
          ? renderBody(prose)
          : `<p><em>Not written yet.</em></p>`;
        return `<div class="chapter">
  <p class="chnum">CHAPTER ${NUM[i] ?? i + 1}</p>
  <h2 class="ctitle">${esc(c.title)}</h2>
  ${inner}
</div>`;
      })
      .join("\n");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>${esc(book.title)}</title><style>${CSS}</style></head><body>
<div class="bar">
  <span>Press Ctrl+P (or Cmd+P), choose <strong>Save as PDF</strong>, set paper to 5.5 x 8.5 in and margins to None.</span>
  <button onclick="window.print()">Print</button>
</div>
<div class="sheet">
  <div class="page halftitle"><h1>${esc(book.title)}</h1></div>
  <div class="blank"></div>
  <div class="page titlepage">
    <h1>${esc(book.title)}</h1><div class="rule"></div>
    ${book.subtitle ? `<p class="sub">${esc(book.subtitle)}</p>` : ""}
    <div class="by">AARON SUGGS</div>
  </div>
  <div class="page copyright">
    <p>Copyright &copy; ${year} by Aaron Suggs</p>
    <p>All rights reserved. No part of this book may be reproduced in any form without
       written permission from the author, except for brief quotations in a review.</p>
    <p>This book is for general information only. It is not financial, legal, or medical
       advice, and it does not promise any particular result.</p>
    <p>First edition</p>
  </div>
  <div class="page contents"><h2>Contents</h2><ul>${toc}</ul></div>
  <div class="blank"></div>
  ${body}
</div>
</body></html>`;

    return new Response(html, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  } catch (err) {
    console.error("[book-print]", err);
    return new Response("Could not build the print view.", { status: 500 });
  }
}
