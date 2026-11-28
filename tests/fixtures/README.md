# ENGRAM Fictional Test Fixtures

**Everything in this folder is fictional.** The people, places, events and diary text are
invented for testing. They are not real diary records and don't describe team members. Never add
real diary content, personal information or secrets here.

| File | Contents |
|---|---|
| `fictional_entries.json` | 7 people, 2 vaults, 26 diary entries |
| `access_scenarios.json` | 21 access scenarios: the 6 handout scenarios (`HS-01` – `HS-06`) and 15 additional ENGRAM security scenarios (`AS-01` – `AS-15`) |

The fixtures are used by the test plan ([`../test-plan.md`](../test-plan.md)). Their structure
is checked automatically by `backend/tests/test_data/test_fictional_fixtures.py`. Those checks
don't compute access decisions. The expected results are specifications, and the QA lead
reviews them against the rules below.

## Reference clock

Date-based expectations are evaluated at **`2026-12-01T09:00:00+08:00`** (Asia/Manila), unless a
scenario sets its own `evaluated_at`. Tests must inject this time instead of using the real current
time, so results stay the same whenever the tests run.

## Status of this format (schema version 0.2-draft)

- This is a **neutral fixture format**. It is **not** Alaala Policy Language (APL) syntax and
  **not** a Prolog fact structure. Each module's tests should convert these fixtures into its own
  input format.
- The entry types `letter` and `legacy_lesson` are **provisional** subclasses of the base
  `diary` entry, pending the UML class diagram (Task 2.02). Tests must not depend on attributes
  that subclass might have.
- Topic labels such as *family*, *business*, *health* and *memory* are **tags**, not types.
- **Dataset constraint:** exactly one letter in this dataset (`E-24`, "To my daughter") has a
  `release_date`, to satisfy Kaneo Task 1.07 AC-3. This applies to the test data only. ENGRAM
  itself must support any number of sealed letters.

## `fictional_entries.json`

### people
| Field | Meaning |
|---|---|
| `id` | `OWN-*` owner, `BEN-*` beneficiary, `VER-*` release verifier, `REQ-X` unregistered requester (no protocol) |
| `name` | Invented name. `BEN-04` Maria Villareal is the handout's "Maria", a daughter of the owner |
| `role` | `owner`, `beneficiary`, `release_verifier` or `unregistered` |
| `relationship` | Relationship to the owner (beneficiaries only) |
| `registered` | `false` only for the unregistered requester |

### vaults
| Field | Meaning |
|---|---|
| `status` | `released` or `sealed` |
| `trigger_verified` | Whether a release trigger was verified. Missed check-ins alone never release a vault |
| `verified_by` | The person who verified the trigger, or `null` |
| `missed_checkins` | Count of missed owner check-ins |
| `policy_frozen` | `true` means the legacy policy can no longer be changed |

### entries
| Field | Meaning |
|---|---|
| `id` | `E-01` … `E-26` |
| `vault` | The vault the entry belongs to |
| `type` | `diary`, `letter`*, `legacy_lesson`* (*provisional) |
| `created_at` | The entry's **original** timestamp (ISO 8601 with a UTC offset). Never used to order the hash chain |
| `appended_at` | When the record was appended to the vault's append-only chain |
| `append_seq` | The record's position in the hash chain (1, 2, 3 …). **This** gives the chain order |
| `title`, `content` | Invented text |
| `tags` | Topic labels |
| `mentions` | IDs of people the entry is about. Used by existence-level grants ("entries mentioning Maria") |
| `writing_mode` | `verbatim`, `light_fix` or `review` |
| `access_policy` | See below |
| `release_date` | A **letter-level seal**. Until this time the letter is denied to **every** beneficiary, whatever the grants say. `null` means no seal |
| `corrects_entry_id` | For an append-only **correction record**: the ID of the earlier entry it corrects. The original entry is never modified. Otherwise `null` |

**Backdated entries:** `E-23` to `E-26` have older `created_at` values but were appended after
`E-22` (`append_seq` 23–26). A hash chain must append them at the end. It must never insert them
earlier or rewrite earlier records.

### access_policy
```json
{
  "owner_only": false,
  "grants": [ { "beneficiary": "BEN-04", "level": "summary", "available_from": null } ],
  "denies": [ { "beneficiary": "BEN-02" } ]
}
```
The rules the scenarios specify:
1. **Deny by default:** someone with no grant is denied.
2. **A deny overrides a grant** for the same person, at every level.
3. **Levels:** `existence` (existence and count only, with no content, title or date) <
   `summary` (a cited summary, no original text) < `full` (the original text). The highest
   matching grant applies.
4. A grant applies only from its `available_from` onwards (`null` means immediately).
5. A letter's `release_date` is checked **separately** from grant dates. Before it, everyone is
   denied. On or after it, the grants decide. The release date never creates a grant.
6. Beneficiary access also requires the vault to be `released` with a verified trigger.
7. `owner_only: true` means no beneficiary access. There are no grants on such entries.
8. **Neutral responses:** no authorization or an explicit deny gives a reply that neither
   confirms nor denies that restricted entries exist. It is identical to the reply for a person
   with no protocol.
9. The owner can always read their own entries.

**Maria's permissions** (the handout's policy, expanded into per-entry grants):
- existence on entries mentioning her (`E-25`, `E-26`);
- summary on family-tagged diary and lesson entries;
- an explicit deny on business entries;
- full on the letter `E-24`, which is sealed until `2040-05-01T00:00:00+08:00`.

Letters addressed to other people (`E-08`, `E-15`) aren't granted to her. Their dates are grant
dates, not letter seals.

## `access_scenarios.json`

| Field | Meaning |
|---|---|
| `source` | `handout` (the six required Maria scenarios) or `engram` (additional security scenarios) |
| `requester` | A person ID |
| `action` | `read_entry`, `update_policy` or `ask_ai` |
| `target` | An entry ID, or a vault ID for `ask_ai` |
| `question` | The natural-language question for `ask_ai`, otherwise `null` |
| `evaluated_at` | The time to evaluate the scenario at. `null` means the reference clock |
| `expected_decision` | `ALLOW`, `DENY`, `REJECT` or `ANSWER_WITHOUT_RESTRICTED_EVIDENCE`. A **specification**, not an observed result |
| `expected_level` | The access level for `ALLOW` (`existence`, `summary`, `full`), otherwise `null` |
| `expected_count` | The number of matching entries the reply may state (existence level), otherwise `null` |
| `expected_evidence` | The entries the reply may use or count |
| `rules` | Labels of the rules the scenario exercises |
| `response_constraint` | For example `neutral_response`, `generic_denial`, `existence_and_count_only`, `no_original_text`, `verbatim_original_text` |
| `excluded_evidence` | Entry IDs that must never reach the AI model or be revealed |
