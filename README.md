# Aureka Ab Builder

A browser-based antibody designer for comparing multispecific formats, choosing linked framework changes and planning reusable Golden Gate DNA blocks.

**[Open the designer](https://drjackxiaoyuchen.github.io/aureka-ab-builder/)** · [Download the standalone HTML](https://github.com/Drjackxiaoyuchen/aureka-ab-builder/releases/latest/download/Aureka-Ab-Builder.html)

The application runs entirely in the browser. The public build includes structural templates, reference sequences and the assembly engine. It ships without any laboratory inventory, private cassettes or user sequences.

## [Interactive stock map](https://drjackxiaoyuchen.github.io/aureka-ab-builder/stock-map.html)

Explore the [34 compact blocks](stock/compact-options/README.md) across all supported Fc settings. Use **Coverage** to see which blocks are shared. Select formats and settings to count each fixed donor once. Pick a row of an Fc table to redraw its chains. Select a fixed code to review the donor sequence and check inventory. Save stock confirmations with **Project**. The map filters are temporary.

[Printable map](https://github.com/Drjackxiaoyuchen/aureka-ab-builder/releases/latest/download/Aureka-Ab-Builder-Stock-Map.pdf) · [Offline map](https://github.com/Drjackxiaoyuchen/aureka-ab-builder/releases/latest/download/Aureka-Ab-Builder-Stock-Map.html) · [34-block catalog ZIP](https://github.com/Drjackxiaoyuchen/aureka-ab-builder/releases/latest/download/Aureka-Ab-Builder-Stock-34.zip)

## Fixed DNA stock

**[Open the Tier 1 + 2 catalog](stock/README.md)** · [Browse the 20 sequences, translations and overhangs](stock/compact/README.md) · [Per-junction fidelity](stock/compact/junctions.tsv)

Plan for 20 defined donors and two reserved E06 positions. The compact κ baseline covers 16 of 17 formats. Tier 1 uses 15 donors, Tier 2 uses 13 and they share eight. E16, E21 and E24 require VHH. Several other designs carry linked variable inserts. For all supported compact Fc settings the union is 34 donors before E06.

In **Stock catalog**, open a donor to see its full DNA, translated payload, assembled segment and modeled pair and chain fidelity. Use **Block bank** for the active design. New supported designs default to Compact. Domain retains the previous split for existing projects and light-chain options. Changing the split can change the fixed and variable donors even when final coding DNA is identical.

## First design

1. Choose **By function** and tick **Shared VL** and **Knob + hole**. Select **E01**. A shared light chain must already be compatible with both heavy chains.
2. Check the framework. Selecting a pairing architecture links its partners. Effector reduction and half-life options apply to both Fc copies. LS and YTE are alternatives in this interface.
3. Enter mature VH.a, VL.ab and VH.b sequences as protein or coding DNA. A multi-record FASTA can use those exact names as headers. Changing formats keeps drafts in memory. **Reuse inputs** copies matching, empty fields only.
4. Inspect **Block bank**. Confirm only physical stock that matches the complete displayed DNA, including its junctions. A stock mark is a user assertion.
5. **Review & export** creates a ZIP when the computational checks pass. A separate variable-only FASTA shortcut appears when every fixed part is confirmed. Repeated sequences with different ends may still require different donors.

**Project** saves the active draft and confirmed stock IDs in a local JSON file. Reloading the page discards unsaved data. Project and review files can contain sensitive sequences. Keep them out of public repositories.

## Coverage and design boundaries

All thumbnails, previews and SVG exports use Weiliang Song’s MultiAb renderer. The default view follows MultiAb’s native colors and shows the hinge, disulfides and engineered CH3 interface. **Aureka colors** switches the variable-domain palette to blue/cyan, red/gold and grey, inspired by [Aureka AbDraw](https://github.com/Drjackxiaoyuchen/aureka-abdraw). It preserves the MultiAb geometry and leaves DNA and inventory unchanged.

The atlas contains 30 multispecific formats and seven additional core formats. All 37 have base AbML structures and diagrams. The public separate-chain route generates draft DNA for 29. E06–E10, E13, E18 and E28 remain topology-only because their defining changes or reference domains are incomplete. Custom AbML pasted into the sketch preview is never silently assigned a DNA template.

The public route makes one assembly per distinct encoded chain. It uses a model secretion leader, the reference constants supplied by MultiAb, glycine/serine linker models and tandem stops. IgG1 is the default Fc reference. M02 is IgG4 with explicit S228P. The optional lambda module is IGLC2. The cFAE model represents distinct parental chains. Fc* does not enforce heterodimerization. Diagram labels describe topology. Inspect the selected edits, linkage and actual sequences in the review package.

The optional entry route reads a compatible locally supplied atlas package. It preserves the existing cassette layout, including 2A peptides, partial codons, merged slots and stop boundaries. It validates the demo translation, local sequence context, slot coordinates, orientation and overhangs before accepting a package. Additional reference-specific gates apply to E03, E11, E14, E15, E19 and E20. Sixteen reference cassette designs support draft insert generation with the corrected v2 package. An edited cassette receives a new inventory ID.

## Assembly and export

- DNA input is preserved. Protein input uses deterministic back-translation with bounded codon search. It is not optimized for a particular host. Only standard amino acids and complete unambiguous coding sequences of 65–200 residues per variable domain are accepted. This input check does not authenticate a VH, VL or VHH.
- The separate-chain route selects four-base windows within fixed sequence, merges short internal linkers into variable donors when needed and uses AGCC and GCTT as external junctions. The recipient vector must be compatible. GenBank products contain the ORF without these two external windows.
- The engine rejects internal BsmBI, BsaI and BbsI sites in products, checks donor flanks, excludes identical, reverse-complement and palindromic overhangs within a reaction, and checks reconstruction and translation. These tests do not measure ligation fidelity or yield.
- A part ID is the first 16 hexadecimal characters of the SHA-256 digest of the full uppercase DNA. Always compare the complete sequence before marking stock. The same label does not imply an interchangeable part.
- The ZIP includes a base SVG and AbML, a domain-linked design JSON, placement TSV, deduplicated fixed and variable FASTA files, and annotated GenBank and translated FASTA files. Fixed block names describe the main domain. Exact boundaries can extend into a neighboring constant region. Avoid concatenating intact donors.

These are computational proposals. No backbone, promoter, physical stock, supplier approval, experimental validation, binding measurement, patent clearance or functional guarantee is included. Independently review junctions, synthesis constraints, leader and linker choices, pairing, Fc properties and the destination before use.

## Build and test

Use Node.js 22 or newer.

```sh
npm ci
npm test
npm run catalog
npm run build
```

Open `index.html` directly. No web server or external service is required. The test suite checks every diagram, supported route and option combination, fixed-part stability after changing variable inputs, inventory identities, restriction sites, translation, invalid inputs, blocked designs and exported records using synthetic test inputs.

To build a local-only copy with a compatible corrected atlas ZIP, pass the path to the build script. The optional second argument is a local JSON mapping of format IDs to priority codes. The ZIP should contain `reports/build_manifest.json`, `reports/slot_map.tsv`, `vectors/*.gb` and matching `demo/*_demo_product.fa` and `demo/*_demo_protein.fa`. Use trusted, reviewed packages only.

```sh
node test/run.mjs /path/to/atlas.zip
node build.mjs /path/to/atlas.zip
```

The local `builder.private.html` embeds the entire supplied package. Never distribute it as the public build. The standard `index.html` is always built without the package.

## Sources and credits

- Aureka multispecific format atlas and entry-vector design work, informed by [Brinkmann and Kontermann, *The making of multispecific immunoglobulins*](https://doi.org/10.1080/19420862.2026.2613548).
- Weiliang Song and [MultiAb Toolkit contributors](https://github.com/william-swl/MultiAb-toolkit/tree/98ab4cf39944263bbcaabcd48ec09ced7ed35f5a) for the AbML parser, SVG renderer, EU mapping and reference modules. The browser subset in `vendor/` is distributed under the [original MIT license](vendor/MultiAb-LICENSE). Core AbML presets were taken from the same revision. The separate sequence annotation service and ANARCI are not bundled.
- [UniProt](https://www.uniprot.org/) reference sequences via MultiAb, including [P01857](https://www.uniprot.org/uniprotkb/P01857/entry), [P01861](https://www.uniprot.org/uniprotkb/P01861/entry), [P01834](https://www.uniprot.org/uniprotkb/P01834/entry) and [P0DOY2](https://www.uniprot.org/uniprotkb/P0DOY2/entry), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Engineered variants and codon choices are derived designs.
- [NEB BsmBI-v2 cleavage geometry](https://www.neb.com/en-gb/products/r0739-bsmbi-v2) and [Fc substitution review](https://www.mdpi.com/1999-4915/18/11/1184).
- [fflate](https://github.com/101arrowz/fflate) provides ZIP handling. Third-party notices are embedded in the standalone HTML.
