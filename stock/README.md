# Tier 1 and Tier 2 stock plan

**[Open the interactive stock map](https://drjackxiaoyuchen.github.io/aureka-ab-builder/stock-map.html)** · [34 block records](compact-options/README.md) · [All format and setting combinations](compact-options/chains.tsv)

Across supported Fc settings, 20 baseline blocks and 14 additional blocks cover 16 formats. Tier 1 and Tier 2 each use 24, including 14 shared blocks. E22 alone accounts for C18 and X10–X14. The other 15 modeled formats use 28 in total. Keep two E06 positions separate and unassigned.

**Baseline only** The compact baseline has [20 sequence-defined donors](compact/README.md) and two empty positions for E06. These are design requirements, not a count of stock on hand. The plan covers one κ-based reference configuration for each of 16 formats, using IgG1 where applicable. The destination backbone is separate. The counts do not establish a global minimum.

[Inspect every donor](compact/README.md) · [Full sequences and windows](compact/fixed.tsv) · [DNA FASTA](compact/donors.fasta) · [AA FASTA](compact/payload.faa) · [Assembled segment AA](compact/segments.tsv) · [Format map](compact/formats.tsv) · [Order per chain](compact/chains.tsv) · [Junction counts](compact/junctions.tsv)

|Scope|Formats modeled|Sequence-defined donors|Reserved separately|
|---|---:|---:|---:|
|Tier 1|11 of 11|15|0|
|Tier 2|5 of 6|13|2|
|Shared by both tiers|—|8|0|
|Union|16 of 17|20|2|

Start with C01–C15 for Tier 1. Tier 2 adds C16–C20. The baseline totals 6,988 bp including flanks and duplicated junction windows. C01 is shared across all 16 formats. One tube per full DNA sequence is assumed, regardless of the number of times a donor is used.

**E06 remains on hold.** R1 is reserved for the positively charged CH1 and R2 for the negatively charged CL of the uncrossed arm. Residues have not been selected. Neither position has DNA, an AA sequence, an assigned overhang pair or a score. The unmodified E04 design cannot substitute for E06. Recheck identity, junctions and the total after those choices are made.

## Which inserts change with the clone?

- Thirteen modeled formats use only VH and VL as variable-domain types. E16, E21 and E24 additionally require VHH. E24 repeats VHH.b in two different junction contexts.
- E01 and E02 use a shared VL.ab. Both heavy chains must already work with that light chain.
- E19, E22 and E26 have multi-domain inserts with short linkers. E20 and E21 carry a short linker on a variable insert. E25 repeats VH.a with different flanks. Always use the placement table and donor FASTA. Raw VH and VL sequences alone lack the required junction context.
- A variable-only purchase assumes every exact fixed donor is physically available, the destination is compatible and all sequence and synthesis checks are complete. A physical donor is identified by the complete flanked sense sequence. The displayed ID is a short SHA-256 reference. Stock codes are labels for this release.
- Each row in the [chain table](compact/chains.tsv) is a separate assembly. Alternative donors can share a window pair. They are not intended for a single pooled reaction. The private entry cassette route uses a different layout and is excluded from these counts.

## Choosing a plan

|Plan|Unique donors|Total donor bp|Modeled chain fidelity|Scope|
|---|---:|---:|---:|---|
|[Compact baseline](compact/README.md)|20|6,988|99.52%|κ, reference Fc plus format-specific pairing|
|[Compact options](compact-options/fixed.tsv)|34|16,135|99.52%|Union of supported κ configurations with optional LALA-PG and LS or YTE|
|[Domain baseline](domain/README.md)|28|6,761|22.47–88.90%|Original v1.0.1 separate-chain split, same baseline proteins|
|[Domain options](domain-options/fixed.tsv)|46|13,110|22.47–88.90%|Original split with selectable κ or λ and supported Fc options|

Each row is an alternative inventory. The options rows include their baselines. All rows exclude the two E06 reserves. Fewer stock positions can mean more purchased bases. The compact split adds 227 bp overall relative to the original baseline. The separate-chain route retains the model linker lengths and sequence assumptions of the designer. It does not resolve discrepancies in pre-existing entry cassettes.

## Reading the DNA and translations

Every donor is written as the 5′ to 3′ sense strand, including the two BsmBI flanks. Both four-base windows use the assembled sense orientation. The partner column gives the physical reverse complement. The two shared windows appear in adjacent donor records but only once in the product.

The [fixed table](compact/fixed.tsv) distinguishes full donor DNA, payload including the two junction windows, and complete coding triplets within that payload. For the latter, exclude the 13 nt flank at each end, then use the per-record skip counts to omit partial codons, terminal stops and exterior windows. [Segment translations](compact/segments.tsv) show the complete biological region after assembly. The two translations can differ. C14 is the same physical sequence in 15- and 16-residue linker contexts because the additional bases are on a neighbor. C04 and C06 both use ATCA and GCTT but encode distinct CH3 variants.

The compact split preserves the assembled ORF. It shares the hinge with CH2, starts the CH3 window 18 nt before the annotated boundary, combines selected constant and linker regions, and uses a longer fixed part for the tandem Fc chain. Windows were chosen within fixed sequence, excluding palindromes and collisions in each chain, then screening off-target pairs with the BsmBI-v2 matrix. The terminal AGCC and GCTT windows were retained. Verify repeat content, short donor handling, backbone compatibility and synthesis constraints independently.

## What the fidelity numbers mean

The model follows [Pryor et al., 2020, equations 1–2](https://doi.org/10.1371/journal.pone.0238592) using their [S2 ligation counts for BsmBI-v2 and T4 DNA ligase](https://doi.org/10.1371/journal.pone.0238592.s002). For each chain, include every junction and its reverse complement. For each pair, divide the sum of its two matched cells by the sum of both rows restricted to those exposed ends. Multiply the fractions once per junction. Scores belong to reaction contexts. Donor summaries show the minimum across the indicated contexts.

All 42 baseline format-chain placements have the same model score. The common AGCC/GGCT boundary accounts for 822 matched counts out of 826 total. Other pairs had zero observed competing counts in these sets. This yields 99.5157% per chain. The source matrix guided the window choices, so the figure is an in-sample estimate. No ligation yield, expression, binding, pairing or clinical performance is established. A displayed 100% means zero observed mismatches in that subset of the matrix.

The [bundled matrix](../data/pryor-s2.json) records nonzero counts with the original row and column names, converted from S2 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Omitted cells are zero. To reproduce the conversion, run `python3 scripts/import_matrix.py /path/to/S2.xlsx` with openpyxl installed. The importer checks the original file digest. The model reproduces the published 11- and 20-junction examples at 81% and 80% after rounding. Run `npm test` for these checks and sequence invariance tests, then `npm run catalog` to regenerate the tables.
