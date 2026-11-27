# CLOAK — Intelligent Data Sanitization & Privacy Platform

> **Your data. Your device. Your privacy.**  
> A 100% client-side, zero-server PII detection, context-aware sanitization, privacy risk intelligence, and verification platform running inside your browser.

---

## Core Privacy Guarantee

CLOAK has **no backend server, no telemetry, and no raw document uploads**:

- **In-Memory Web Worker Isolation:** Document scanning, validation, redaction, heatmap analysis, and re-identification scoring execute off the main thread in a dedicated Web Worker (`src/workers/sanitizer.worker.ts`).
- **Local IndexedDB Persistence:** Sanitization history, custom detection rules, AI activity logs, and preferences stay in your browser via `idb` (`src/db/`).
- **Optional Zero-PII AI Boundary:** When you optionally connect your own Gemini API key in **CLOAK AI**, every outbound payload is strictly validated by `SanitizedAIPayloadSchema` (Zod) in `src/types/ai.ts` so only sanitized snippets, aggregated counts, risk summaries, and redacted chat turns leave the browser—never raw documents or unredacted PII.

---

## Key Capabilities

### 1. Deterministic & Checksum-Validated PII Detection
Detects structured PII using pattern matching, overlap resolution (`src/core/detection/overlap.ts`), and algorithmic validators instead of naive regex alone:
- **Payment Cards:** Luhn checksum verification (`src/core/detection/validators/luhn.ts`)
- **Aadhaar Numbers:** Verhoeff checksum verification (`src/core/detection/validators/verhoeff.ts`)
- **Indian PAN Cards:** Structural validation (`src/core/detection/validators/pan.ts`)
- **IPv4 & IPv6 Addresses:** Range and RFC 4291 structural validation (`src/core/detection/validators/ip.ts`)
- **Emails & Phone Numbers:** RFC email and telecom phone format validation
- **ReDoS Protection:** Custom user rules are guarded against catastrophic backtracking (`src/core/detection/redos-guard.ts`)

### 2. Context-Aware PII Detection (Multilingual Local NER)
Extends regex with local context-aware entity detection across **English, Hindi, and Hinglish** (`src/core/detection/context-ner.ts`):
- Person names (`person`), residential addresses (`address`), organizations (`organization`)
- Dates of birth (`dob`), medical information (`medical_info`), employee IDs (`employee_id`)
- Passport references (`passport`), family information (`family_info`), and educational details (`education`)

### 3. Three Redaction Modes
- **Full Mask (`full_mask`):** Replaces entities with typed placeholders (e.g., `[EMAIL]`, `[PERSON]`).
- **Partial Mask (`partial_mask`):** Preserves minimal non-sensitive structural context where appropriate.
- **Pseudonymize (`pseudonymize`):** Generates deterministic, consistent pseudonyms across the document (`src/core/sanitization/pseudonymizer.ts`).

### 4. Advanced Privacy Intelligence
- **Privacy Risk Heatmap (`src/core/analysis/heatmap.ts`):** Splits documents into logical sections, computes documented section-level severity scores (`critical`, `high`, `medium`, `low`), highlights hotspots, and dynamically recalculates as redaction rules change.
- **Re-identification Risk Analyzer (`src/core/analysis/reidentification.ts`):** Flags indirect quasi-identifier combinations (e.g., age + location, employer + job title, exact DOB, rare roles, combined attributes) and recommends generalization strategies without overclaiming certainty.
- **Unified Before-vs-After Assessment (`src/core/verification/assessment.ts` & `verifier.ts`):** Re-scans sanitized output to report residual direct PII, contextual findings, indirect re-identification risk, and conservative risk classification.

