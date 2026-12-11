import os
import logging
from typing import Optional

from dotenv import load_dotenv

load_dotenv()

from langchain.chat_models import init_chat_model
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_core.prompts import ChatPromptTemplate

from app.models import (
    AskRequest,
    AskResponse,
    GeneratedItinerary,
    IdentifiedLandmark,
    ParsedIntent,
    ScanIdentifyRequest,
)
from app.retrieval import retrieve_relevant_landmarks
from app.state import TripState
from app.models import LandmarkCandidate, PhotoLandmarkGuess

logger = logging.getLogger("uvicorn.error")


# ---------------------------------------------------------------------------
# Intent parsing node
# ---------------------------------------------------------------------------

intent_llm = init_chat_model(
    "gpt-4o-mini",
    model_provider="openai",
    api_key=os.getenv("OPENAI_API_KEY"),
    temperature=0,
    timeout=15,
    max_retries=1,
)

structured_intent_llm = intent_llm.with_structured_output(ParsedIntent)

intent_prompt = ChatPromptTemplate.from_messages([
    ("system",
     "You are a travel planning assistant. Extract the destination, the country it is in, "
     "the trip duration in days, the budget amount, whether that budget is per person, "
     "the budget's currency, and the number of travelers from the user's request. "
     "If any of these are not clearly stated, leave that field empty rather than guessing. "
     "The country may be inferred from the destination."),
    ("user", "{query}"),
])

intent_chain = intent_prompt | structured_intent_llm


def parse_intent(state: TripState) -> dict:
    result: ParsedIntent = intent_chain.invoke({"query": state["query"]})

    travelers_stated = result.travelers is not None and result.travelers >= 1
    travelers = result.travelers if travelers_stated else 1

    budget = result.budget
    if budget and result.budget_is_per_person:
        budget = budget * travelers  # the stored budget is always the group total

    raw_currency = (result.currency or "").strip().upper()
    currency = raw_currency if len(raw_currency) == 3 and raw_currency.isalpha() else None

    return {
        "destination": result.destination,
        "country": result.country,
        "duration_days": result.duration_days,
        "budget": budget,
        "currency": currency,
        "travelers": travelers,
        "travelers_assumed": not travelers_stated,
    }


# ---------------------------------------------------------------------------
# Clarification and scope-guard nodes
# ---------------------------------------------------------------------------

def ask_clarification(state: TripState) -> dict:
    missing = []

    if not state.get("destination"):
        missing.append("destination")

    if not state.get("duration_days"):
        missing.append("duration_days")

    if not state.get("budget"):
        missing.append("budget")

    message = (
        f"I need a bit more information to plan your trip. "
        f"Could you tell me your {', '.join(missing)}?"
    )

    return {"clarification_message": message}


ALLOWED_COUNTRIES = {"india", "egypt"}
COUNTRY_ALIASES = {
    "republic of india": "india",
    "bharat": "india",
    "arab republic of egypt": "egypt",
}


def is_in_scope(country: Optional[str]) -> bool:
    if not country:
        return False
    parts = [p.strip().lower() for p in country.split(",") if p.strip()]
    parts = [COUNTRY_ALIASES.get(p, p) for p in parts]
    return bool(parts) and all(p in ALLOWED_COUNTRIES for p in parts)


def reject_out_of_scope(state: TripState) -> dict:
    destination = state.get("destination") or "that destination"
    country = state.get("country")
    examples = "Jaipur, Varanasi, Cairo or Luxor"

    if country:
        place = destination if destination.lower() == country.lower() else f"{destination} ({country})"
        message = (
            f"Navora plans trips in India and Egypt only, so I can't plan a trip to {place}. "
            f"Try a destination such as {examples}."
        )
    else:
        message = (
            f"I couldn't tell which country {destination} is in. Navora plans trips in "
            f"India and Egypt only. Could you name a destination there, such as {examples}?"
        )
    return {"clarification_message": message}


# ---------------------------------------------------------------------------
# Routing function
# ---------------------------------------------------------------------------

def route_after_intent(state: TripState) -> str:
    if state.get("destination") and not is_in_scope(state.get("country")):
        return "reject_out_of_scope"
    if state.get("destination") and state.get("duration_days") and state.get("budget"):
        return "generate_itinerary"
    return "ask_clarification"


# ---------------------------------------------------------------------------
# Itinerary generation node
# ---------------------------------------------------------------------------

