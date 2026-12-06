import type { TripPlanResponse, ItineraryDay, ItineraryStop, BudgetSummary, CostBreakdown } from "../api/tripApi"
import { formatMoney } from "../lib/money"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

interface ItineraryDisplayProps {
  trip: TripPlanResponse
}

const CATEGORIES: { key: keyof CostBreakdown; label: string }[] = [
  { key: "accommodation", label: "Stay" },
  { key: "food", label: "Food" },
  { key: "localTransport", label: "Local transport" },
  { key: "entryFees", label: "Entry fees" },
]

export function ItineraryDisplay({ trip }: ItineraryDisplayProps) {
  if (!trip.itineraryDays) {
    return null
  }

  const summary = trip.budgetSummary
  const currency = summary?.currency ?? "INR"

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {trip.destination} — {trip.durationDays} days
        </CardTitle>
        <CardDescription>
          {summary
            ? `${summary.travelers} ${summary.travelers === 1 ? "traveler" : "travelers"} · Budget ${formatMoney(summary.budget, currency)}`
            : `Budget: ₹${trip.budget?.toLocaleString("en-IN")}`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {summary && (
          <>
            <BudgetSummaryPanel summary={summary} />
            <Separator />
          </>
        )}
        {trip.itineraryDays.map((day, index) => (
          <div key={day.id}>
            <DayCard day={day} currency={currency} />
            {index < trip.itineraryDays!.length - 1 && <Separator className="mt-6" />}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function BudgetSummaryPanel({ summary }: { summary: BudgetSummary }) {
  const c = summary.currency
  const assumptions: string[] = []
  if (summary.travelersAssumed) {
    assumptions.push("Planned for 1 traveler. Mention how many people are travelling to adjust.")
  }
  if (summary.currencyAssumed) {
    assumptions.push("No currency was given, so rupees (INR) were assumed.")
  }

  return (
    <div className="rounded-lg border bg-muted/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Estimated cost</h3>
        <Badge variant={summary.withinBudget ? "secondary" : "destructive"}>
          {summary.withinBudget
            ? "Within budget"
            : `About ${formatMoney(summary.shortfall, c)} over budget`}
        </Badge>
      </div>

      <p className="mt-2 text-2xl font-semibold">{formatMoney(summary.estimatedTotal, c)}</p>
      <p className="text-sm text-muted-foreground">
        {summary.travelers > 1 ? `${formatMoney(summary.perPersonTotal, c)} per person · ` : ""}
        of your {formatMoney(summary.budget, c)} budget
      </p>

      <div className="mt-4 space-y-3">
        {CATEGORIES.map(({ key, label }) => {
          const amount = summary.breakdown[key] ?? 0
          const pct = summary.estimatedTotal > 0
            ? Math.min(100, (amount / summary.estimatedTotal) * 100)
            : 0
          return (
            <div key={key}>
              <div className="flex justify-between text-sm">
                <span>{label}</span>
                <span>{formatMoney(amount, c)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded bg-muted">
                <div className="h-1.5 rounded bg-primary" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })}
      </div>

      {summary.note && <p className="mt-4 text-sm">{summary.note}</p>}

      {!summary.withinBudget && (
        <p className="mt-2 text-sm text-destructive">
          This plan will probably cost more than your budget. Try fewer days or a higher budget.
        </p>
      )}

      {assumptions.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">{assumptions.join(" ")}</p>
      )}
    </div>
  )
}

function DayCard({ day, currency }: { day: ItineraryDay; currency: string }) {
  const stops = [...day.stops].sort((a, b) => a.orderIndex - b.orderIndex)
  const costs = day.costs
  const dayTotal = costs
    ? (costs.accommodation ?? 0) + (costs.food ?? 0) + (costs.localTransport ?? 0) + (costs.entryFees ?? 0)
    : null

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-lg font-semibold">
          Day {day.dayNumber}
          {day.theme ? ` · ${day.theme}` : ""}
        </h3>
        {dayTotal !== null && (
          <span className="text-sm text-muted-foreground">≈ {formatMoney(dayTotal, currency)}</span>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {stops.map((stop) => (
          <StopCard key={stop.id} stop={stop} />
        ))}
      </div>

      {costs && (
        <p className="mt-3 text-xs text-muted-foreground">
          Stay {formatMoney(costs.accommodation, currency)} · Food {formatMoney(costs.food, currency)} ·
          Transport {formatMoney(costs.localTransport, currency)} · Entry {formatMoney(costs.entryFees, currency)}
        </p>
      )}
    </div>
  )
}

function StopCard({ stop }: { stop: ItineraryStop }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-medium">{stop.landmarkName}</h4>
        {stop.estimatedDurationHours && (
          <Badge variant="secondary">{stop.estimatedDurationHours}h</Badge>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{stop.description}</p>
    </div>
  )
}