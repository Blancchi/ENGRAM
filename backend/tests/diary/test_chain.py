"""Tests for the pure hash-chain functions (Kaneo Task 2.05; test plan HC-01 to HC-06).

All entry text is fictional.
"""

import dataclasses
import hashlib
import unicodedata

import pytest

from app.diary.chain import (
    GENESIS_HASH,
    ChainRecord,
    Checkpoint,
    canonical_payload,
    compute_entry_hash,
    make_record,
    next_record,
    verify_chain,
)

FICTIONAL_TEXTS = (
    ("Planting calamansi seedlings", "We planted six calamansi seedlings along the back fence."),
    ("Anniversary letter", "Thank you for every early jeepney ride to the market."),
    ("Cooking the family adobo", "Brown the chicken first, then add vinegar."),
    ("Independence Day parade", "Bayani waved a small flag the whole time."),
    ("Learning the ukulele", "My fingers hurt after ten minutes."),
)


def build_chain(count: int = 5) -> tuple[ChainRecord, ...]:
    records: list[ChainRecord] = []
    for index in range(count):
        title, content = FICTIONAL_TEXTS[index % len(FICTIONAL_TEXTS)]
        records.append(
            next_record(
                records[-1] if records else None,
                created_at=f"2024-0{index % 9 + 1}-01T08:00:00+08:00",
                appended_at=f"2026-12-10T0{index % 10}:00:00+00:00",
                title=title,
                content=content,
                writing_mode="verbatim",
            )
        )
    return tuple(records)


def rehash(record: ChainRecord, **changes: object) -> ChainRecord:
    """Return a copy with ``changes`` applied and its hash recomputed (a forger's move)."""
    changed = dataclasses.replace(record, **changes)
    return dataclasses.replace(changed, entry_hash=make_record(
        append_seq=changed.append_seq, created_at=changed.created_at,
        appended_at=changed.appended_at, title=changed.title, content=changed.content,
        writing_mode=changed.writing_mode, prev_hash=changed.prev_hash,
    ).entry_hash)


# --- building a chain (HC-01 to HC-03) ---------------------------------------------------


def test_hc01_first_record_links_to_genesis() -> None:
    first = build_chain(1)[0]

    assert first.append_seq == 1
    assert first.prev_hash == GENESIS_HASH == "0" * 64


def test_hc02_each_record_links_to_the_previous_one() -> None:
    chain = build_chain(5)

    for previous, current in zip(chain, chain[1:]):
        assert current.prev_hash == previous.entry_hash
        assert current.append_seq == previous.append_seq + 1


def test_hc03_clean_chain_is_valid_and_reports_its_tip() -> None:
    chain = build_chain(5)

    result = verify_chain(chain)

    assert result.valid
    assert result.checked == 5
    assert (result.first_invalid_seq, result.reason) == (None, None)
    assert (result.tip_seq, result.tip_hash) == (5, chain[-1].entry_hash)
    assert not result.checkpoint_checked


def test_hc03_appending_keeps_earlier_hashes_unchanged() -> None:
    chain = build_chain(3)
    before = [r.entry_hash for r in chain]

    extended = chain + (next_record(chain[-1], created_at="2026-01-01T00:05:00+08:00",
                                    appended_at="2026-12-10T09:00:00+00:00",
                                    title="New Year fireworks", content="We sealed resolutions in a jar.",
                                    writing_mode="verbatim"),)

    assert [r.entry_hash for r in extended[:3]] == before
    assert verify_chain(extended).valid


def test_hc03_backdated_created_at_does_not_affect_order() -> None:
    chain = build_chain(2)
    backdated = next_record(chain[-1], created_at="2020-01-01T00:00:00+08:00",
                            appended_at="2026-12-10T09:00:00+00:00",
                            title="Old memory", content="Written down years later.",
                            writing_mode="verbatim")

    assert backdated.append_seq == 3
    assert verify_chain(chain + (backdated,)).valid


# --- tampering (HC-04 to HC-06) ------------------------------------------------------------