itinerary_llm = init_chat_model(
    "gpt-4o",
    model_provider="openai",
    api_key=os.getenv("OPENAI_API_KEY"),
    temperature=0.7,
    timeout=90,
    max_retries=0,
)

structured_itinerary_llm = itinerary_llm.with_structured_output(GeneratedItinerary)

itinerary_prompt = ChatPromptTemplate.from_messages([
    ("system",
     "You are an expert travel planner specializing in historical and cultural tourism. "
     "Create a day-by-day itinerary based on the given destination, duration, and budget. "
     "Focus on historically significant sites. Keep the plan realistic. "
     "Do not overpack a single day with more than 3-4 major stops. "
     "IMPORTANT: You must generate exactly {duration_days} day entries in the 'days' list, "
     "numbered sequentially from 1 to {duration_days}. Do not stop early. "
     "Every single day of the trip must have its own entry.\n\n"
     "Also estimate realistic costs for each day, in {currency}, for the WHOLE GROUP of "
     "{travelers} traveler(s) combined: accommodation, food, local transport, and entry fees. "
     "For accommodation, assume travelers share rooms two per room, unless the group is one person. "
     "Food and entry fees scale with the number of people. Local transport can be shared "
     "(for example one taxi for the group). Choose options that fit the budget where that is "
     "realistic (hostels, local transport and street food when the budget is tight). "
     "If the budget is too small for this trip to be realistic, do NOT shrink the estimates to "
     "make it fit. Give honest figures. In budget_note, explain in one or two sentences how the "
     "plan was matched to the budget."),
    ("user",
     "Destination: {destination}\n"
     "Duration: {duration_days} days\n"
     "Travelers: {travelers}\n"
     "Total budget for the whole group: {budget} {currency}\n"
     "Plan a historically-focused itinerary covering all {duration_days} days."),
])

itinerary_chain = itinerary_prompt | structured_itinerary_llm

BUDGET_TOLERANCE = 1.05  # estimates are rough, so allow 5% slack before warning


def summarize_budget(
    result: GeneratedItinerary,
    budget: float,
    currency: str,
    currency_assumed: bool,
    travelers: int,
    travelers_assumed: bool,
) -> dict:
    totals = {"accommodation": 0.0, "food": 0.0, "local_transport": 0.0, "entry_fees": 0.0}
    for day in result.days:
        for key in totals:
            totals[key] += max(0.0, getattr(day.costs, key))

    estimated_total = sum(totals.values())
    within_budget = estimated_total <= budget * BUDGET_TOLERANCE

    return {
        "currency": currency,
        "currency_assumed": currency_assumed,
        "travelers": travelers,
        "travelers_assumed": travelers_assumed,
        "breakdown": {k: round(v, 2) for k, v in totals.items()},
        "estimated_total": round(estimated_total, 2),
        "per_person_total": round(estimated_total / travelers, 2),
        "budget": budget,
        "budget_per_person": round(budget / travelers, 2),
        "within_budget": within_budget,
        "shortfall": 0 if within_budget else round(estimated_total - budget, 2),
        "note": result.budget_note,
    }


def generate_itinerary(state: TripState) -> dict:
    expected_days = state["duration_days"]
    currency = state.get("currency") or "INR"
    currency_assumed = not state.get("currency")
    travelers = max(1, state.get("travelers") or 1)
    travelers_assumed = bool(state.get("travelers_assumed", True))

    inputs = {
        "destination": state["destination"],
        "duration_days": expected_days,
        "budget": state["budget"],
        "currency": currency,
        "travelers": travelers,
    }

    result: GeneratedItinerary = itinerary_chain.invoke(inputs)

    if len(result.days) != expected_days:
        result = itinerary_chain.invoke(inputs)

    if len(result.days) != expected_days:
        raise ValueError(
            f"Itinerary generation failed to produce {expected_days} days "
            f"after retry (got {len(result.days)})"
        )

    return {
        "itinerary": [day.model_dump() for day in result.days],
        "budget_summary": summarize_budget(
            result, state["budget"], currency, currency_assumed, travelers, travelers_assumed
        ),
    }


# ---------------------------------------------------------------------------
# Vision node (scan identification)
# ---------------------------------------------------------------------------

vision_llm = init_chat_model(
    "gpt-4o-mini",
    model_provider="openai",
    api_key=os.getenv("OPENAI_API_KEY"),
    temperature=0.5,
    timeout=30,
    max_retries=1,
)

structured_vision_llm = vision_llm.with_structured_output(IdentifiedLandmark)

