# BriefReady

> **Ask before you build.**

BriefReady is a web application that transforms vague, incomplete, or ambiguous client project requests into clear, quote-backed, editable project briefs — with open gaps kept visible as **To Be Confirmed**.

---

## Problem Statement

Vague client requests (for example: *"Build a modern website quickly."*) leave freelancers, small teams/agencies, clients, and student project teams picturing different outcomes. Essential details such as **pages, features, content, deadline, and definition of done** are often missing or ambiguous.

> *47% of unsuccessful projects fail to meet goals due to poor requirements management.* — PMI, August 2014 *(applies to projects generally, not exclusively to freelancing).*

---

## Core Differentiators

1. **No quote, no "Confirmed"** — A requirement is marked `Confirmed` only when backed by an **exact verbatim quote** from the client's own message or reply. Unverified or hallucinated quotes are automatically downgraded to `Needs clarity` (`UNCLEAR`).
2. **Replies update the same brief** — Paste a client's reply to preview exact changes and update the existing brief in place, keeping source attribution separate (`Original Request`, `Reply #1`, etc.).

---

## Features (Implemented)

- **Dual Analysis Modes (Safe by Default)**
  - **Built-In Check:** Instant, offline, rule-based English extraction with zero setup or API key required.
  - **AI Helper (Optional Server-Side Gemini):** Calls `/api/extract` using `gemini-3.5-flash-lite`, strictly validates JSON with **Zod**, re-verifies every quote verbatim on both server and client, and safely falls back to the Built-In Check if unavailable.
