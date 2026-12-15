# Myntra Playwright Automation Suite

Enterprise Page Object Model (POM) Playwright TypeScript automation project with comprehensive headed-mode visual highlighting across every interaction category.

## Architecture

- `src/config/` — Environment configuration (`env.config.ts`) and URL patterns (`routes.config.ts`)
- `src/constants/` — Centralized Myntra selectors (`selectors.constants.ts`) and expected assertions (`messages.constants.ts`)
- `src/data/` — Scenario test data (`tc-01-search-to-bag.data.ts`)
- `src/fixtures/` — Base test lifecycle, multi-tab `HighlighterRegistry`, pre/post-test cleanup, and Page Object fixtures
- `src/pages/` — Page Objects (`BasePage`, `HomePage`, `SearchResultsPage`, `ProductDetailPage`, `CartPage`, `LoginPage`) and modular UI components under `src/pages/components/`
- `src/types/` — Strongly typed interfaces for highlights, product snapshots, cart math, and cleanup reports
- `src/utils/` — Visual highlighter engine (`ElementHighlighter`, `HighlighterRegistry`, `HighlightedActions`), assertions, parsers, and test data cleaner
- `specs/` — Markdown test plans
- `tests/` — Seed test and UI test suites

## Visual Highlighting Palette (Headed Mode)

- **Orange (`#ff4d00`)**: Click, type, clear, key press, select, checkbox/radio tick, file upload
- **Purple (`#7c3aed`)**: Hover interactions
- **Blue (`#0284c7`)**: Slider drag and dual-box drag-and-drop (`DRAG · <source>` + `DROP TARGET · <target>`)
- **Emerald Green (`#059669`)**: Verified assertions (`VERIFIED · ...`)
- **Teal (`#0d9488`)**: Page-level top-right banners for navigation (`NAVIGATED`, `BACK`, `FORWARD`, `RELOADED`), multi-tab switch (`TAB SWITCH`), and native dialog outcomes
- **Amber (`#d97706`)**: Async sync / spinner waits (`WAITING · ...`)
- **Red (`#dc2626`)**: Failure flash (`FAILED · ...`) captured in failure screenshots and videos

## Running Tests

```bash
npm run typecheck
npm run test:tc01:headed
```
