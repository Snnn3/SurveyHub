# Sprint 3 final-delivery source package

This folder contains the editable LaTeX report, embedded appendices, selected raw evidence, and the compiled submission draft. It is based on the SurveyHub candidate source SHA `d59bf963abea40a15b573be0d0fd675ce5e04a70`; candidate evidence and final-release evidence are explicitly distinguished in the report.

## Rebuild the PDF

From this directory, run:

```sh
tectonic Deliverable_3_draft.tex
```

The generated `Deliverable_3_draft.pdf` is the current draft. Do not treat it as the final immutable release submission yet: Issue #104 / PR #116 still requires teammate approval, merge to `main`, the `v1.0.0-final` tag, deployment, and final-release smoke and durability verification. The second student's AI-use declaration also needs their own confirmation before team submission.

Supplemental local engineering evidence is in `appendices/evidence/engineering-supplement-2026-12-13/`. The reproducible 26-response UI paging test is maintained at repository root in `e2e/f08-pagination-volume.spec.ts`. These checks are not independent UAT and do not change TH-044's reported 12/12 result or scope.