- **Confirmed / Needs Clarity / Not Mentioned Classification** — Tracks 10 requirement categories (*Project Goal & Scope, Pages / Screens, Features & Functionality, Deadline & Timeline, Definition of Done, Content & Assets, Platform & Devices, Budget, Target Users, Constraints & References*).
- **Inline Phrase Highlighting & Fuzzy-Word Detection** — Highlights confirmed quotes, unclear phrases, and fuzzy words (e.g., *modern, quickly, ASAP, simple, affordable*) with tap-to-jump links and *"Better to ask"* suggestions.
- **Editable Requirements & Quote Verification** — Filter by status and edit statements/quotes inline. Blocks marking an item `Confirmed` unless the quote matches the original request or a reply word-for-word.
- **Prioritised Client Questions + "Why We Ask"** — Generates `Ask first (HIGH)`, `Important (MEDIUM)`, and `Good to know (LOW)` questions with practical rationales, edit/add/delete/check-all controls, copy button, and inline **Log answer** input.
- **Client Reply Loop & Undo/Remove Reply** — Preview diffs (`See What Changes`), apply replies to the same brief, switch source tabs (**Original**, **Reply #1**, …), or remove a reply to cleanly recalculate the brief.
- **Mixed-Message / Contradiction Alerts** — Flags 7 types of conflicts across the original request and replies (deadlines, budgets, page counts, tight timeline vs. heavy scope, *"simple"* vs. complex scope, low cost vs. heavy scope, and content ownership), citing both quotes side by side with **Sorted out / Reopen**.
- **Brief Readiness Score (0–100%)** — Transparent readiness indicator computed from confirmed essential categories minus open conflict penalties (*no invented effort, hour, or cost estimates*).
- **Editable Brief, Deliverables Checklist & Change History** — Edit title/summary, manage checklist items with a progress bar, and view timestamped activity logs.
- **Active Privacy & Responsible Design** — Local **Sensitive-Data Detector** flags API keys, passwords/secrets, payment cards (Luhn-checked), emails, and phone numbers with one-click **Hide sensitive details** redaction.
- **Human Review Gate & Exports** — 3-point checklist unlocks **Copy Message** (ready-to-send client follow-up), **Copy Markdown**, **Copy Text**, **Print / Save PDF**, and **`.md` / `.txt` / `.json` downloads**.
- **My Briefs (`localStorage`)** — Save, search, reopen, duplicate, delete one, or delete all locally stored briefs (backward-compatible Zod validation).

---

## Workflow

1. **Paste** the client's original English message (or click **Try PPT Example**).
2. **Extract & Verify** requirements, exact source quotes, fuzzy words, and mixed messages.
3. **Review & Edit** requirement notes, wording, and checklist items.
4. **Ask** by copying prioritised questions with *"Why we ask"* explanations.
5. **Update** by pasting the client's reply (or using **Log answer**).
6. **Finalise** after completing the 3-point human check — copy, print/PDF, or export.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 3, Lucide React
- **Validation:** Zod strict JSON schema validation + custom exact-substring quote validator
- **Extraction:** Offline rule-based English extractor + optional server-side Gemini API (`gemini-3.5-flash-lite`)
- **API Routes:** Vite dev/preview middleware + Vercel-compatible serverless functions (`api/health.ts`, `api/extract.ts`)
- **Storage:** Browser `localStorage` (schema-validated on load)
- **Testing:** Vitest (9 test files, 35 passing tests)

---

## Project Structure

```text
BriefReady/
├── api/                         # Vercel-compatible serverless endpoints
│   ├── extract.ts               # POST /api/extract (server-side Gemini proxy)
│   └── health.ts                # GET /api/health (configuration check only)
├── server/
│   └── geminiExtractHandler.ts  # Shared strict JSON + quote verification handler
├── src/
│   ├── App.tsx                  # Focused single-workspace app shell
│   ├── index.css                # Theme styles, animations, and @media print CSS
│   ├── config/                  # Categories, vague terms, and PPT Slide 1 example
│   ├── types/                   # TypeScript domain models
│   ├── lib/                     # Extractor, quote validator, reply merger, contradictions,
│   │                            # readiness score, sensitive-data detector, storage, exporter
│   ├── state/                   # useBriefStore state management hook
│   ├── components/              # Header, hero input, source rail, requirements, alerts,
│   │                            # questions, reply panel, brief/checklist, export, drawer
│   └── tests/                   # Vitest unit test suites (9 files, 35 tests)
├── .env.example                 # Blank server-side environment template
└── .gitignore                   # Ignores .env, node_modules, and dist
```

---

## Getting Started

### Prerequisites
- **Node.js** (LTS recommended) and **npm**

### Install & Run Locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` in your browser. BriefReady works immediately with **Built-In Check** — no API key needed.

### Optional: Enable Server-Side Gemini AI Helper

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Add your key from [Google AI Studio](https://aistudio.google.com/apikey):
   ```env
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   > **Security note:** Never add a `VITE_` prefix to `GEMINI_API_KEY` and never commit `.env` to Git. API keys are read strictly on the server and are never exposed to the browser or `localStorage`.
3. Restart `npm run dev`.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite dev server (with `/api/health` and `/api/extract`) |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run all Vitest unit tests (`9` files, `35` tests) |
| `npm run build` | Type-check and build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Scope Boundary & Future Scope

### Current Scope Boundary
- Pasted English text only
- No login or user accounts
- No file uploads or third-party app integrations
- Local browser storage only (no auto-send)

### Future Scope *(Not Currently Implemented)*
- Tamil and regional languages
- Voice notes, documents, and screenshot inputs
- Project-specific templates
- Shareable client link for answering and approving
- Effort estimates
- Gmail, Slack, and Trello integrations

---

## Responsible Design

- Minimal local data storage with one-click delete (single brief or delete all)
- Active detection and redaction warning against sharing sensitive details
- Mandatory human review checklist before final copy, print, or export

---

## Team SYNAPSE

Dhanalakshmi College of Engineering — Department of AI&DS *(Academic Year 2026–2027)*

| Member | Role |
| --- | --- |
| Sujitha S | Frontend Developer |
| Sonali S | Backend Developer |
| Roshini A | Database & Integration Developer |
| Steniha C | AI/ML & Testing Engineer |
