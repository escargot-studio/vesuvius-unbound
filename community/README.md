# Help check fibre joins

The [Scroll 3D workbench](https://escargot-studio.github.io/vesuvius-unbound/apps/workbench/) shows traced papyrus strands from PHerc. 1545 over the raw scan. A simple rule proposes where one strand continues into the next. Many of those joins are wrong, and a wrong join sends an unroll onto the wrong sheet. Your eyes help sort them out.

## How to help

1. Open the workbench. Each visitor gets the joins in their own shuffled order.
2. For each join, turn the 3D view, peel layers from the outer edge, and pick an answer: same fibre, wrong fibre on the same wrap, wrap jump, not papyrus, or unsure. "Unsure" is a good answer when it is true.
3. After you answer a join you see what other counted voters said. You never see it before, so everyone's vote stays their own.
4. At the bottom, press **Send through GitHub**. A GitHub issue opens with your answers filled in. Press Submit. You can also download the file and add it in a pull request as `contributions/<your GitHub name>/<date>.json`.

## How votes are counted

Nothing changes the fibre data automatically. Once a night, `community/tally.py` adds up the votes and publishes `community/tally.json`.

- **One person, one vote.** Votes count from GitHub accounts. Your newest answer for a join replaces your older one.
- **Real accounts.** Accounts younger than 30 days, or with no other public activity, are not counted.
- **Test joins.** A few joins have a known answer (kept private). Your votes count once you have answered enough of them well. You can't tell which ones they are, so just answer carefully.
- **No racing.** Answers given less than 2 seconds after a join appeared are dropped.
- **Agreement, not headcount.** A join becomes *crowd-confirmed* when at least 15 counted voters answered it and 90% agree. Split votes, or a crowd that disagrees with the model judges, go to a person for a closer look.
- **Always reversible.** Every confirmed join keeps its vote count, and the maintainer's decisions in `community/overrides.json` can overrule or reopen any join.

Answers you send are published in this repository under CC BY-NC 4.0, credited to your GitHub name. Counted contributors are listed in [CONTRIBUTORS.md](CONTRIBUTORS.md) and will be credited in any prize write-up.

## Status

Test joins: not set yet. Until the maintainer has marked them, answers are collected but no voter is counted and no join is confirmed.