def test_hc04_edited_content_is_detected_at_that_record() -> None:
    chain = list(build_chain(5))
    chain[2] = dataclasses.replace(chain[2], content="Edited after the fact.")

    result = verify_chain(chain)

    assert (result.valid, result.first_invalid_seq, result.reason) == (False, 3, "hash_mismatch")
    assert result.checked == 2
    assert result.tip_seq is None


@pytest.mark.parametrize("field", ["title", "created_at", "appended_at", "writing_mode"])
def test_hc04_edited_metadata_is_detected(field: str) -> None:
    chain = list(build_chain(3))
    chain[1] = dataclasses.replace(chain[1], **{field: "tampered"})

    result = verify_chain(chain)

    assert (result.valid, result.first_invalid_seq, result.reason) == (False, 2, "hash_mismatch")


def test_forged_entry_hash_is_detected() -> None:
    chain = list(build_chain(3))
    chain[1] = dataclasses.replace(chain[1], entry_hash="f" * 64)

    assert verify_chain(chain).reason == "hash_mismatch"


def test_forged_prev_hash_with_recomputed_hash_breaks_the_link() -> None:
    chain = list(build_chain(3))
    chain[1] = rehash(chain[1], prev_hash="a" * 64)

    result = verify_chain(chain)

    assert (result.first_invalid_seq, result.reason) == (2, "broken_link")


def test_first_record_with_wrong_genesis_is_detected() -> None:
    chain = list(build_chain(2))
    chain[0] = rehash(chain[0], prev_hash="b" * 64)

    result = verify_chain(chain)

    assert (result.first_invalid_seq, result.reason) == (1, "genesis_mismatch")


def test_rehashed_middle_record_is_detected_at_the_next_record() -> None:
    chain = list(build_chain(4))
    chain[1] = rehash(chain[1], content="Quietly rewritten.")

    result = verify_chain(chain)

    assert (result.first_invalid_seq, result.reason) == (3, "broken_link")


@pytest.mark.parametrize(("deleted_index", "first_invalid"), [(0, 2), (2, 4)])
def test_hc05_deleted_first_or_middle_record_is_detected(deleted_index: int, first_invalid: int) -> None:
    chain = list(build_chain(5))
    del chain[deleted_index]

    result = verify_chain(chain)

    assert (result.valid, result.first_invalid_seq, result.reason) == (
        False, first_invalid, "sequence_mismatch"
    )


def test_hc06_swapped_records_are_detected() -> None:
    chain = list(build_chain(5))
    chain[1], chain[2] = chain[2], chain[1]

    result = verify_chain(chain)

    assert (result.valid, result.first_invalid_seq, result.reason) == (False, 3, "sequence_mismatch")


def test_duplicated_record_is_detected() -> None:
    chain = list(build_chain(3))
    chain.insert(2, chain[1])

    assert verify_chain(chain).reason == "sequence_mismatch"


# --- truncation, tail rewrite and checkpoints ---------------------------------------------


def test_deleted_last_record_is_not_detected_without_a_checkpoint() -> None:
    """Documents the limitation: a truncated chain is still internally consistent."""
    truncated = build_chain(5)[:-1]

    result = verify_chain(truncated)

    assert result.valid
    assert result.tip_seq == 4


def test_deleted_last_record_is_detected_with_a_checkpoint() -> None:
    chain = build_chain(5)
    checkpoint = Checkpoint(seq=5, entry_hash=chain[-1].entry_hash)

    result = verify_chain(chain[:-1], checkpoint)

    assert (result.valid, result.first_invalid_seq, result.reason) == (False, 5, "checkpoint_mismatch")
    assert result.checkpoint_checked


def test_rewritten_tail_is_only_detected_with_a_checkpoint() -> None:
    chain = list(build_chain(4))
    checkpoint = Checkpoint(seq=4, entry_hash=chain[-1].entry_hash)
    chain[2] = rehash(chain[2], content="Rewritten by someone with database access.")
    chain[3] = rehash(chain[3], prev_hash=chain[2].entry_hash)

    assert verify_chain(chain).valid  # limitation: internally consistent
    assert verify_chain(chain, checkpoint).reason == "checkpoint_mismatch"