### 5. Workspace Modules
- **Overview (`OverviewDashboard.tsx`):** Security operations dashboard summarizing PII severity counts, category breakdowns, sanitization timelines, and pipeline metrics.
- **Express Sanitize (`ExpressDropzone.tsx`):** Drag-and-drop `.TXT`, `.CSV`, or `.JSON` files (or paste text) for immediate local sanitization and one-click cloaked file download (`src/utils/download.ts`).
- **Workspace (`Workspace.tsx`):** Three-pane workflow with live input editing, interactive detection filtering/exclusion, redaction mode controls, and sanitized output preview.
- **Risk & Heatmap (`PrivacyIntelligenceView.tsx`):** Interactive Privacy Risk Heatmap, Re-identification Risk Analyzer, and before-vs-after Unified Privacy Assessment.
- **Diff Viewer (`DiffViewer.tsx`):** Side-by-side comparison of raw vs. sanitized output.
- **Audit & Export (`PrivacyAuditView.tsx`):** Verification status, residual leak inspection, and audit/cloaked document export.
- **Custom Rules (`CustomRuleBuilderView.tsx`):** Build, test, and persist custom regex rules with built-in ReDoS safety checks.
- **CLOAK AI (`CloakAIPanel.tsx` & `src/ai/client.ts`):** Optional Gemini-powered privacy engineering assistant featuring dynamic available-model discovery (`gemini-2.5-flash`, `gemini-2.0-flash`, etc.), automatic quota/model fallback, multi-turn sanitized conversation recall, and a transparent AI Activity Log.

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.7, Vite 6
- **Styling & Motion:** Tailwind CSS 3, Framer Motion, Lucide React
- **Validation & Storage:** Zod, IndexedDB (`idb`)
- **Optional AI Integration:** `@google/generative-ai` + Gemini REST model discovery
- **Testing:** Node built-in test runner (`node --test`) bundled with `esbuild`

---

## Getting Started

### Prerequisites
- Node.js `v18+` (tested on Node `v24.x`)
- npm

### Installation
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```
Open the local URL printed by Vite (typically `http://localhost:5173`).

### Run Tests
```bash
npm test
```
Runs the test suite in `src/core/__tests__/privacy-intelligence.test.ts` covering direct PII detection, multilingual context-aware NER (`en`/`hi`/`hinglish`), re-identification risk analysis, false-positive guards, and post-sanitization verification.

### Typecheck & Production Build
```bash
npm run build
```

### Preview Production Build
```bash
npm run preview
```

---

## Project Structure

```text
src/
├── ai/
│   └── client.ts                  # Zero-PII Gemini client, model discovery & fallback
├── components/
│   ├── ai/                        # CLOAK AI chat panel & formatted message renderer
│   ├── audit/                     # Privacy audit & export view
│   ├── common/                    # Shared UI primitives (Button, Card, Badge, Modal)
│   ├── dashboard/                 # Overview dashboard & telemetry charts
│   ├── diff/                      # Side-by-side diff viewer
│   ├── express/                   # Express Drop-to-Download experience
│   ├── intelligence/              # Heatmap, Re-identification & Unified Assessment UI
│   ├── landing/                   # Product landing page
│   ├── layout/                    # Header & sidebar navigation
│   ├── rules/                     # Custom regex rule builder
│   └── workspace/                 # Multi-pane sanitization workspace
├── core/
│   ├── analysis/
│   │   ├── heatmap.ts             # Section-level Privacy Risk Heatmap engine
│   │   └── reidentification.ts    # Quasi-identifier & indirect risk analyzer
│   ├── detection/
│   │   ├── validators/            # Luhn, Verhoeff, PAN, and IPv4/IPv6 validators
│   │   ├── context-ner.ts         # English / Hindi / Hinglish contextual NER
│   │   ├── detector.ts            # Unified detection pipeline
│   │   ├── overlap.ts             # Span conflict & priority resolution
│   │   ├── patterns.ts            # Built-in deterministic PII patterns
│   │   └── redos-guard.ts         # Regex safety validation for custom rules
│   ├── sanitization/
│   │   ├── pseudonymizer.ts       # Consistent entity pseudonymization
│   │   └── redactor.ts            # Redaction & replacement engine
│   ├── verification/
│   │   ├── assessment.ts          # Unified before-vs-after privacy assessment
│   │   ├── risk-score.ts          # Document risk scoring helpers
│   │   └── verifier.ts            # Post-sanitization residual PII verification
│   └── __tests__/
│       └── privacy-intelligence.test.ts
├── db/                            # IndexedDB schema & repository helpers
├── sample-data/                   # Built-in enterprise incident sample document
├── styles/                        # Global Tailwind & design tokens
├── types/                         # TypeScript definitions & Zod Zero-PII schemas
├── utils/                         # Client-side cloaked file download utilities
├── workers/                       # Web Worker runtime & typed client wrapper
└── App.tsx                        # Application shell & view routing
```

---

## Security & Repository Hygiene

- Never commit `.env` files, API keys, certificates (`*.pem`, `*.key`), local databases, or scan outputs (`strix_runs/`). These are excluded via `.gitignore`.
- Gemini API keys entered in the UI are stored locally in your browser (`localStorage` + IndexedDB) and are never bundled into source code or builds.
