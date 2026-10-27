import { request } from "./http";

export interface TripPlanResponse {
    tripId: string | null
    destination: string | null
    durationDays: number | null
    budget: number | null
    itineraryDays: ItineraryDay[] | null
    clarificationMessage: string | null
}

export interface ItineraryDay {
    id: string
    dayNumber: number
    stops: ItineraryStop[]
}

export interface ItineraryStop {
    id: string
    landmarkName: string
    description: string
    estimatedDurationHours: number | null
    orderIndex: number
    latitude: number | null
    longitude: number | null
}

export async function planTrip(query: string, token: string): Promise<TripPlanResponse> {
    const response = await request(
        "/api/trips/plan",
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query }),
        },
        token
    );
    return response.json();
}