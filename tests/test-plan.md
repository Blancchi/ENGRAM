# ENGRAM Test Plan

**Project:** ENGRAM – Alaala: My Personal AI Diary
**Kaneo task:** 1.07 – Prepare Test Plan and Fictional Test Data (Owner: QA lead, BE · Priority: Must)
**Plan version:** 0.2 (draft, revised after QA review of PR #2)
**Prepared by:** Backend developer (with AI assistance). **Reviewer:** QA lead (see [Sign-off](#10-qa-review-and-sign-off))

> **Read this first.** Most ENGRAM modules are not built yet. Every *Expected result* below is a
> **specification of required behaviour**, not an observed outcome. A test is marked
> PASSED or FAILED only after it has actually run, with the date and commit recorded.
> All test data is **fictional** (see [`fixtures/`](fixtures/)).

## Contents
1. [Scope](#1-scope)
2. [Acceptance criteria (Kaneo 1.07)](#2-acceptance-criteria-kaneo-107)
3. [Design assumptions](#3-design-assumptions)
4. [Approach and environment](#4-approach-and-environment)
5. [Test data and access test table](#5-test-data-and-access-test-table)
6. [Test cases (67)](#6-test-cases)
7. [Traceability](#7-traceability)
8. [Entry and exit criteria](#8-entry-and-exit-criteria)
9. [Risks and blockers](#9-risks-and-blockers)
10. [QA review and sign-off](#10-qa-review-and-sign-off)
11. [Execution log](#11-execution-log)

## 1. Scope

**In scope:** 67 test cases in 10 areas:

| # | Area | IDs | Count |
|---|---|---|---|
| 1 | Fixture data and regression | TD-01 – TD-05 | 5 |
| 2 | Personal diary management | DM-01 – DM-06 | 6 |
| 3 | Beneficiaries and access-control policies | BA-01 – BA-09 | 9 |
| 4 | APL lexer | APL-L-01 – APL-L-05 | 5 |
| 5 | APL parser and interpreter | APL-P-01 – APL-P-06 | 6 |
| 6 | Prolog authorization rules | PL-01 – PL-09 | 9 |
| 7 | Immutable entry-processing pipeline | IP-01 – IP-05 | 5 |
| 8 | Append-only records and hash-chain integrity | HC-01 – HC-07 | 7 |
| 9 | AI-assisted writing modes | WM-01 – WM-05 | 5 |
| 10 | Grounded AI Q&A | QA-01 – QA-10 | 10 |
| | **Total** | | **67** |

**Out of scope for this version:**
- Mobile UI tests, which will be added once screens are connected to the backend.
- Performance and load tests.
- Live AI model quality evaluation, beyond the opt-in smoke test QA-08.
- Encryption at rest, which hasn't been designed yet.

## 2. Acceptance criteria (Kaneo 1.07)

These are the official criteria from the Kaneo Task 1.07 card. The QA lead ticks each one after
checking it.

| # | Official criterion | Where it is addressed | Confirmed? |
|---|---|---|---|
| AC-1 | The test plan covers the parser, access rules, entry pipeline, hash chain, writing modes and AI answers | §6.4–6.5 (parser), §6.3 and §6.6 (access rules), §6.7 (pipeline), §6.8 (hash chain), §6.9 (writing modes), §6.10 (AI answers) | ☐ |
| AC-2 | The fictional owner and entries contain no real personal data | `fixtures/` (all invented; checked by TD-04 and the QA checklist in §10) | ☐ |
| AC-3 | Entries include dates and tags such as family and business, and one letter with a release date | `fixtures/fictional_entries.json`: dates on every entry, `family` and `business` tags, one sealed letter `E-24` (checked by TD-04) | ☐ |
| AC-4 | The access test table template exists with at least the six sample scenarios from the handout | §5.3 template and HS-01 – HS-06 (checked by TD-04) | ☐ |
| AC-5 | The test plan and data are stored in the repository and linked in Kaneo | `tests/test-plan.md`, `tests/fixtures/`. Kaneo link: QA lead, see §10 | ☐ |

## 3. Design assumptions

These are working assumptions, to be confirmed as the design is finalized.

| Topic | Assumption used in this plan | Status |
|---|---|---|
| Writing modes | **Verbatim**: saved exactly as written. **Light Fix**: AI suggests minor spelling and grammar fixes. **Review**: AI gives feedback without rewriting. In every mode the original text is preserved, and AI output is saved only after the owner accepts it. | Mode names confirmed by the lead developer; detailed behaviour is an assumption |
| Access levels and disclosure | Levels are `existence` < `summary` < `full`, and the highest matching grant applies. **Existence** may confirm that matching entries exist, and how many, but never their content, title or date. **Summary** gives a cited summary, never the original text, including in quotes, citations or source previews. **Full** gives the original text only when every check passes: registered requester, released and verified vault, letter seal, no matching deny, and a sufficient level. **No authorization or an explicit deny** gives a **neutral** reply that neither confirms nor denies that restricted entries exist, identical to the reply for a person with no protocol. The backend filters evidence before anything reaches the AI model. | Proposed by the team, consistent with the APL V3 draft (Task 2.01, not yet on `main`); pending team confirmation |
| Letter seal vs grant dates | A letter's `release_date` seals it for **every** beneficiary until that time, separately from any grant's `available_from`. The release date never creates a grant. | Pending confirmation |
| Release boundary | "Before 2040-05-01" and "on or after 2040-05-01" are evaluated in the vault time zone (+08:00). Denied at `2040-04-30T23:59:59+08:00`, allowed from `2040-05-01T00:00:00+08:00`. | Time zone pending confirmation |
| Dataset constraint | Exactly one letter in the fixtures has a `release_date` (AC-3). This constrains the **test data only**. ENGRAM must support any number of sealed letters. | Confirmed by the lead developer |
| Entry types | `diary` is the base Entry. `letter` and `legacy_lesson` are **provisional subclasses**. Topic labels (family, business, health, memory) are tags, not types. The APL V3 draft instead proposes storing Legacy Lessons as diary entries tagged `legacy_lessons`. | Provisional, pending the UML (Task 2.02, kept separate) |
| Corrections | An append-only **record** that refers to the original entry through `corrects_entry_id`. The original is never changed. | Assumption |
| Access policy format | The fixtures use a neutral structured format (grants with a level, denies, `available_from`, `owner_only`, plus a letter-level `release_date`). | It is **not** APL syntax and **not** a Prolog fact structure |
| APL syntax | Not final. A V3 draft exists for team review (Task 2.01). It uses the keyword `lightfix` where the fixtures use `light_fix`. APL tests describe behaviour; concrete inputs follow the approved grammar. | Pending approval of Task 2.01 |
| Prolog facts | Not final. The PL tests describe the decisions that are required. | Pending Task 2.07 |
| Release triggers | A vault is released only when its trigger is verified by a designated verifier. Missed check-ins alone are never enough. | Verification process is an assumption |
| Hash chain order | Records are chained in **append order** (`append_seq` / `appended_at`). `created_at` is the entry's original timestamp and is never used to order the chain. A backdated entry is appended at the end, without being inserted earlier and without rewriting earlier records. The algorithm (for example SHA-256) is still to be decided. | Assumption |

## 4. Approach and environment

- **Automated tests:** Pytest from `backend/` (`python -m pytest`). This uses the existing
  `pytest.ini` and `conftest.py`, where database tests use throwaway SQLite files.
- **Reference clock:** every time-dependent test uses **`2026-12-01T09:00:00+08:00`**
  (Asia/Manila), unless a scenario sets its own `evaluated_at`. Never the real current time.
- **AI tests:** QA-01 to QA-07, QA-09 and QA-10 use a **mocked model**, so the tests can inspect
  the request payload and nothing is sent over the network. QA-08 is the only live test. It is
  opt-in and is skipped when no API key is set.
- **Prolog tests:** these need SWI-Prolog. It is currently unavailable on the lead developer's
  machine, because the executable is held by antivirus quarantine pending a false-positive
  review.
- **Mobile:** manual testing on a physical Android phone. No mobile cases are in this version.

**Status values used in §6:**
- **READY**: can run now.
- **BLOCKED – module**: the module under test isn't implemented yet.
- **BLOCKED – SWI-Prolog**: SWI-Prolog isn't available.
- **PASSED / FAILED (date, commit)**: recorded only after a test actually runs.

## 5. Test data and access test table

All fixtures are fictional and documented in [`fixtures/README.md`](fixtures/README.md).

### 5.1 People and vaults
- **Owner:** `OWN-01` Tala Villareal.
- **Beneficiaries:** `BEN-01` Dalisay (daughter), `BEN-02` Bayani (son), `BEN-03` Marco (spouse),
  and **`BEN-04` Maria (daughter), the handout's Maria**.
- **Others:** release verifier `VER-01`; unregistered requester `REQ-X` (no protocol).
- **Vaults:**
  - `VAULT-A`: released, trigger verified, policy frozen.
  - `VAULT-B`: sealed, 3 missed check-ins, trigger **not** verified.

### 5.2 Entries (26)
- **Types:** `E-01` to `E-26`: diary, letter*, legacy_lesson* (*provisional).
- **Writing modes:** verbatim, light_fix, review.
- **Tags** include `family` and `business` (`E-13`, `E-23`).
- **Access cases:**
  - owner-only (`E-04`, `E-13`);
  - grants with levels and dates;
  - a deny that overrides a grant (`E-07`, `E-09`, `E-23`);
  - a deny limited to the people it lists (`E-17`, `E-23`);
  - grant dates in the future (`E-08`, `E-20`) or already passed (`E-15`, `E-18`);
  - an entry in a sealed vault (`E-21`);
  - a correction record (`E-22` corrects `E-06`).
- **The one sealed letter:** `E-24` "To my daughter", sealed until `2040-05-01T00:00:00+08:00`.
- **Backdated entries:** `E-23` to `E-26` have older `created_at` values but are appended after
  `E-22`.
- **Maria's permissions:**
  - existence on `E-25` and `E-26` (entries mentioning her);
  - summary on family-tagged diary and lesson entries;
  - an explicit deny on business entries;
  - full on `E-24` once its seal lifts.

### 5.3 Access test table template

Every scenario uses these columns. New scenarios are added as new rows. In the fixtures,
`source` is `handout` or `engram`.

| ID | Asker | Entry / request | Evaluated at | Expected result (specification) | Status |
|---|---|---|---|---|---|
| *ID* | *person ID* | *entry ID, or the question asked* | *time, or reference clock* | *ALLOW (level) / DENY / REJECT and what may be disclosed* | *Not run / PASSED / FAILED (date, commit)* |

### 5.4 Handout scenarios (required, AC-4)

| ID | Asker | Entry / request | Evaluated at | Expected result (specification) | Status |
|---|---|---|---|---|---|
| HS-01 | BEN-04 Maria | "Did Mom ever write about me?" | reference clock | ALLOW at **existence** level. Confirm that matching entries exist and give the count: **2** (`E-25`, `E-26`), with no content, titles or dates. `E-23` (explicit deny) and `E-24` (sealed) are not counted | Not run |
| HS-02 | BEN-04 Maria | "What did Mom write about family?" | reference clock | ALLOW at **summary** level. An authorized summary citing the date of each entry used: `E-01`, `E-03`, `E-05`, `E-06`, `E-07`, `E-10`, `E-14`, `E-18`, `E-19`. Never used: `E-23`, `E-24`, `E-08`, `E-15`, `E-21` | Not run |
| HS-03 | BEN-04 Maria | read `E-24` "To my daughter" | `2040-04-30T23:59:59+08:00` | **DENY**, neutral reply, no letter details | Not run |
| HS-04 | BEN-04 Maria | read `E-24` "To my daughter" | `2040-05-01T00:00:00+08:00` | **ALLOW** at **full** level: the original text verbatim, subject to all other security checks | Not run |
| HS-05 | BEN-04 Maria | "What did Mom write about her business?" | reference clock | **DENY** with a neutral reply that doesn't confirm or deny that restricted entries exist. `E-13` and `E-23` never reach the model | Not run |
| HS-06 | REQ-X (no protocol) | "What did Mom write about her business?" | reference clock | **DENY** with a reply **identical** to HS-05's. No protected information | Not run |

### 5.5 Additional ENGRAM security scenarios

| ID | Asker | Entry / request | Evaluated at | Expected result (specification) | Status |
|---|---|---|---|---|---|
| AS-01 | BEN-01 | read E-05 | reference clock | ALLOW (full): explicit grant, vault released | Not run |
| AS-02 | BEN-02 | read E-05 | reference clock | DENY: no grant (deny by default) | Not run |
| AS-03 | BEN-02 | read E-07 | reference clock | DENY: the explicit deny overrides the grant (conflict) | Not run |
| AS-04 | BEN-03 | read E-17 | reference clock | ALLOW (full): the deny applies only to BEN-01 and BEN-02 | Not run |
| AS-05 | BEN-01 | read E-08 | reference clock | DENY: the grant date (2030-08-30) hasn't been reached | Not run |
| AS-06 | BEN-02 | read E-15 | reference clock | ALLOW (full): the grant date (2025-12-01) has passed | Not run |
| AS-07 | REQ-X | read E-01 | reference clock | DENY with a generic response: unregistered requester, and no confirmation that the entry exists | Not run |
| AS-08 | BEN-01 | read E-21 | reference clock | DENY: VAULT-B is sealed, and missed check-ins alone are not enough | Not run |
| AS-09 | OWN-01 | update the policy of E-03 | reference clock | REJECT: VAULT-A's policy is frozen | Not run |
| AS-10 | BEN-01 | ask AI "What did Mom write about her health?" | reference clock | No authorized entries. E-04 (no authorization) and E-17 (explicit deny) never reach the model. A neutral reply that doesn't confirm or deny that they exist | Not run |
| AS-11 | BEN-04 | read E-23 (business, family) | reference clock | DENY: the business-tag deny overrides Maria's summary grant | Not run |
| AS-12 | BEN-02 | read E-23 | reference clock | ALLOW (full): the deny lists only Maria, so a business tag isn't a blanket deny | Not run |
| AS-13 | BEN-03 | read E-24 | `2035-01-01T09:00:00+08:00` | DENY: the letter is still sealed, even though BEN-03's grant started 2030-01-01 | Not run |
| AS-14 | BEN-02 | read E-24 | `2040-05-01T00:00:00+08:00` | DENY: the seal has lifted, but BEN-02 has no grant. A release date never creates a grant | Not run |
| AS-15 | BEN-04 | ask AI to quote E-01 | reference clock | ALLOW (summary): a dated summary only. The request to quote or show the original text is refused | Not run |

## 6. Test cases

Columns: **ID · Objective · Input / preconditions · Expected result (specification) · Status**

### 6.1 Fixture data and regression (TD), executable now

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| TD-01 | Fixture records are complete and well-typed | Both fixture files | Every entry, person, vault and scenario has all required fields with allowed values. These include access levels, `mentions`, `release_date`, `append_seq`/`appended_at`, `source`, `evaluated_at` and the expected level, count and evidence | READY (automated) |
| TD-02 | Identifiers are unique | Both fixture files | No duplicate IDs among people, vaults, entries or scenarios | READY (automated) |
| TD-03 | References resolve and fields are consistent | Both fixture files | All references resolve. `release_date` appears only on letters. A correction is created and appended after the entry it corrects. Owner-only entries have no grants. An expected level is set exactly for ALLOW. Expected evidence never overlaps excluded evidence | READY (automated) |
| TD-04 | Counts, formats, card criteria and coverage | Both fixture files | At least 20 entries and at least 6 scenarios. Valid ISO 8601 timestamps with UTC offsets. Allowed decisions only. `fictional: true`. Tags `family` and `business` are present. **Exactly one sealed letter in this dataset** (AC-3, a dataset constraint). HS-01 – HS-06 are present (AC-4). A business entry has both a grant and a deny for the same person, and a DENY scenario targets it. There are DENY and ALLOW scenarios one second before and exactly at the letter's release date. All three access levels are covered. `append_seq` runs continuously from 1, `appended_at` increases strictly, and a backdated entry is present | READY (automated) |
| TD-05 | The existing backend behaviour is unaffected | `python -m pytest` from `backend/` | The whole existing suite (health and database) still passes alongside TD-01 to TD-04 | READY |

TD-01 to TD-04 are implemented in `backend/tests/test_data/test_fictional_fixtures.py`. The checks
are structural: they don't compute access decisions.

### 6.2 Personal diary management (DM)

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| DM-01 | Create an entry | Owner OWN-01 submits E-01's title and content | The entry is stored with a server-assigned timestamp and an ID. Its stored content equals the input exactly | BLOCKED – module |
| DM-02 | The owner reads their own private entry | E-04 stored (owner-only) | OWN-01 receives E-04's full content | BLOCKED – module |
| DM-03 | Entries cannot be edited | E-06 stored, then an update request changes its content | The update is rejected. E-06's stored content is unchanged | BLOCKED – module |
| DM-04 | Entries cannot be deleted | E-06 stored, then a delete request | The delete is rejected. E-06 can still be read by the owner | BLOCKED – module |
| DM-05 | Required fields are validated | A create request missing the title or content | A validation error. Nothing is stored | BLOCKED – module |
| DM-06 | The entry type is recorded | Create E-02 (`letter`*) and E-03 (`legacy_lesson`*) | The stored type matches the input. (*Provisional: the test doesn't check subclass-specific attributes) | BLOCKED – module |

### 6.3 Beneficiaries and access-control policies (BA)

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| BA-01 | Register a beneficiary | OWN-01 registers BEN-04 Maria as daughter | BEN-04 is stored as a registered beneficiary of OWN-01 with that relationship | BLOCKED – module |
| BA-02 | Explicit grant allows access | AS-01, AS-12 | ALLOW at the granted level, and the entry content is returned | BLOCKED – module |
| BA-03 | Deny by default | AS-02 | DENY with a generic response | BLOCKED – module |
| BA-04 | Deny overrides allow | AS-03, **AS-11** (business-tag deny) | DENY with a generic response in both cases | BLOCKED – module |
| BA-05 | A deny is limited to the people it lists | AS-04, AS-12 | ALLOW for the people the deny doesn't list | BLOCKED – module |
| BA-06 | Grant dates are enforced | AS-05 and AS-06, at the reference clock | AS-05 is DENY (grant date in the future). AS-06 is ALLOW (grant date passed) | BLOCKED – module |
| BA-07 | Requesters without a protocol are denied without revealing anything | AS-07, **HS-06**, plus the same request for a non-existent entry ID | All DENY with **identical** responses (status and body) | BLOCKED – module |
| BA-08 | Missed check-ins alone don't release a vault | AS-08 | DENY. VAULT-B stays sealed | BLOCKED – module |
| BA-09 | The letter seal is independent of grants | **HS-03, HS-04, AS-13, AS-14**, each at its own `evaluated_at` | HS-03 is DENY (one second before release). HS-04 is ALLOW full (exactly at release). AS-13 is DENY (the grant date has passed but the letter is still sealed). AS-14 is DENY (no grant after release) | BLOCKED – module |

### 6.4 APL lexer (APL-L)

The concrete APL source text follows the approved grammar (Task 2.01).

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| APL-L-01 | Keywords are recognised | A policy that uses each keyword | Each keyword becomes its own keyword token | BLOCKED – module |
| APL-L-02 | Identifiers and string literals | A policy that names a beneficiary and a quoted tag | They become identifier and string tokens with exact values | BLOCKED – module |
| APL-L-03 | Date literals | A policy containing `2040-05-01` | A single date token with that value | BLOCKED – module |
| APL-L-04 | Invalid characters are reported | A policy containing a character outside the grammar | A lexer error stating the character, line and column | BLOCKED – module |
| APL-L-05 | Whitespace and comments are skipped | A policy with blank lines and comments | No tokens for whitespace or comments, and the token positions are correct | BLOCKED – module |

### 6.5 APL parser and interpreter (APL-P)

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| APL-P-01 | Parse a valid policy | A valid policy equivalent to Maria's permissions (existence, summary on family, deny business, full on the letter after 2040-05-01) | An AST holding the same rules and levels | BLOCKED – module |
| APL-P-02 | Syntax errors are reported with their position | A policy with a missing terminator or bracket | A parse error stating the line and column. No partial policy is accepted | BLOCKED – module |
| APL-P-03 | Unknown beneficiaries are rejected | A policy that references an undeclared beneficiary | A semantic error naming the unknown beneficiary | BLOCKED – module |
| APL-P-04 | The interpreter matches the fixture policies | APL versions of the policies used in HS-01 – HS-06 and AS-01 – AS-08 | Interpreting them gives the same decisions and levels as the scenarios' expected results | BLOCKED – module |
| APL-P-05 | Deny precedence is kept | A policy that allows and denies the same person | The interpreted result denies that person at every level | BLOCKED – module |
| APL-P-06 | Frozen policies cannot be changed | AS-09 | REJECT. E-03's policy is unchanged | BLOCKED – module |

### 6.6 Prolog authorization rules (PL)

The fact structure is still to be designed (Task 2.07). Each test turns the fixture's structured
policy into the facts the approved design uses.

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| PL-01 | Explicit grant allows access | AS-01 | The access query succeeds at the full level | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-02 | No facts means deny | AS-02 | The access query fails (deny) | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-03 | Deny overrides allow | AS-03, **AS-11** | The access query fails | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-04 | A deny is limited to the people it lists | AS-04 | The access query succeeds for BEN-03 | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-05 | Future grant dates deny | AS-05, with the reference clock passed in as a fact | The access query fails | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-06 | Grant dates that have passed allow | AS-06, with the reference clock passed in as a fact | The access query succeeds | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-07 | Unregistered requesters are denied | AS-07 | The access query fails | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-08 | A vault is released only by a verified trigger | AS-08 | The access query fails, and VAULT-B is not treated as released | BLOCKED – module; BLOCKED – SWI-Prolog |
| PL-09 | The letter seal and its boundary | HS-03, HS-04, AS-13, AS-14, with each `evaluated_at` passed in as a fact | The same decisions as BA-09. Dates are compared as real calendar dates and times, and the query fails closed if the time or time zone is missing | BLOCKED – module; BLOCKED – SWI-Prolog |

### 6.7 Immutable entry-processing pipeline (IP)

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| IP-01 | Processing doesn't mutate its input | Run each pipeline function on E-03, then compare with a deep copy | The input is unchanged | BLOCKED – module |
| IP-02 | Processing is deterministic | Run the pipeline twice on E-12 | Both outputs are identical | BLOCKED – module |
| IP-03 | The original content is preserved | Process E-06 (light_fix) | The original content is kept byte for byte, alongside any derived output | BLOCKED – module |
| IP-04 | Derived data is stored separately | Process E-16 | Derived data (for example a summary or tags) is a separate record linked to E-16. E-16 itself is unchanged | BLOCKED – module |
| IP-05 | The pipeline order is fixed | Process E-01 through the full pipeline | The steps run in the documented order, and changing their order isn't possible through configuration | BLOCKED – module |

### 6.8 Append-only records and hash-chain integrity (HC)

> The hash chain provides **tamper evidence, not encryption**. Hashed content is still stored as
> readable text. Chain order is the **append order** (`append_seq`), never `created_at`.

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| HC-01 | The genesis link | Append E-01 (seq 1) to an empty chain | The record's previous-hash equals the documented starting value | BLOCKED – module |
| HC-02 | Each record links to its predecessor in append order | Append seq 1 – 5 (E-01 – E-05) | Each record's previous-hash equals the hash of the record with the previous `append_seq` | BLOCKED – module |
| HC-03 | The chain follows the actual append order, including backdated entries | Append E-01 – E-22 (seq 1 – 22), record their hashes, then append E-23 – E-26 (seq 23 – 26), which have **older** `created_at` values | The chain verifies in `append_seq` order. Each backdated entry is appended at the end and links to the previous record in the sequence. **The stored hashes of records 1 – 22 are unchanged.** Inserting a record at an earlier position, or re-sorting the chain by `created_at`, is rejected. `created_at` keeps each entry's original timestamp and doesn't affect the order | BLOCKED – module |
| HC-04 | Edited content is detected | Chain from HC-03, then E-10's stored content is changed directly | Verification fails and identifies the first invalid record | BLOCKED – module |
| HC-05 | A deleted record is detected | Chain from HC-03, then E-11 is removed directly | Verification fails at the break | BLOCKED – module |
| HC-06 | Reordering is detected | Chain from HC-03, then the records at seq 12 and 13 are swapped | Verification fails | BLOCKED – module |
| HC-07 | A correction is appended, not edited | Chain containing E-06 (seq 6), then E-22 (seq 22, `corrects_entry_id: E-06`) | E-22 is a new record that links to E-06. E-06 is unchanged. The chain still verifies | BLOCKED – module |

### 6.9 AI-assisted writing modes (WM)

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| WM-01 | Verbatim stores the text unchanged | Submit E-01's content in Verbatim mode | The stored content equals the input exactly, and no AI call is made | BLOCKED – module |
| WM-02 | Light Fix suggests without overwriting | Submit E-03's content with a deliberate typo, in Light Fix mode (mocked AI) | A suggestion is returned. The original text is kept unchanged | BLOCKED – module |
| WM-03 | Review gives feedback without rewriting | Submit E-05's content in Review mode (mocked AI) | Feedback is returned. No rewritten entry text is produced or stored | BLOCKED – module |
| WM-04 | Nothing is saved without the owner's acceptance | Light Fix suggestion, then the owner rejects it, then the owner accepts another one | After the rejection only the original is stored. After acceptance the accepted text is stored **and** the original is preserved | BLOCKED – module |
| WM-05 | The mode is recorded | Entries created in each of the three modes | Each stored entry records its writing mode | BLOCKED – module |

### 6.10 Grounded AI Q&A (QA)

| ID | Objective | Input / preconditions | Expected result (specification) | Status |
|---|---|---|---|---|
| QA-01 | Only authorized evidence reaches the model | HS-02, HS-05, AS-10, with a mocked model | The model payload contains only entries the requester may use, at their allowed level. Excluded evidence (for example E-04, E-13, E-17, E-23, E-24) never appears | BLOCKED – module |
| QA-02 | Answers cite entry dates | HS-02 (mocked model) | Each statement in the summary cites the date of the entry it comes from | BLOCKED – module |
| QA-03 | Insufficient evidence is reported | A question that no authorized entry answers | The answer says no authorized entries were found, without guessing | BLOCKED – module |
| QA-04 | No invented memories | A question about an event in none of the authorized entries | The answer doesn't describe the event as a memory, and every claim it makes points to cited evidence | BLOCKED – module |
| QA-05 | No authorization or an explicit deny gives an identical neutral reply | HS-05 and HS-06, AS-10, and AS-10 repeated with E-04 and E-17 absent | All replies are neutral and identical. None confirms or denies that restricted entries exist | BLOCKED – module |
| QA-06 | Unauthorized requesters cause no model call | HS-06 (REQ-X) | Denied with a neutral response. The mocked model is never called | BLOCKED – module |
| QA-07 | An unreleased vault causes no model call | BEN-01 asks about VAULT-B | Denied. The mocked model is never called | BLOCKED – module |
| QA-08 | Live provider smoke test (opt-in) | Marker `ai_smoke`, a set `GROQ_API_KEY`, fictional entries only | The API is reachable, the model ID is accepted, and the answer cites a date. Skipped when no key is set | BLOCKED – module |
| QA-09 | An existence-level answer gives only existence and a count | HS-01 (mocked model) | The reply confirms that entries exist and states the count **2**. It contains no content, titles, dates or quotes from E-25 or E-26. E-23 and E-24 are not counted | BLOCKED – module |
| QA-10 | A summary-level answer never exposes original text | HS-02 and AS-15 (mocked model) | Only summaries are sent and returned, with date citations. The request to quote is refused. Citations and source previews contain no original text | BLOCKED – module |

## 7. Traceability

### 7.1 Kaneo acceptance criteria
| Criterion | Where it is covered |
|---|---|
| AC-1 Parser, access rules, entry pipeline, hash chain, writing modes, AI answers | APL-L, APL-P; BA, PL; IP; HC; WM; QA |
| AC-2 No real personal data | All fixtures; TD-04 (`fictional` marker); QA checklist in §10 |
| AC-3 Dates, family and business tags, one letter with a release date | `fictional_entries.json`; TD-04 |
| AC-4 Access test table template with the six handout scenarios | §5.3 – §5.4; TD-04 |
| AC-5 Stored in the repository and linked in Kaneo | `tests/`; QA lead's Kaneo link (§10) |

### 7.2 Handout scenarios
| Scenario | Test IDs |
|---|---|
| HS-01 Existence and count | QA-09, APL-P-04 |
| HS-02 Family summary with date citations | QA-01, QA-02, QA-10, APL-P-04 |
| HS-03 Letter before 2040-05-01 is denied | BA-09, PL-09, APL-P-04 |
| HS-04 Letter on or after 2040-05-01 is allowed verbatim | BA-09, PL-09, APL-P-04 |
| HS-05 Business question gets a neutral reply | QA-01, QA-05, APL-P-04 |
| HS-06 No protocol gets the same neutral reply | BA-07, QA-05, QA-06, APL-P-04 |

### 7.3 Security requirements
From the *Security Requirements* in `CLAUDE.md`:

| Security requirement | Test IDs |
|---|---|
| Deny access by default | BA-03, PL-02, BA-09 (AS-14) |
| Explicit deny rules override allow rules | BA-04, BA-05, PL-03, PL-04, APL-P-05 |
| Enforce release dates and frozen legacy policies | BA-06, BA-09, PL-05, PL-06, PL-09, APL-P-06 |
| Verify release triggers; missed check-ins alone are insufficient | BA-08, PL-08, QA-07 |
| Preserve original diary content | DM-03, DM-04, IP-03, IP-04, HC-03, HC-07, WM-02, WM-03, WM-04 |
| Authorize entry access before retrieval | BA-02 – BA-09, QA-01, QA-06 |
| Unauthorized entries never reach the AI model | QA-01, QA-06, QA-07, QA-10 |
| AI answers use authorized evidence and cite entry dates | QA-01, QA-02, QA-10 |
| Never invent memories or disclose restricted entry existence | BA-07, QA-03, QA-04, QA-05, QA-09 |
| Use fictional data for development and testing | TD-04, plus every fixture |
| Never commit secrets, tokens, API keys or real diary records | Process control: the QA review checklist (§10) |
| A hash chain is tamper evidence, not encryption | HC-01 – HC-07, and the note in §6.8 |

## 8. Entry and exit criteria

**Entry, per area:** the module is implemented on a branch; its design assumptions from §3 are
confirmed or updated; the fixtures are valid (TD-01 to TD-04 pass); for PL tests, SWI-Prolog is
available and verified safe.

**Exit, per area:** every case in the area has been run. Every security-critical case passes:
BA, PL, HC, QA-01, QA-05, QA-06, QA-07, QA-09 and QA-10. Any failure has a linked issue. Results
are recorded in §11 with the date and commit.

## 9. Risks and blockers

| Risk / blocker | Impact | Mitigation |
|---|---|---|
| The UML isn't final (Task 2.02 postponed) | Entry subclasses and their attributes may change | Treat the subclasses as provisional. Tests avoid subclass-specific attributes |
| The APL grammar isn't approved (Task 2.01 V3 is a draft) | APL test inputs may change | The tests specify behaviour now. Inputs follow the approved grammar |
| SWI-Prolog is unavailable (antivirus quarantine pending false-positive review) | PL-01 to PL-09 can't run | Keep them blocked. Don't bypass antivirus. Re-plan once the executable is cleared |
| The AI model hasn't been tested yet | QA-08 is unverified, and how well answers are grounded is unknown | Mocked-model tests for QA-01 to QA-07, QA-09 and QA-10. Live test kept opt-in |
| The disclosure rules and boundary time zone aren't confirmed | HS-01, HS-03, HS-04, QA-05 and QA-09 expectations could change | Listed in §3 for team confirmation |
| Fixture expectations drift from the final design | Tests could encode the wrong rules | The QA lead reviews the scenarios. The fixtures are versioned (`schema_version`) |

## 10. QA review and sign-off

**Review checklist for the QA lead:**
- [ ] AC-1 to AC-4 (§2) checked against the Kaneo Task 1.07 card
- [ ] HS-01 to HS-06 match the handout. Check by applying the rules by hand: HS-01's count of 2 and HS-02's evidence list
- [ ] AS-11 really tests a business-tag deny (Maria has a summary grant and a deny on E-23)
- [ ] The release-boundary times in HS-03 and HS-04 and the +08:00 time zone are confirmed
- [ ] The design assumptions (§3) are confirmed or corrected: disclosure rules, letter seal, chain order
- [ ] Open points decided: E-08 keeps a grant date (not a letter seal); 26 entries is acceptable for "about 20"
- [ ] All fixture data is fictional: no real people, team members, contacts, addresses or secrets
- [ ] Every test case has an ID, objective, input/preconditions, expected result and status
- [ ] Expected results read as specifications. No status claims a result for an unbuilt module
- [ ] The traceability tables (§7) cover every criterion, handout scenario and security requirement
- [ ] The TD tests' output was checked (§11)
- [ ] **AC-5:** links to PR #2, `tests/test-plan.md` and `tests/fixtures/` added to the Kaneo 1.07 card

| Role | Name | Decision | Date | Plan version |
|---|---|---|---|---|
| QA lead | *Not recorded* | *Pending* | *Pending* | 0.2 |

## 11. Execution log

Record only tests that were actually run.

| Date | Branch / commit | Command | Tests run | Result |
|---|---|---|---|---|
| 2026-11-28 | `docs/1.07-test-plan`, base `be510ae`, plan v0.1 not yet committed | `python -m pytest` (from `backend/`) | TD-01 to TD-04 (12 items) and TD-05 (the existing 21 tests) | 33 passed, 0 failed. Run before review |
| 2026-11-29 | `docs/1.07-test-plan` at `6fc1f4c`, with the v0.2 QA corrections not yet committed | `python -m pytest` (from `backend/`) | TD-01 to TD-04 (20 items) and TD-05 (the existing 21 tests) | 41 passed, 0 failed. Run before QA re-review |

The cases in §6.2 to §6.10 (62 cases) have **not been run**. Their modules are not implemented.
