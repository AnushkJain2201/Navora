import { useEffect, useState } from "react"
import { fetchScanImage } from "../api/scanApi"

interface ScanImageProps {
  scanId: string
  token: string
  alt: string
  className?: string
}

export function ScanImage({ scanId, token, alt, className }: ScanImageProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "missing">("loading")

  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false

    setStatus("loading")
    setSrc(null)

    fetchScanImage(scanId, token)
      .then((blob) => {
        if (cancelled) return
        if (!blob) {
          setStatus("missing")
          return
        }
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
        setStatus("ready")
      })
      .catch(() => {
        if (!cancelled) setStatus("missing")
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [scanId, token])

  if (status === "ready" && src) {
    return <img src={src} alt={alt} className={className} />
  }

  return (
    <div
      className={`flex items-center justify-center bg-muted text-sm text-muted-foreground ${className ?? ""}`}
    >
      {status === "loading" ? "Loading photo..." : "Photo unavailable"}
    </div>
  )
}