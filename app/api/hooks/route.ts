import { NextResponse } from "next/server";
import { generateJson } from "@/lib/ai/generate-json";
import { SIGNAL_READING_GUIDE, JSON_ONLY_INSTRUCTION } from "@/lib/ai/signals";
import { getWritingGuardrail } from "@/lib/queries";
import { explainDbError } from "@/lib/db-errors";
import { listPatterns, renderPatterns } from "@/lib/hooks/patterns";

/**
 * How long this is allowed to take.
 *
 * A ceiling, not a reservation: a call that finishes in eight seconds is
 * billed for eight. The old sixty was below what a full generation
 * actually takes once there is credit on the key to run it, so the
 * function was being killed mid-answer and the browser saw a bare 504
 * with no reason in it.
 */
export const maxDuration = 120;

const ARCHETYPES = [
  "identity anchor",
  "qualifying question",
  "command with urgency",
  "shared memory",
  "stakes claim",
  "direct dare",
  "contrarian take",
  "curiosity gap",
] as const;

type Archetype = (typeof ARCHETYPES)[number];

interface HookItem {
  archetype: string;
  hook: string;
  rationale: string;
}

interface HooksResponse {
  hooks: HookItem[];
}

const BASE_SYSTEM_PROMPT = `
You write opening hooks (the first spoken line) for short-form video, calibrated by what actually drives retention.

${SIGNAL_READING_GUIDE}
A hook's job is to prevent the early drop-off that shows up as low average watch time.

Write exactly ONE hook per archetype, in this exact order, using these definitions:
1. identity anchor: names who this is for ("if you're a ___...")
2. qualifying question: a yes/no question the right viewer answers "yes" to in their head
3. command with urgency: an imperative that implies a closing window ("stop doing X before...")
4. shared memory: invokes a common experience the audience will recognize ("remember when...")
5. stakes claim: states what's at risk if the viewer doesn't know this
6. direct dare: challenges the viewer to prove something to themselves or others
7. contrarian take: states a belief that contradicts common wisdom
8. curiosity gap: withholds a specific piece of information to create an open loop

Each hook should be a single spoken line (under ~20 words), specific to the topic, not generic. Also give a one-line rationale (under ~15 words) explaining WHY that hook works for that archetype on this specific topic.

${JSON_ONLY_INSTRUCTION}

Return exactly this shape:
{
  "hooks": [
    { "archetype": "identity anchor", "hook": "...", "rationale": "..." },
    { "archetype": "qualifying question", "hook": "...", "rationale": "..." },
    { "archetype": "command with urgency", "hook": "...", "rationale": "..." },
    { "archetype": "shared memory", "hook": "...", "rationale": "..." },
    { "archetype": "stakes claim", "hook": "...", "rationale": "..." },
    { "archetype": "direct dare", "hook": "...", "rationale": "..." },
    { "archetype": "contrarian take", "hook": "...", "rationale": "..." },
    { "archetype": "curiosity gap", "hook": "...", "rationale": "..." }
  ]
}
Exactly 8 items, in exactly that order.
`.trim();

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
    if (!topic) {
      return NextResponse.json({ error: "topic is required" }, { status: 400 });
    }

    const guardrail = await getWritingGuardrail();
    // His own studied patterns go in AFTER the built-in archetypes, and
    // say so themselves, so that where the two disagree the thing he
    // learned from a creator he actually watches wins.
    const studied = renderPatterns(await listPatterns().catch(() => []));

    const result = await generateJson<HooksResponse>({
      system: [BASE_SYSTEM_PROMPT, studied, guardrail].filter(Boolean).join("\n\n"),
      user: `Topic: ${topic}`,
      // 8 short lines is a small payload, but keep generous headroom for
      // the model's internal thinking pass.
      maxTokens: 4000,
      useVoice: true,
    });

    if (!Array.isArray(result.hooks) || result.hooks.length !== 8) {
      throw new Error(`Expected exactly 8 hooks, got ${result.hooks?.length ?? 0}`);
    }

    // Normalize archetype labels/order defensively in case the model
    // reorders or slightly mis-cases them.
    const byArchetype = new Map(
      result.hooks.map((h) => [h.archetype.trim().toLowerCase(), h]),
    );
    const hooks = ARCHETYPES.map((archetype: Archetype) => ({
      archetype,
      hook: byArchetype.get(archetype)?.hook ?? "",
      rationale: byArchetype.get(archetype)?.rationale ?? "",
    }));

    return NextResponse.json({ hooks });
  } catch (err) {
    // A setup problem (a table or column the database does not have yet)
    // is not the same as a generation failure, and saying "Unknown error"
    // for one sends the person looking in the wrong place. explainDbError
    // returns a sentence naming the migration to run; anything it does not
    // recognise is a real fault and reported as before.
    console.error("[hooks]", err);
    const setup = explainDbError(err);
    if (setup) return NextResponse.json({ error: setup }, { status: 503 });
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
