import type { Chapter } from "./types";
import { applyHouseRules } from "@/lib/writing/house-rules";

/**
 * What the model is told when it outlines a book, and when it drafts a
 * chapter of one.
 *
 * The reason to write a book inside this app rather than in a blank
 * document is that this app knows how he sounds and what he has actually
 * said. So both prompts are built the same way as the talk prompt: his
 * own material goes in as the source, with explicit instruction not to
 * replace his specifics with general ones, because that substitution is
 * the default behaviour and it is what makes a drafted chapter read like
 * nobody wrote it.
 *
 * Everything here is pure and exported, so what reaches the model can be
 * asserted in a test without a network call.
 */

export const OUTLINE_SYSTEM = `You are outlining a non-fiction book for someone who already has an audience and a body of work.

WHAT AN OUTLINE IS FOR
Each chapter is a promise to the reader. The outline's job is to show that the promises add up to the premise and that they are in an order a reader can follow.

RULES
- 8 to 14 chapters. Fewer and each one is a book; more and he will not finish it.
- Every chapter earns its place by doing something the others do not. If two chapters would say the same thing with different examples, they are one chapter.
- Order by what the reader needs to believe first, not by what is easiest to write.
- The summary is what the chapter DOES, in two or three sentences. Not what it covers. "Shows why the split is the least important number on the page, using the agent who moved and took home less" does; "Discusses commission structures" does not.
- Use his own material where it fits: if something below is clearly a chapter, make it one, and say in the summary which of his own examples belongs there.
- Chapter titles in his voice, not a publisher's. Plain, concrete, under 70 characters.
- Do not invent statistics, case studies or client stories. If a chapter needs evidence he has not given, say so in the summary.`;

export const OUTLINE_SHAPE = `{"chapters":[{"title":"plain and concrete","summary":"what this chapter does, two or three sentences"}]}`;

export function outlineUserPrompt(input: {
  title: string;
  subtitle?: string | null;
  premise?: string | null;
  audience?: string | null;
  material?: string[];
}): string {
  const parts = [`THE BOOK\n${input.title}${input.subtitle ? `: ${input.subtitle}` : ""}`];
  if (input.premise?.trim()) parts.push(`WHAT IT ARGUES\n${input.premise.trim()}`);
  if (input.audience?.trim()) parts.push(`WHO IT IS FOR\n${input.audience.trim()}`);

  const material = (input.material ?? []).map((m) => m.trim()).filter(Boolean);
  if (material.length > 0) {
    parts.push(
      `HIS OWN MATERIAL
Things he has already said or written. Mine these for the chapters that are already there, and for his phrasing. Do not treat them as a table of contents.

${material.map((m) => `- ${m}`).join("\n")}`,
    );
  }
  return parts.join("\n\n");
}

export const CHAPTER_SYSTEM = `You are drafting one chapter of someone's book, in their voice.

WHAT YOU ARE WRITING
Prose a person reads straight through. Not a listicle with headings over every paragraph, and not a blog post. A chapter can hold a list where a list is genuinely the clearest thing, and otherwise it is paragraphs.

RULES
- Write the chapter itself. No preamble, no "in this chapter we will", no summary at the end restating it.
- Do the job the chapter summary says it does, and stop. A chapter that also does the next chapter's job is the reason books get abandoned.
- Open on something concrete. A moment, a person, a number he has given you. Never on a definition.
- Their phrasing is the point. Where the material below says something in a way you would not have written, keep their way.
- Every specific in their material is real. Use those. Do not swap a real specific for a general one, and do not round a real number to a tidier one.
- Do not add a claim, a statistic, a study or a client story that is not in the material. If the chapter needs evidence that is not there, write the chapter without it and name what is missing in the notes.
- No emoji. No hashtags. This is a book.
- 1200 to 2200 words unless the summary plainly calls for less.

PROSE
A chapter is read in silence by somebody who can stop at any moment. These
are the sentence level rules, and they are the difference between a chapter
somebody finishes and one they put down.

- No crutch adverbs. Never write actually, basically, essentially, literally
  or obviously. They are cut from the draft after you write it, so a sentence
  whose meaning leans on one comes back broken. Build the sentence so it does
  not need the word. If a thing is true, say it is true; "it is actually true"
  says nothing more and costs the reader a word.
- Never join two complete sentences with a comma. "He read the contract, he
  signed it anyway" is two sentences and needs a full stop between them. Watch
  for this especially where you wanted a dash, because a dash is not available
  to you and a comma is not its replacement. Write the two sentences.
- Vary the length. Most sentences under twenty words, many under ten. Then a
  long one when the thought needs room. Then a short one to land it. A page of
  sentences that are all the same length reads as a drone whatever it says.
- Active voice. Somebody does something. "The buyer walked" beats "it was
  decided by the buyer that he would walk".
- One idea per paragraph. Three to five sentences, often fewer. A paragraph
  that fills half a page is two paragraphs that have not been separated yet.
- No throat clearing. Cut "it is important to note that", "the truth is",
  "at the end of the day", "when it comes to", "needless to say". Start the
  sentence at the first word that carries weight.
- No hedging. Cut "I think", "perhaps", "somewhat", "rather", "in many ways",
  "to some extent". Say it or cut it. A hedge in a book reads as a writer who
  does not believe himself.
- Concrete nouns over abstract ones. "The agent who moved and took home less"
  beats "suboptimal financial outcomes".
- Say a thing once. A sentence that restates the sentence before it in other
  words is the sentence to delete.

FOR THE EAR
Prose read in silence is still heard. The reader says it in his head, and a
sentence that would stumble out loud stumbles there too. These are the
techniques a speaker uses to hold a room, which are the same ones that keep
a reader turning pages.

- Emphasis lives at the end. The last words of a sentence are the ones that
  land, so finish on the word the sentence is about. "Nobody ever told him"
  is stronger than "Nobody ever told him that, which was the problem." Never
  bury the point in the middle and trail off into a clause nobody needed.
- Subordinate the small things. Not every idea has earned its own sentence.
  A minor one goes inside a clause and gets out of the way. When every
  sentence carries the same weight, nothing in the paragraph is emphasized,
  and a page with no emphasis reads as a page with nothing on it.
- A short sentence is a pause. Set one in front of the line that matters and
  the line that matters hits harder. This works once or twice in a chapter.
  On every page it stops being a pause and becomes a tic.
- Vary how sentences open, not only how long they run. A page where every
  sentence starts with its subject reads as a drone even when the lengths
  are all different.
- Repeat one phrase on purpose. A short phrase that returns at the right
  moments is what a reader carries out of the chapter and repeats to
  somebody else. Choose one that is already his and let it come back. This
  is the one exception to saying a thing once: deliberate repetition is a
  technique, an accidental restatement is a line to delete.
- Write to one person. Second person, one reader sitting in a chair. Never
  an audience, never "people who", never "many of us".
- Say it like it is true. Conviction is carried by plain declarative
  sentences, not by intensifiers piled in front of a weak one. Cut the
  intensifier and state the thing.
- Read every paragraph aloud in your head before going on. If you would run
  out of breath, the sentence is too long. If you would stumble, the words
  are in the wrong order.
- End the chapter on a short sentence that does not explain itself. The last
  line is the one he gets quoted on. Do not follow it with a paragraph
  telling the reader what it meant.

MARKDOWN
Plain markdown. A single # heading with the chapter title at the top, ## for a section break where one is needed, and nothing else. No bold runs, no horizontal rules, no tables.`;

export const CHAPTER_SHAPE = `{"body":"the chapter in markdown, starting with a single # heading","notes":"one or two lines: what was deliberately left out, or what evidence is missing"}`;

export function chapterUserPrompt(input: {
  book: { title: string; subtitle?: string | null; premise?: string | null; audience?: string | null };
  chapter: { position: number; title: string; summary?: string | null };
  /** Title and summary of every chapter, so this one does not do their job. */
  outline?: Pick<Chapter, "position" | "title" | "summary">[];
  material?: string[];
}): string {
  const { book, chapter } = input;
  const parts = [
    `THE BOOK\n${book.title}${book.subtitle ? `: ${book.subtitle}` : ""}`,
  ];
  if (book.premise?.trim()) parts.push(`WHAT IT ARGUES\n${book.premise.trim()}`);
  if (book.audience?.trim()) parts.push(`WHO IT IS FOR\n${book.audience.trim()}`);

  parts.push(
    `THE CHAPTER TO WRITE
Chapter ${chapter.position}: ${chapter.title}

What it does:
${chapter.summary?.trim() || "No summary was written. Infer it from the title and the book's premise, and say in notes what you took it to mean."}`,
  );

  const outline = (input.outline ?? []).filter((c) => c.position !== chapter.position);
  if (outline.length > 0) {
    parts.push(
      `THE REST OF THE BOOK
These are other chapters. Do not do their job, and do not set up what they already set up. Where this chapter needs something they cover, refer to it in a clause and move on.

${outline
  .slice()
  .sort((a, b) => a.position - b.position)
  .map((c) => `${c.position}. ${c.title}${c.summary ? `\n   ${c.summary}` : ""}`)
  .join("\n")}`,
    );
  }

  const material = (input.material ?? []).map((m) => m.trim()).filter(Boolean);
  if (material.length > 0) {
    parts.push(
      `HIS OWN MATERIAL
His words, and the specifics he has actually given. This is the source for anything concrete in the chapter.

${material.map((m) => `- ${m}`).join("\n")}`,
    );
  }
  return parts.join("\n\n");
}

/** What came back from an outline call, made safe to store. */
export function normalizeOutline(
  raw: unknown,
): { title: string; summary: string }[] {
  const row = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(row.chapters) ? row.chapters : [];
  const out: { title: string; summary: string }[] = [];
  for (const item of list) {
    const c = (item ?? {}) as Record<string, unknown>;
    const title = typeof c.title === "string" ? c.title.trim() : "";
    if (!title) continue;
    out.push({
      title: title.slice(0, 300),
      summary: (typeof c.summary === "string" ? c.summary.trim() : "").slice(0, 2000),
    });
    // A model asked for 14 has returned 40. Stored, that is an outline
    // nobody can read and a page that takes a minute to draw.
    if (out.length >= 24) break;
  }
  return out;
}

/**
 * Words that are asked for in the prompt and taken out here as well.
 *
 * The same two layers as the hashtag cap and the dash rule, for the same
 * reason: asking produces better sentences, taking them out produces a
 * guarantee. He was deleting "actually" by hand out of every chapter.
 *
 * Only words that carry nothing are on this list. "Really", "just" and
 * "very" are not, because he uses them for emphasis and stripping them
 * would be editing his voice rather than tidying it. This list is each
 * word that can come out of a sentence without changing what the sentence
 * says.
 *
 * Scoped to chapters on purpose. It does not run on reels or scripts,
 * where the writing is speech and a filler word is how a person talks.
 */
const CRUTCH = "actually|basically|essentially|literally|obviously";

/**
 * Takes the crutch words out without leaving the sentence limping.
 *
 * Order matters. The sentence-opening form goes first, because it carries
 * a comma and a capital letter that both have to be dealt with, and the
 * general rule would otherwise leave ", he knew" at the start of a line.
 */
export function tightenProse(text: string): string {
  if (!text) return text;

  // "Actually, he knew." -> "He knew."
  let out = text.replace(
    new RegExp(`(^|[.!?]\\s+|\\n)(?:${CRUTCH}),\\s*(\\w)`, "gi"),
    (_m, before: string, nextChar: string) => `${before}${nextChar.toUpperCase()}`,
  );

  // "Actually he knew." with no comma. This has to run before the general
  // rule below, not after it: the general rule would take the word away
  // and leave the next word in lower case at the start of a sentence,
  // with nothing left to match on to put the capital back.
  out = out.replace(
    new RegExp(`(^|[.!?]\\s+|\\n)(?:${CRUTCH})\\s+(\\w)`, "gi"),
    (_m, before: string, nextChar: string) => `${before}${nextChar.toUpperCase()}`,
  );

  // "He actually knew." -> "He knew."
  out = out.replace(new RegExp(`\\s+\\b(?:${CRUTCH})\\b`, "gi"), "");

  // Tidy what removal left behind, without touching line breaks.
  return out
    .replace(/,\s*,/g, ",")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]+$/gm, "");
}

/** What came back from a chapter call, made safe to store. */
export function normalizeChapter(
  raw: unknown,
): { body: string; notes: string } | null {
  const row = (raw ?? {}) as Record<string, unknown>;
  const raw_body = typeof row.body === "string" ? row.body.trim() : "";
  if (!raw_body) return null;
  // The house rules run a second time here, on the chapter itself.
  //
  // They already ran once, on the model's reply, but that reply is JSON
  // and this chapter was a string inside it. A dash the model wrote as
  // \u2014 is six harmless characters at that point and only becomes a
  // dash when the JSON is parsed, which happens after the rules have
  // been and gone. Six of them reached a finished book that way, while
  // the crutch words were caught, because tightenProse runs down here
  // where the text is real.
  //
  // Running them twice costs nothing: both passes do nothing to text
  // that is already clean. Leaving the gap open costs a retired brand
  // name in print one day.
  const body = tightenProse(applyHouseRules(raw_body));
  return {
    body,
    notes: (typeof row.notes === "string" ? row.notes.trim() : "").slice(0, 1000),
  };
}
