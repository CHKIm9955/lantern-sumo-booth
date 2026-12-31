# The commentary server

A small Cloudflare Worker between the game and the Grok API. The game is a public page, so an API key inside it could be read by anyone. The key lives here instead.

## What it does

- Accepts only match facts it knows (colours, rounds, twists, counts). There is no free text, so it cannot be used to ask Grok something else.
- Answers only the page named in `ALLOWED_ORIGIN`. Programs can fake that, so the next two limits are what protects your bill.
- At most 10 questions a minute per visitor, and `DAILY_LIMIT` (300) a day for everybody together. After that, or if anything breaks, there is simply no line.
- Asks Grok not to store the request, and checks that the answer is one short plain line.

## Set it up

1. Make a key at https://console.x.ai. Usage is billed by xAI, separately from this server. Add only the credit you are ready to spend.
2. In this folder: `npx wrangler deploy`, then `npx wrangler secret put XAI_API_KEY` and paste the key there. Never put it in a file.
3. Put the address of the Worker in `CASTER_URL` in `src/caster.js`.

`GROK_MODEL`, `GROK_EFFORT` and `ALLOWED_ORIGIN` are in `wrangler.jsonc`.
