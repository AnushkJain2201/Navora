import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { getTrip, TripPlanResponse } from "../api/tripApi"
import { ApiError, notifyError } from "../api/http"
import { ItineraryDisplay } from "../components/ItineraryDisplay"
import { TripMap } from "../components/TripMap"
import { Layout } from "../components/Layout"

export default function TripDetailPage() {
  const { tripId } = useParams<{ tripId: string }>()
  const { token } = useAuth()
  const [trip, setTrip] = useState<TripPlanResponse | null>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading")

  useEffect(() => {
    if (!token || !tripId) return
    let cancelled = false
    setStatus("loading")

    getTrip(tripId, token)
      .then((data) => {
        if (cancelled) return
        setTrip(data)
        setStatus("ready")
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 404) {
          setStatus("missing")
        } else {
          setStatus("error")
          notifyError(err, "Could not load this trip.")
        }
      })

    return () => {
      cancelled = true
    }
  }, [token, tripId])

  return (
    <Layout>
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8 sm:py-12">
        <Link to="/trips" className="text-sm text-muted-foreground hover:underline">
          ← My trips
        </Link>

        {status === "loading" && <p className="mt-8 text-muted-foreground">Loading...</p>}

        {status === "missing" && (
          <p className="mt-8 text-muted-foreground">
            Trip not found. It may have been deleted.
          </p>
        )}

        {status === "error" && (
          <p className="mt-8 text-destructive">Something went wrong loading this trip.</p>
        )}

        {status === "ready" && trip && trip.itineraryDays && (
          <div className="mt-6 space-y-6">
            <ItineraryDisplay trip={trip} />
            <TripMap itineraryDays={trip.itineraryDays} />
          </div>
        )}
      </div>
    </Layout>
  )
}