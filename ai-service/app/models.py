from os import name
from typing import List, Dict
from pydantic import Field
from typing import Optional, Literal
from pydantic import BaseModel

class TripRequest(BaseModel):
    query: str

class TripResponse(BaseModel):
    raw_response: str

# ParsedIntent — this is a structured output model, used only inside parse_intent to force the LLM's response into a clean shape. It's narrower than the state — just the fields that one specific LLM call needs to produce.
class ParsedIntent(BaseModel):
    destination: Optional[str] = Field(
        default=None, description="The city, region or country the user wants to visit."
    )
    country: Optional[str] = Field(
        default=None,
        description="The country that the destination is in, for example 'India' or 'Egypt'. "
                    "If the trip covers several countries, list them separated by commas. "
                    "Leave empty only if you truly cannot tell."
    )
    duration_days: Optional[int] = Field(
        default=None, description="Number of days for the trip."
    )
    budget: Optional[float] = Field(
        default=None, description="The budget amount exactly as the user stated it, as a plain number."
    )
    budget_is_per_person: Optional[bool] = Field(
        default=None,
        description="True only if the user explicitly says the budget is per person, each, or per head. "
                    "Leave empty if the budget is a total or if they did not say."
    )
    currency: Optional[str] = Field(
        default=None,
        description="ISO 4217 code of the budget currency, for example INR, USD or EGP. "
                    "Infer it from words or symbols such as 'rupees' or '₹'. "
                    "Leave empty if the user gave no currency."
    )
    travelers: Optional[int] = Field(
        default=None,
        description="Number of people travelling, counting the user. 'solo' or 'alone' means 1, "
                    "'me and my wife' means 2, 'a family of four' means 4. "
                    "Leave empty if the user did not say."
    )

# Models for the Generate Itinerary Node
class ItineraryStop(BaseModel):
    name: str = Field(description="Name of the site or landmark to visit")
    description: str = Field(description="A short 1-2 sentence historical or cultural note about this stop")
    estimated_duration_hours: float = Field(description="Roughly how many hours to spend here")

class DayCosts(BaseModel):
    accommodation: float = Field(
        description="Cost of the night's stay that follows this day. Use 0 on the final day if the traveler departs."
    )
    food: float = Field(description="Cost of meals and drinks for this day.")
    local_transport: float = Field(description="Cost of getting between this day's stops and to the next place.")
    entry_fees: float = Field(description="Total entry and ticket fees for this day's stops.")

class ItineraryDay(BaseModel):
    day_number: int = Field(description="Which day of the trip this is, starting from 1")
    theme: str = Field(description="A short theme or focus for the day, e.g. 'Ancient temples' or 'Old city exploration'")
    stops: List[ItineraryStop] = Field(description="Ordered list of places to visit this day")
    costs: DayCosts = Field(description="Estimated costs for this day for one traveler")

class GeneratedItinerary(BaseModel):
    days: List[ItineraryDay] = Field(description="The full day-by-day plan")
    budget_note: str = Field(description="A brief note on how the budget was considered in planning")

# TripResponse — this is the external-facing response model. It is deliberately richer and more user-friendly than the internal TripState.
class TripPlanResponse(BaseModel):
    destination: Optional[str] = None
    duration_days: Optional[int] = None
    budget: Optional[float] = None
    itinerary: Optional[List[Dict]] = None
    clarification_message: Optional[str] = None    
    budget_summary: Optional[Dict] = None

## Models for the response of scanned pictures
class LandmarkCandidate(BaseModel):
    id: str
    name: str
    category: str
    description: str

class ScanIdentifyRequest(BaseModel):
    image_base64: str
    candidates: List[LandmarkCandidate]

class IdentifiedLandmark(BaseModel):
    matched: bool = Field(description="Whether the photo confidently matches within one of the candidate landmark complexes")
    landmark_id: Optional[str] = Field(default=None, description="The id of the matched parent landmark, if any")
    landmark_name: Optional[str] = Field(default=None, description="The name of the matched parent landmark, if any")
    specific_feature: Optional[str] = Field(
        default=None, description="The specific structure, gate, courtyard, or feature actually visible in the photo, if identifiable (e.g. 'Ganesh Pol', 'Sheesh Mahal'). Null if the photo shows the landmark generally rather than a specific named feature."
    )
    confidence_reason: str = Field(description="Brief explanation of the match")
    generated_context: Optional[str] = Field(
        default=None, description="small description about the feature and 2-3 specific, interesting facts about exactly what's visible in the photo — the specific feature if one is identified, not a general overview of the parent landmark"
    )

class PhotoLandmarkGuess(BaseModel):
    landmark_name: Optional[str] = Field(
        default=None,
        description="Most commonly used English name of the landmark clearly visible in the photo. Null if no recognizable landmark is visible.",
    )
    country: Optional[str] = Field(default=None, description="Country where the landmark is located")
    confidence: Literal["high", "medium", "low"] = Field(
        description="How sure you are. Use low if unsure or if no recognizable landmark is visible."
    )

# Models for RAG chatbot
class ChatMessageInput(BaseModel):
    role: str
    content: str

class AskRequest(BaseModel):
    question: str
    conversation_history: List[ChatMessageInput] = []

class AskResponse(BaseModel):
    answer: str
    sources: list[str] = Field(description="List of landmarks used to groud this answer.")


