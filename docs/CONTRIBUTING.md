# Contributing

You can add a proposal, add an estimate, or correct an error with a pull request. Content lives in `content/`:

- `content/proposals/<id>.yaml`: one proposal per file (the id equals the filename without `.yaml`)
- `content/actors/<id>.yaml`: parties, governments, institutions
- `content/schema/*.schema.json`: the schemas both are checked against

The rules in `docs/METHODOLOGY.md` apply to every contribution, whichever party the proposal comes from. Read them first, in particular sections 1 (selection), 2 (definitions) and 4 (verification).

## Add a proposal

1. Copy an existing file of similar type from `content/proposals/` and change it. Use `<proposer>-<year>-<short-slug>` as id and filename, lowercase with hyphens.
2. Fill in the fields as described in `docs/ARCHITECTURE.md` ("Proposal content model" and "Verification rules").
   - `title`: the name the proposer uses (a quotation, shown as attributed to them), in NL, FR, DE and EN.
   - `summary`: neutral and factual, at most 400 characters, in NL, FR, DE and EN. Describe what is proposed, not whether it is good or what it will do.
   - All user-facing texts (title, summary, estimate notes, review notes) must be written in four languages: `nl`, `fr`, `de` and `en`. German text is reviewed by a native speaker before publishing.
   - `proposers`: actor ids; if an actor does not exist yet, add `content/actors/<id>.yaml`.
   - `estimates`: only figures you read in a source you opened. If there is none, leave `estimates: []`.
   - `sources`: at least two from distinct publishers (programme or official document plus a newspaper, for example), each with a URL that works and an `accessed` date.
3. For each estimate copy these fields from the source, without paraphrasing:
   - `quote`: the verbatim excerpt that contains the figure;
   - `source_location`: page, table or section;
   - `amount_in_source`: the number and unit exactly as written ("1,2 mld euro");
   - `amount_mio_eur`: the same figure in EUR million, signed as budget-balance impact (savings and extra revenue positive, extra spending and tax cuts negative);
   - `one_off`: `true` for non-recurring amounts.
4. Set `independent: true` only for FPB, HRF, Rekenhof, NBB, European Commission, IMF, OECD or academics without a party link. A government's or party's own figure is `independent: false`.
5. Set `review_status: draft` and `last_reviewed` to today.
6. Validate locally (needs `pyyaml` and `jsonschema`):

   ```
   python3 content/validate.py
   ```

7. Open a pull request. Describe in the PR where each figure comes from.

## Correct a proposal

Open a pull request that changes the file and gives the source for the correction (link and quote). Update `last_reviewed`. If a figure was wrong, say in the PR what it was and why it changes. Disputes about wording are decided against the rules in `docs/METHODOLOGY.md`, section 5.

## Checklist (copy it into the pull request)

- [ ] The proposal meets the selection rules (budget relevant, attributable, same rules as for other parties)
- [ ] `id` equals the filename; `python3 content/validate.py` passes
- [ ] Title is the proposer's own name for the measure; summary is neutral, at most 400 characters, in NL, FR, DE and EN
- [ ] At least two sources from distinct publishers; all URLs open
- [ ] Each estimate has `quote`, `source_location`, `amount_in_source`, `one_off`; the quote is verbatim and contains the number
- [ ] `amount_mio_eur` matches `amount_in_source`; the sign follows the budget-balance convention and matches `direction`
- [ ] `independent` is true only for an independent body; the proposer's or government's own figure is false
- [ ] No figure was guessed: unknown amounts are left out (`estimates: []`)
- [ ] `horizon_year`, `basis` (static, dynamic, unknown) and `confidence` are set and explained in `note` where not obvious
- [ ] `review_status: draft` and `last_reviewed` set
- [ ] A second person has compared the figures with the sources (needed for `human-verified`)
