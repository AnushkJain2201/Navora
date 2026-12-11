import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { useCameraCapture } from "../hooks/useCameraCapture";
import { useGeolocation } from "../hooks/useGeolocation";
import { identifyScan, type ScanResult } from "../api/scanApi";
import { notifyError } from "../api/http";
import { ScanImage } from "../components/ScanImage";
import { Button } from "@/components/ui/button";
import { Layout } from "../components/Layout";

export default function ScanPage() {
  const { token } = useAuth();
  const {
    videoRef,
    isActive,
    error: cameraError,
    startCamera,
    stopCamera,
    capturePhoto,
  } = useCameraCapture();
  const { requestLocation, error: locationError } = useGeolocation();

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  async function handleCapture() {
    if (!token || loading) return;

    setResult(null);
    setLoading(true);

    try {
      const location = await requestLocation();
      if (!location) {
        toast.error("Location is required to identify a landmark.");
        return;
      }

      const blob = await capturePhoto();
      if (!blob) {
        toast.error("Could not capture the photo. Please try again.");
        return;
      }

      setResult(
        await identifyScan(blob, location.latitude, location.longitude, token),
      );
    } catch (err) {
      notifyError(err, "Scan failed.");
    } finally {
      setLoading(false);
    }
  }

  const resultTitle = result
    ? result.matched
      ? (result.specificFeature ?? result.landmarkName ?? "Identified landmark")
      : result.landmarkName
        ? `Looks like ${result.landmarkName}`
        : "No confident match"
    : "";

  return (
    <Layout>
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8 sm:py-12">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">
          Scan a landmark
        </h1>
        <p className="mt-2 text-muted-foreground">
          Point your camera at a monument to learn what you're looking at.
        </p>

        {/* Camera panel: one even padding on every side */}
        <div className="mt-6 rounded-xl border bg-card p-4 sm:p-6">
          {!isActive && (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <p className="text-sm text-muted-foreground">
                Your camera preview will appear here.
              </p>
              <Button onClick={startCamera} className="w-full sm:w-auto">
                Start camera
              </Button>
            </div>
          )}

          {(cameraError || locationError) && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {cameraError || locationError}
            </p>
          )}

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={
              isActive
                ? "block max-h-[70vh] w-full rounded-lg bg-black object-contain"
                : "hidden"
            }
          />

          {isActive && (
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
              <Button
                onClick={handleCapture}
                disabled={loading}
                className="w-full"
              >
                {loading ? "Identifying..." : "Capture and identify"}
              </Button>
              <Button
                variant="outline"
                onClick={stopCamera}
                className="w-full sm:w-auto"
              >
                Stop camera
              </Button>
            </div>
          )}
        </div>

        {result && (
          <div className="mt-6 overflow-hidden rounded-xl border bg-card">
            {token && (
              <ScanImage
                scanId={result.scanId}
                token={token}
                alt="Your scan"
                className="h-56 w-full object-cover"
              />
            )}
            <div className="p-4 sm:p-6">
              <h2 className="font-display text-xl font-semibold">
                {resultTitle}
              </h2>

              {result.matched && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {result.identifiedFrom === "photo"
                    ? "Identified from the photo, since no landmark was found near your location."
                    : "Matched using your location."}
                </p>
              )}

              {!result.matched && result.landmarkName && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Recognised from the photo, but it isn't in Navora's landmark
                  database yet.
                </p>
              )}

              {result.generatedContext && (
                <p className="mt-3 text-sm leading-relaxed">
                  {result.generatedContext}
                </p>
              )}

              {!result.matched && !result.landmarkName && (
                <p className="mt-2 text-sm text-muted-foreground">
                  We couldn't confidently identify this. Try getting closer or a
                  clearer angle.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