# A second, deterministic model that only answers "what landmark is this?"
guess_llm = init_chat_model(
    "gpt-4o-mini",
    model_provider="openai",
    api_key=os.getenv("OPENAI_API_KEY"),
    temperature=0,
    timeout=30,
    max_retries=1,
).with_structured_output(PhotoLandmarkGuess)


def identify_landmark(request: ScanIdentifyRequest, source: str = "location") -> IdentifiedLandmark:
    """Choose which candidate landmark the photo shows, and name the specific feature.

    source="location": the candidates are landmarks near the user's GPS position.
    source="photo":    the candidates were found by searching the database for what the photo
                       appears to show, so "none of these" is an acceptable answer.
    """
    candidates_text = "\n".join(
        f"ID: {c.id}\tName: {c.name}\tCategory: {c.category}\tDescription: {c.description}"
        for c in request.candidates
    )

    if source == "photo":
        intro = (
            "You are helping a tourist identify exactly what they're looking at in a photo. "
            "The photo was NOT taken near any known landmark, so the candidates below were found "
            "by searching our database for what the photo appears to show. The photo may show one "
            "of them, or none of them:\n\n"
        )
        no_match_rule = (
            " If the photo does not clearly show one of these candidates, set matched to false "
            "and do not force a match."
        )
    else:
        intro = (
            "You are helping a tourist identify exactly what they're looking at in a photo. "
            "Based on GPS location, the photo was taken at or near one of these landmarks:\n\n"
        )
        no_match_rule = ""

    prompt_text = (
        intro
        + f"{candidates_text}\n\n"
        "Look closely at the photo. First, determine which candidate landmark complex it "
        "belongs to. Then, using your own knowledge of that landmark, identify the SPECIFIC "
        "feature visible in the photo — for example a particular gate, courtyard, hall, "
        "mural, or structure — not just the landmark as a whole. Many landmarks like forts "
        "and palaces have multiple famous named features within them.\n\n"
        "If you can identify a specific feature, name it explicitly and start with "
        "'you are looking at <specific feature> at <landmark name>' and then write 2-3 "
        "interesting facts specifically about THAT feature (its history, significance, what "
        "to notice about its design) — not a general overview of the parent landmark. If you "
        "genuinely cannot identify a specific feature and the photo just shows the landmark "
        "generally, say so and give general context instead."
        + no_match_rule
    )

    message = HumanMessage(content=[
        {"type": "text", "text": prompt_text},
        {
            "type": "image_url",
            "image_url": {
                "url": f"data:image/jpeg;base64,{request.image_base64}",
            },
        },
    ])

    result: IdentifiedLandmark = structured_vision_llm.invoke([message])
    return result


def guess_landmark_from_photo(image_base64: str) -> PhotoLandmarkGuess:
    """Name the landmark in the photo using only the picture (no GPS)."""
    message = HumanMessage(content=[
        {
            "type": "text",
            "text": (
                "Look at this photo. If it clearly shows a famous landmark or monument, give its "
                "most commonly used English name and its country. If you are not sure, or the photo "
                "does not show a recognizable landmark (a person, a room, a random street), say your "
                "confidence is low and leave the name empty. Never guess."
            ),
        },
        {
            "type": "image_url",
            "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"},
        },
    ])
    return guess_llm.invoke([message])


def identify_with_fallback(request: ScanIdentifyRequest) -> IdentifiedLandmark:
    """GPS first; if that does not give a match, identify from the photo alone."""
    gps_result: Optional[IdentifiedLandmark] = None
    recognised_only: Optional[IdentifiedLandmark] = None

    # 1. Normal path: candidates near the user's location.
    if request.candidates:
        gps_result = identify_landmark(request)
        if gps_result.matched:
            return gps_result

    # 2. Fallback: name the landmark from the picture, find it in the database, then confirm.
    try:
        guess = guess_landmark_from_photo(request.image_base64)
        logger.info(
            "Photo guess: %s (%s, confidence=%s)",
            guess.landmark_name, guess.country, guess.confidence,
        )
        if guess.landmark_name and guess.confidence != "low":
            # Remember what the model recognised, in case the database has no entry for it.
            recognised_only = IdentifiedLandmark(
                matched=False,
                landmark_name=guess.landmark_name,
                confidence_reason="Recognised from the photo, but not found in the landmark database.",
            )
            query = f"{guess.landmark_name}, {guess.country}" if guess.country else guess.landmark_name
            retrieved = retrieve_relevant_landmarks(query, top_k=5)
            logger.info("Photo fallback candidates: %s", [r["name"] for r in retrieved])
            if retrieved:
                photo_candidates = [
                    LandmarkCandidate(
                        id=r["id"],
                        name=r["name"],
                        category=r["category"],
                        description=r["description"],
                    )
                    for r in retrieved
                ]
                photo_result = identify_landmark(
                    ScanIdentifyRequest(image_base64=request.image_base64, candidates=photo_candidates),
                    source="photo",
                )
                logger.info(
                    "Photo fallback result: matched=%s name=%s",
                    photo_result.matched, photo_result.landmark_name,
                )
                if photo_result.matched:
                    return photo_result
                recognised_only = recognised_only.model_copy(
                    update={"generated_context": photo_result.generated_context}
                )
    except Exception:
        # The fallback is a bonus: if it fails, behave exactly as before.
        logger.exception("Photo-only identification failed")

    return recognised_only or gps_result or IdentifiedLandmark(
        matched=False,
        confidence_reason="No recognizable landmark was found in the photo.",
    )


