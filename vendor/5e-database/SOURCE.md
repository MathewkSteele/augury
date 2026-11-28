# Source

`5e-SRD-Monsters.json` and `LICENSE.md` are unmodified copies from
https://github.com/5e-bits/5e-database, downloaded 2026-11-27.

- Path in that repository: `src/2014/en/5e-SRD-Monsters.json`
- Commit: `5afdb8f0bf02a3f06c56339f78f9f9206dda5068` (the last one to change the file, 2026-06-02)
- SHA-256: `CBF1B6D0A94F6E13AFD1480D647D288C61BA0DDC3D3A7842D1501852DC954237`
- 334 records, 1,340,631 bytes

The data is treated as input only. Nothing here is executed. To update it, replace the
JSON file, update this note, and run `npm run import-srd`; the tests will show what changed.

## Known slips in the data

Found by the importer and the tests. The importer works around the first four.

- XP does not match the challenge rating for four records: brass dragon wyrmling (100, CR 1),
  deep gnome (50, CR 1/2), dretch (25, CR 1/4), riding horse (25, CR 1/4). The CR table's
  figure is used.
- Veteran: the derived multiattack lists two shortsword attacks. The wording gives one.
- Erinyes longsword and salamander spear: the derived damage field holds only part of the
  damage. The wording is used.
- Rug of smothering and shrieker: "blinded" is listed twice among the condition immunities
  (the second is probably meant to be "deafened"). The duplicate is dropped.
- Cult fanatic: hit points are 22 (6d8 - 5), which does not follow from its Constitution of 12.
  A second SRD source (Open5e) also lists 22, so this looks like the SRD's own misprint.
  The hand-built cult fanatic uses 6d8 + 6 = 33.