def test_checkpoint_matching_the_chain_is_valid() -> None:
    chain = build_chain(5)

    result = verify_chain(chain, Checkpoint(seq=3, entry_hash=chain[2].entry_hash))

    assert result.valid
    assert result.checkpoint_checked
    assert result.tip_seq == 5


def test_checkpoint_with_a_different_hash_is_detected() -> None:
    chain = build_chain(3)

    result = verify_chain(chain, Checkpoint(seq=2, entry_hash="c" * 64))

    assert (result.valid, result.first_invalid_seq, result.reason) == (False, 2, "checkpoint_mismatch")


def test_checkpoint_beyond_the_chain_is_detected() -> None:
    chain = build_chain(3)

    result = verify_chain(chain, Checkpoint(seq=9, entry_hash="e" * 64))

    assert (result.valid, result.first_invalid_seq, result.reason) == (False, 9, "checkpoint_mismatch")


@pytest.mark.parametrize("seq", [0, -1, True, False, 1.5, "1", None])
def test_checkpoint_rejects_malformed_sequence_numbers(seq: object) -> None:
    with pytest.raises(ValueError):
        Checkpoint(seq=seq, entry_hash="a" * 64)  # type: ignore[arg-type]


@pytest.mark.parametrize(
    "entry_hash", ["", "a" * 63, "a" * 65, "A" * 64, "g" * 64, " " + "a" * 63, None, 123]
)
def test_checkpoint_rejects_malformed_hashes(entry_hash: object) -> None:
    with pytest.raises(ValueError):
        Checkpoint(seq=1, entry_hash=entry_hash)  # type: ignore[arg-type]


def test_verify_rejects_a_checkpoint_of_the_wrong_type() -> None:
    with pytest.raises(TypeError):
        verify_chain(build_chain(1), (1, "a" * 64))  # type: ignore[arg-type]


# --- empty chain -----------------------------------------------------------------------------


def test_empty_chain_is_valid_with_no_tip() -> None:
    result = verify_chain(())

    assert result.valid
    assert result.checked == 0
    assert (result.tip_seq, result.tip_hash) == (None, None)


def test_empty_chain_fails_a_checkpoint() -> None:
    result = verify_chain((), Checkpoint(seq=1, entry_hash="d" * 64))

    assert (result.valid, result.reason) == (False, "checkpoint_mismatch")


# --- hashing --------------------------------------------------------------------------------


def test_hash_is_sha256_of_canonical_utf8_json() -> None:
    fields = dict(append_seq=1, created_at="2024-01-03T07:15:00+08:00",
                  appended_at="2026-12-10T00:00:00+00:00", title="Café",
                  content="Line one\r\nLine two", writing_mode="verbatim", prev_hash=GENESIS_HASH)
    expected_json = (
        '{"append_seq":1,"appended_at":"2026-12-10T00:00:00+00:00",'
        '"content":"Line one\\r\\nLine two","created_at":"2024-01-03T07:15:00+08:00",'
        f'"prev_hash":"{GENESIS_HASH}","title":"Café","writing_mode":"verbatim"}}'
    )

    assert canonical_payload(**fields) == expected_json.encode("utf-8")
    assert compute_entry_hash(**fields) == hashlib.sha256(expected_json.encode("utf-8")).hexdigest()


def test_hash_matches_fixed_known_values() -> None:
    """Pins the exact hashes so any change to the canonical format is caught.

    The first value was also checked independently with .NET SHA-256.
    """
    single = compute_entry_hash(
        append_seq=1, created_at="2024-01-03T07:15:00+08:00",
        appended_at="2026-12-10T00:00:00+00:00", title="Café",
        content="Line one\r\nLine two", writing_mode="verbatim", prev_hash=GENESIS_HASH,
    )
    first = next_record(None, created_at="2024-01-03T07:15:00+08:00",
                        appended_at="2026-12-10T00:00:00+00:00",
                        title="Planting calamansi seedlings",
                        content="We planted six calamansi seedlings along the back fence.",
                        writing_mode="verbatim")
    second = next_record(first, created_at="2024-02-14T21:40:00+08:00",
                         appended_at="2026-12-10T00:01:00+00:00", title="Anniversary letter",
                         content="Thank you for every early jeepney ride to the market.",
                         writing_mode="review")

    assert single == "dd899a0180a676d51b7fd3ef591952841fe98b833273a905372ce3255cba1dd9"
    assert first.entry_hash == "2e54832e526e33df6b2122c0e4f832c8a4e1a396b498e747aa0cdcc53f7d192d"
    assert second.entry_hash == "454ac72fc4088c693dd5e3e47639177e12b645dc2ed5006a48c83cfb9ff1ca03"
    assert second.prev_hash == first.entry_hash


def test_hash_is_deterministic() -> None:
    assert [r.entry_hash for r in build_chain(5)] == [r.entry_hash for r in build_chain(5)]


@pytest.mark.parametrize(
    "field", ["append_seq", "created_at", "appended_at", "title", "content", "writing_mode", "prev_hash"]
)
def test_hash_depends_on_every_field(field: str) -> None:
    base = dict(append_seq=1, created_at="c", appended_at="a", title="t", content="x",
                writing_mode="verbatim", prev_hash=GENESIS_HASH)
    changed = {**base, field: 2 if field == "append_seq" else f"{base[field]}!"}

    assert compute_entry_hash(**base) != compute_entry_hash(**changed)


def test_unicode_and_crlf_content_is_kept_exactly_and_hashed_distinctly() -> None:
    nfd = unicodedata.normalize("NFD", "Café")
    content = f"{nfd} visit\r\n\r\n  two  spaces  \U0001F33A"

    record = make_record(append_seq=1, created_at="c", appended_at="a", title="t",
                         content=content, writing_mode="verbatim", prev_hash=GENESIS_HASH)
    nfc_record = make_record(append_seq=1, created_at="c", appended_at="a", title="t",
                             content=unicodedata.normalize("NFC", content),
                             writing_mode="verbatim", prev_hash=GENESIS_HASH)
    lf_record = make_record(append_seq=1, created_at="c", appended_at="a", title="t",
                            content=content.replace("\r\n", "\n"),
                            writing_mode="verbatim", prev_hash=GENESIS_HASH)

    assert record.content == content
    assert len({record.entry_hash, nfc_record.entry_hash, lf_record.entry_hash}) == 3
    assert verify_chain((record,)).valid


# --- immutability and validation ------------------------------------------------------------


def test_records_and_results_are_immutable() -> None:
    record = build_chain(1)[0]
    result = verify_chain((record,))

    with pytest.raises(dataclasses.FrozenInstanceError):
        record.content = "changed"  # type: ignore[misc]
    with pytest.raises(dataclasses.FrozenInstanceError):
        result.valid = False  # type: ignore[misc]


def test_verify_does_not_modify_its_input() -> None:
    chain = list(build_chain(3))
    snapshot = list(chain)

    verify_chain(chain, Checkpoint(seq=2, entry_hash=chain[1].entry_hash))

    assert chain == snapshot


@pytest.mark.parametrize("seq", [0, -1, True, 1.5, "1"])
def test_make_record_rejects_invalid_sequence_numbers(seq: object) -> None:
    with pytest.raises(ValueError):
        make_record(append_seq=seq, created_at="c", appended_at="a", title="t",  # type: ignore[arg-type]
                    content="x", writing_mode="verbatim", prev_hash=GENESIS_HASH)


def test_make_record_rejects_non_string_fields() -> None:
    with pytest.raises(TypeError):
        make_record(append_seq=1, created_at="c", appended_at="a", title="t",
                    content=None, writing_mode="verbatim", prev_hash=GENESIS_HASH)  # type: ignore[arg-type]


def test_verify_rejects_non_record_values() -> None:
    with pytest.raises(TypeError):
        verify_chain([{"append_seq": 1}])  # type: ignore[list-item]