# ---------------------------------------------------------------------------
# RAG chatbot nodes
# ---------------------------------------------------------------------------

rag_llm = init_chat_model(
    "gpt-4o-mini",
    model_provider="openai",
    api_key=os.getenv("OPENAI_API_KEY"),
    temperature=0.5,
    timeout=25,
    max_retries=1,
)


def build_context_block(landmarks: list[dict]) -> str:
    if not landmarks:
        return "No relevant landmarks were found in the database for this question."

    entries = []
    for l in landmarks:
        entries.append(f"- {l['name']} ({l['category']}, {l['country']}): {l['description']}")
    return "\n".join(entries)


def build_rag_messages(request: AskRequest):
    retrieved = retrieve_relevant_landmarks(request.question, top_k=5)
    context_block = build_context_block(retrieved)

    system_prompt = (
        "You are a knowledgeable guide on the history of India and Egypt, with access to "
        "a curated database of landmarks. Below is information retrieved from that database "
        "that may be relevant to the user's question.\n\n"
        f"Retrieved landmark information:\n{context_block}\n\n"
        "Guidelines:\n"
        "1. If the retrieved information is relevant and useful, ground your answer in it, "
        "and prefer it over your own knowledge when the two might differ on specifics.\n"
        "2. If the retrieved information is sparse, missing, or not relevant to this "
        "specific question, answer using your own general historical knowledge instead — "
        "don't refuse or say you lack information just because the database entry is thin.\n"
        "3. You may answer general history questions related to India's or Egypt's history "
        "(rulers, dynasties, events, culture) even if they aren't about a specific landmark "
        "— for example, questions about historical figures, periods, or events connected "
        "to these regions.\n"
        "4. If the question is unrelated to Indian or Egyptian history entirely "
        "(e.g. general trivia, other countries, unrelated topics), politely decline and "
        "redirect the user back to what you can help with."
        "\n\nFormat your answer in Markdown. Start with a direct one or two sentence answer, "
        "then add short paragraphs or bullet points where they help. Use **bold** for the names of "
        "landmarks, rulers and key terms. Avoid long walls of text, and use headings only for "
        "longer answers. Strictly following the guidelines above, make the answer engaging, and "
        "end with one short follow-up question to keep the conversation going."
    )

    messages = [SystemMessage(content=system_prompt)]

    for msg in request.conversation_history[-6:]:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        elif msg.role == "assistant":
            messages.append(AIMessage(content=msg.content))

    messages.append(HumanMessage(content=request.question))
    return messages, retrieved


def select_sources(answer: str, retrieved: list[dict]) -> list[str]:
    """Return only the retrieved landmarks whose names actually appear in the answer."""
    text = answer.casefold()
    names: list[str] = []
    for landmark in retrieved:
        name = landmark["name"].strip()
        if len(name) >= 4 and name.casefold() in text and name not in names:
            names.append(name)
    return names


def answer_question(request: AskRequest) -> AskResponse:
    messages, retrieved = build_rag_messages(request)
    result = rag_llm.invoke(messages)
    return AskResponse(answer=result.content, sources=select_sources(result.content, retrieved))


def stream_answer(request: AskRequest):
    messages, retrieved = build_rag_messages(request)
    parts: list[str] = []

    for chunk in rag_llm.stream(messages):
        text = chunk.content
        if isinstance(text, str) and text:
            parts.append(text)
            yield "token", {"t": text}

    yield "done", {"sources": select_sources("".join(parts), retrieved)}