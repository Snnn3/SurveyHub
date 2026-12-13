# Sprint 3 final-delivery source package

This folder contains the editable LaTeX report, embedded appendices, selected raw evidence, and the compiled Final Delivery PDF for immutable release tag `v1.0.0-final` (`2fb799b605061ea2948ff6892d3fc4933280a94a`). Pre-release candidate UAT (`d59bf963`) and final-release deployment/durability evidence (`s7c512824-00023-77j` -> `s7c512824-00024-vdw`) are explicitly distinguished in the report.

## Rebuild the PDF

From this directory, run:

```sh
xelatex -interaction=nonstopmode -halt-on-error Deliverable_3_draft.tex
xelatex -interaction=nonstopmode -halt-on-error Deliverable_3_draft.tex
```

The generated `Deliverable_3_draft.pdf` (copied to `SurveyHub_Final_Delivery_v1.0.0-final.pdf` for LEB2 upload) reflects the completed `v1.0.0-final` release, finalized Issue #105 specifications, and both students' confirmed AI-use declarations.

Supplemental local engineering evidence is in `appendices/evidence/engineering-supplement-2026-12-13/`. The reproducible 26-response UI paging test is maintained at repository root in `e2e/f08-pagination-volume.spec.ts`. These checks are not independent UAT and do not change TH-044's reported 12/12 result or scope.
