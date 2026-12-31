// A Cloudflare Worker between the game and Grok. It keeps the API key out of the game and puts a ceiling on what a day can cost.
import { DurableObject } from "cloudflare:workers";
import { cleanLine } from "../src/caster.js";
import { INSTRUCTIONS, answerText, cleanFacts, describe } from "./facts.js";

const MAX_BODY = 1500;

/** Counts today's questions in one place, so visitors all over the world share one limit. */
export class DayBudget extends DurableObject {
  async take(limit) {
    const day = new Date().toISOString().slice(0, 10), was = await this.ctx.storage.get("day");
    const used = was?.day === day ? was.used : 0;
    if (used >= limit) return false;
    await this.ctx.storage.put("day", { day, used: used + 1 });
    return true;
  }
}

export default {
  async fetch(request, env) {
    const cors = { "access-control-allow-origin": env.ALLOWED_ORIGIN, vary: "origin" };
    const reply = (status, body) => Response.json(body, { status, headers: { ...cors, "cache-control": "no-store" } });
    if (request.headers.get("origin") !== env.ALLOWED_ORIGIN) return reply(403, { error: "origin" });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
    if (request.method !== "POST") return reply(405, { error: "method" });
    const size = Number(request.headers.get("content-length"));
    if (!size || size > MAX_BODY) return reply(413, { error: "size" });
    const facts = cleanFacts(await request.json().catch(() => null));
    if (!facts) return reply(400, { error: "facts" });
    if (!env.XAI_API_KEY) return reply(503, { error: "no key" });
    // anything that breaks from here on, the limits included, ends without asking Grok
    try {
      const { success } = await env.PER_VISITOR.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
      if (!success) return reply(429, { error: "slow down" });
      if (!(await env.DAY_BUDGET.getByName("all").take(Number(env.DAILY_LIMIT)))) return reply(429, { error: "enough for today" });
      const answer = await fetch(`${env.GROK_API}/responses`, {
        method: "POST", signal: AbortSignal.timeout(5000),
        headers: { "content-type": "application/json", authorization: `Bearer ${env.XAI_API_KEY}` },
        body: JSON.stringify({
          model: env.GROK_MODEL, reasoning: { effort: env.GROK_EFFORT }, max_output_tokens: 300, store: false,
          input: [{ role: "system", content: INSTRUCTIONS }, { role: "user", content: describe(facts) }],
        }),
      });
      if (!answer.ok) { console.error(JSON.stringify({ event: "grok refused", status: answer.status })); return reply(502, { error: "grok" }); }
      const line = cleanLine(answerText(await answer.json()));
      if (!line) { console.warn(JSON.stringify({ event: "line not usable" })); return reply(502, { error: "line" }); }
      return reply(200, { line });
    } catch (e) {
      console.error(JSON.stringify({ event: "grok failed", reason: e?.name ?? "unknown" })); return reply(502, { error: "grok" });
    }
  },
};
