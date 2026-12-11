import { ApiError, request } from "./http";

export interface ScanResult {
    scanId: string
    matched: boolean
    landmarkName: string | null
    specificFeature: string | null 
    generatedContext: string | null
    identifiedFrom: "location" | "photo"
}

export interface ScanSummary {
    id: string
    matched: boolean
    landmarkName: string | null
    specificFeature: string | null
    generatedContext: string | null
    scannedAt: string
}

export async function identifyScan(
  imageBlob: Blob,
  latitude: number,
  longitude: number,
  token: string
): Promise<ScanResult> {
  const formData = new FormData()
  formData.append("image", imageBlob, "scan.jpg")
  formData.append("latitude", latitude.toString())
  formData.append("longitude", longitude.toString())

  const response = await request("/api/scans/identify", { method: "POST", body: formData }, token)
  return response.json()
}

export async function getScanHistory(token: string): Promise<ScanSummary[]> {
  return (await request("/api/scans", {}, token)).json()
}

export async function fetchScanImage(scanId: string, token: string): Promise<Blob | null> {
  try {
    const response = await request(`/api/scans/${scanId}/image`, {}, token)
    return await response.blob()
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}