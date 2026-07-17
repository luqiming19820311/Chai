# Tooltip 视觉质检

- Source visual truth: `/var/folders/xc/6fbbh18j3xl6jddzpb64rz_m0000gn/T/codex-clipboard-15fa5e65-5a8b-4807-91b7-f9cacfa49e03.png`
- Browser-rendered implementation: `/tmp/bai-it-tooltip-rich.png`
- Normalized implementation: `/tmp/bai-it-tooltip-rich-normalized.png`
- Combined comparison: `/tmp/bai-it-tooltip-comparison.png`
- Browser: Google Chrome
- Viewport: implementation captured at `800 x 600`, then uniformly scaled and cropped to the source component scale at `2140 x 780`
- State: hover on annotated word `unique`, light webpage, Tooltip fully visible above the word

## Full-view comparison evidence

The combined comparison places the reference on the left and the browser-rendered implementation on the right. The component has the same single-row hierarchy, dark navy surface, rounded frame, elevation, ordering, and compact density. The surrounding fixture content is intentionally different and is not part of the component match.

## Focused region comparison evidence

The Tooltip itself is the focused region. Its visible content matches the reference in order: blue word, muted phonetic, speaker icon, Chinese definition, circular check status, `+ 生词`, and `掌握了`. A separate crop was unnecessary because the normalized full comparison already renders all text, icons, borders, and spacing legibly.

## Findings

- No actionable P0/P1/P2 differences remain.
- Fonts and typography: system sans-serif family, weights, size ratios, line height, and single-line wrapping match the reference hierarchy.
- Spacing and layout rhythm: horizontal gaps, padding, pill dimensions, radius, and shadow match the source component proportions.
- Colors and visual tokens: navy background, light text, muted secondary text, blue word accent, subdued borders, and status treatment match.
- Image quality and asset fidelity: speaker and check use local Lucide SVG assets and remain sharp at the tested scale; no placeholder, emoji, or CSS-drawn icon is used.
- Copy and content: word, phonetic, full Chinese definition, status, vocabulary action, and mastery action all match the reference.

## Interaction and console checks

- Hover/clicking the English word opens the full Tooltip.
- Clicking the Chinese definition preserves every surrounding control.
- Clicking pronunciation keeps the Tooltip open and invokes local speech synthesis.
- `+ 生词` persists the word and definition; `掌握了` persists mastery and removes matching annotations.
- Browser acceptance checked the content-page console and page errors.

## Comparison history

### Pass 1

- Earlier findings: none at P0/P1/P2 after normalized side-by-side comparison.
- Fixes made: no post-comparison visual fixes required.
- Post-fix evidence: `/tmp/bai-it-tooltip-comparison.png`.

## Implementation checklist

- [x] Restore all reference content and actions.
- [x] Preserve the card when the definition is clicked.
- [x] Verify browser persistence and mastery behavior.
- [x] Verify visual fidelity in a combined comparison.
- [x] Verify no content-page console errors.

final result: passed
