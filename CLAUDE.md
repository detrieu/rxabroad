@AGENTS.md

# Rules for agents working on Rx Abroad

Rx Abroad is read by travelers and reviewed by a pharmacist. These rules apply to every session and subagent, including the `/pipeline` team in `.claude/agents/`.

## Medicine data

- Don't change `brand`, `status`, `note`, `confidence`, `verified`, `reviewed` or `pharmacistNote` in `src/data/drugs.json` from your own knowledge. A data change needs a source and the pharmacist's ruling. Raise it as a question instead.
- "Ask for" (`brand`) holds only a name to say at the counter: a local brand, or the generic as said locally (`Sold generic as "…"`). Reasons go in `note`, the legal position in `status`.
- Never assert a legal status without a source. Use `UNCONFIRMED` ("Status unknown").

## Writing

- Don't write medical guidance: symptom descriptions, when to see a doctor, red flags. The pharmacist writes that.
- In notes, labels and other user-facing text:
  - State the fact to the traveler, not the research ("confirmed", "not a guess", "Correction:").
  - Use full stops, commas or colons, not long dashes.
  - Leave out filler ("actually", "specifically", "essentially", "at all", "in practice", "go-to").
  - Legal jargon in brackets is fine, e.g. "(apothekenpflichtig)".
- The pharmacist's name appears only on `/about`. Entries say "a pharmacist". Legal pages (privacy, terms, consumer health data) say "we", "us", "our".

## Off limits

- Never commit `.env*` files, secrets or personal email addresses.
- Don't run `npm run db:*`, `verify:write` or `feedback`, and don't call registry sites. They touch the database or outside services.
- Don't run `scripts/apply-proposals.mjs` with `--write` against `src/data/drugs.json`. It writes the pharmacist's rulings, and only the maintainer runs it.
- Never push to or merge into `main`, and never force-push.

## Checks

`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`. Tests live next to the code as `src/**/*.test.ts` (Vitest).
