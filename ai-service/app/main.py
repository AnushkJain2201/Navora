from app.nodes import answer_question
from app.models import AskRequest
from app.models import AskResponse
from app.nodes import identify_landmark, identify_with_fallback
from app.models import ScanIdentifyRequest
from app.models import IdentifiedLandmark
from app.models import TripPlanResponse
from app.graph import trip_graph
from fastapi import FastAPI
from app.models import TripRequest, TripResponse
from app.llm_client import get_trip_response
import json
import logging
from fastapi.responses import StreamingResponse
from app.nodes import stream_answer

app = FastAPI(title="Navora AI Service")

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.post("/ask", response_model=AskResponse)
def ask(request: AskRequest): 
    return answer_question(request) 

@app.post("/generate", response_model=TripPlanResponse)
def generate_trip(request: TripRequest):
    initial_state = {
        "query": request.query,
        "destination": None,
        "duration_days": None,
        "budget": None,
        "itinerary": None,
        "clarification_message": None,
    }

    final_state = trip_graph.invoke(initial_state)

    return TripPlanResponse(
        destination=final_state.get("destination"),
        duration_days=final_state.get("duration_days"),
        budget=final_state.get("budget"),
        itinerary=final_state.get("itinerary"),
        clarification_message=final_state.get("clarification_message"),
        budget_summary=final_state.get("budget_summary"),
    )

@app.post("/identify", response_model=IdentifiedLandmark)
def identify(request: ScanIdentifyRequest):
    return identify_with_fallback(request)

logger = logging.getLogger("uvicorn.error")

def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"

@app.post("/ask/stream")
def ask_stream(request: AskRequest):
    def event_stream():
        try:
            for event_type, data in stream_answer(request):
                yield _sse(event_type, data)
        except Exception:
            logger.exception("Streaming answer failed")
            yield _sse("error", {"message": "The assistant could not finish its answer."})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )