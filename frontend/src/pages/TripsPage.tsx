import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { useAuth } from "../context/AuthContext"
import { getTrips, deleteTrip, TripSummary } from "../api/tripApi"
import { notifyError } from "../api/http"
import { formatMoney } from "../lib/money"
import { parseServerDate } from "../lib/date"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Layout } from "../components/Layout"

export default function TripsPage() {
  const { token } = useAuth()
  const [trips, setTrips] = useState<TripSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    getTrips(token)
      .then(setTrips)
      .catch((err) => notifyError(err, "Could not load your trips."))
      .finally(() => setLoading(false))
  }, [token])

  async function handleDelete(trip: TripSummary) {
    if (!token) return
    const ok = window.confirm(
      `Delete your ${trip.durationDays}-day trip to ${trip.country}? This can't be undone.`
    )
    if (!ok) return

    setDeletingId(trip.id)
    try {
      await deleteTrip(trip.id, token)
      setTrips((prev) => prev.filter((t) => t.id !== trip.id))
      toast.success("Trip deleted")
    } catch (err) {
      notifyError(err)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold">My trips</h1>
          <Button>
            <Link to="/">Plan a new trip</Link>
          </Button>
        </div>
        <p className="mt-2 text-muted-foreground">Every itinerary you've planned, newest first.</p>

        {loading && <p className="mt-8 text-muted-foreground">Loading...</p>}

        {!loading && trips.length === 0 && (
          <p className="mt-12 text-center text-muted-foreground">
            No trips yet. Describe a destination, a length of stay and a budget to plan your first one.
          </p>
        )}

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {trips.map((trip) => (
            <Card key={trip.id}>
              <CardHeader>
                <CardTitle>
                  <Link to={`/trips/${trip.id}`} className="hover:underline">
                    {trip.country}
                  </Link>
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {trip.durationDays} {trip.durationDays === 1 ? "day" : "days"} ·{" "}
                  {trip.travelers} {trip.travelers === 1 ? "traveler" : "travelers"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {parseServerDate(trip.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-sm">
                  <span className="text-muted-foreground">Budget </span>
                  {formatMoney(trip.budget, trip.currency)}
                </div>

                {trip.estimatedTotal !== null ? (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Estimated </span>
                    {formatMoney(trip.estimatedTotal, trip.currency)}
                    <Badge variant={trip.withinBudget === false ? "destructive" : "secondary"}>
                      {trip.withinBudget === false ? "Over budget" : "Within budget"}
                    </Badge>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No cost estimate for this trip.</p>
                )}

                <div className="flex gap-2 pt-1">
                  <Button size="sm">
                    <Link to={`/trips/${trip.id}`}>View</Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDelete(trip)}
                    disabled={deletingId === trip.id}
                  >
                    {deletingId === trip.id ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Layout>
  )
}