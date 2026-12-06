import { request } from "./http";

export interface CostBreakdown {
    accommodation: number | null
    food: number | null
    localTransport: number | null
    entryFees: number | null
}

export interface BudgetSummary {
    currency: string
    currencyAssumed: boolean
    travelers: number
    travelersAssumed: boolean
    breakdown: CostBreakdown
    estimatedTotal: number
    perPersonTotal: number
    budget: number
    budgetPerPerson: number
    withinBudget: boolean
    shortfall: number
    note: string | null
}

export interface TripPlanResponse {
    tripId: string | null
    destination: string | null
    durationDays: number | null
    budget: number | null
    itineraryDays: ItineraryDay[] | null
    clarificationMessage: string | null
    budgetSummary: BudgetSummary | null
}

export interface ItineraryDay {
    id: string
    dayNumber: number
    stops: ItineraryStop[]
    theme: string | null
    costs: CostBreakdown | null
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

export interface TripSummary {
    id: string
    country: string
    durationDays: number
    budget: number
    currency: string
    travelers: number
    estimatedTotal: number | null
    withinBudget: boolean | null
    createdAt: string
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

export async function getTrips(token: string): Promise<TripSummary[]> {
    return (await request("/api/trips", {}, token)).json()
}

export async function getTrip(tripId: string, token: string): Promise<TripPlanResponse> {
    return (await request(`/api/trips/${tripId}`, {}, token)).json()
}

export async function deleteTrip(tripId: string, token: string): Promise<void> {
    await request(`/api/trips/${tripId}`, { method: "DELETE" }, token)
}