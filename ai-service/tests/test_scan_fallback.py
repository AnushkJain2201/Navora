"""Tests for the photo-only scan fallback.

Put this file in ai-service/tests/ (next to your other tests).
No real OpenAI calls are made: the three helpers are replaced with fakes.
"""
from app import nodes
from app.models import IdentifiedLandmark, LandmarkCandidate, PhotoLandmarkGuess, ScanIdentifyRequest


def _request(with_candidates: bool) -> ScanIdentifyRequest:
    candidates = (
        [LandmarkCandidate(id="gps-1", name="Amber Fort", category="Fort", description="A fort in Jaipur")]
        if with_candidates
        else []
    )
    return ScanIdentifyRequest(image_base64="abc", candidates=candidates)


def _matched(landmark_id: str, name: str) -> IdentifiedLandmark:
    return IdentifiedLandmark(
        matched=True, landmark_id=landmark_id, landmark_name=name, confidence_reason="ok"
    )


def _unmatched() -> IdentifiedLandmark:
    return IdentifiedLandmark(matched=False, confidence_reason="no", generated_context="general text")


def _giza_row() -> dict:
    return {"id": "giza-1", "name": "Pyramids of Giza", "category": "Monument",
            "country": "Egypt", "description": "Pyramids near Cairo", "distance": 0.2}


def test_gps_match_does_not_use_fallback(monkeypatch):
    monkeypatch.setattr(nodes, "identify_landmark", lambda req, source="location": _matched("gps-1", "Amber Fort"))

    def boom(*args, **kwargs):
        raise AssertionError("fallback must not run when GPS already matched")

    monkeypatch.setattr(nodes, "guess_landmark_from_photo", boom)

    result = nodes.identify_with_fallback(_request(with_candidates=True))
    assert result.matched and result.landmark_id == "gps-1"


def test_no_nearby_landmarks_matches_from_photo(monkeypatch):
    monkeypatch.setattr(
        nodes, "guess_landmark_from_photo",
        lambda img: PhotoLandmarkGuess(landmark_name="Pyramids of Giza", country="Egypt", confidence="high"),
    )
    monkeypatch.setattr(nodes, "retrieve_relevant_landmarks", lambda q, top_k=5: [_giza_row()])
    seen = {}

    def fake_identify(req, source="location"):
        seen["source"] = source
        seen["candidate_ids"] = [c.id for c in req.candidates]
        return _matched("giza-1", "Pyramids of Giza")

    monkeypatch.setattr(nodes, "identify_landmark", fake_identify)

    result = nodes.identify_with_fallback(_request(with_candidates=False))
    assert result.matched and result.landmark_id == "giza-1"
    assert seen["source"] == "photo"
    assert seen["candidate_ids"] == ["giza-1"]


def test_low_confidence_guess_stays_unmatched(monkeypatch):
    monkeypatch.setattr(
        nodes, "guess_landmark_from_photo",
        lambda img: PhotoLandmarkGuess(landmark_name=None, country=None, confidence="low"),
    )

    def boom(*args, **kwargs):
        raise AssertionError("database must not be searched for a low-confidence guess")

    monkeypatch.setattr(nodes, "retrieve_relevant_landmarks", boom)

    result = nodes.identify_with_fallback(_request(with_candidates=False))
    assert not result.matched


def test_unmatched_photo_result_keeps_earlier_gps_text(monkeypatch):
    calls = {"n": 0}

    def fake_identify(req, source="location"):
        calls["n"] += 1
        return _unmatched()

    monkeypatch.setattr(nodes, "identify_landmark", fake_identify)
    monkeypatch.setattr(
        nodes, "guess_landmark_from_photo",
        lambda img: PhotoLandmarkGuess(landmark_name="Eiffel Tower", country="France", confidence="high"),
    )
    monkeypatch.setattr(nodes, "retrieve_relevant_landmarks", lambda q, top_k=5: [_giza_row()])

    result = nodes.identify_with_fallback(_request(with_candidates=True))
    assert not result.matched
    assert result.generated_context == "general text"
    assert calls["n"] == 2  # one GPS attempt and one photo attempt


def test_fallback_errors_do_not_break_the_scan(monkeypatch):
    def boom(img):
        raise RuntimeError("OpenAI down")

    monkeypatch.setattr(nodes, "guess_landmark_from_photo", boom)

    result = nodes.identify_with_fallback(_request(with_candidates=False))
    assert not result.matched


def test_recognised_but_not_in_database_keeps_the_name(monkeypatch):
    monkeypatch.setattr(
        nodes, "guess_landmark_from_photo",
        lambda img: PhotoLandmarkGuess(landmark_name="Taj Mahal", country="India", confidence="high"),
    )
    monkeypatch.setattr(nodes, "retrieve_relevant_landmarks", lambda q, top_k=5: [_giza_row()])
    monkeypatch.setattr(nodes, "identify_landmark", lambda req, source="location": _unmatched())

    result = nodes.identify_with_fallback(_request(with_candidates=False))
    assert not result.matched
    assert result.landmark_name == "Taj Mahal"
    assert result.generated_context == "general text"
