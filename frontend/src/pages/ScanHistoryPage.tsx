import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getScanHistory, ScanSummary } from "../api/scanApi";
import { ScanImage } from "../components/ScanImage";
import { parseServerDate } from "../lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Layout } from "../components/Layout";

export default function ScanHistoryPage() {
  const { token } = useAuth();
  const [scans, setScans] = useState<ScanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    getScanHistory(token)
      .then(setScans)
      .catch(() => setError("Could not load your scan history."))
      .finally(() => setLoading(false));
  }, [token]);

  function titleFor(scan: ScanSummary): string {
    if (!scan.matched) return "No confident match";
    return scan.specificFeature ?? scan.landmarkName ?? "Identified landmark";
  }

  return (
    <Layout>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold">Scan history</h1>
          <Button render={<Link to="/scan" />}>New scan</Button>
        </div>
        <p className="mt-2 text-muted-foreground">
          Every landmark you've scanned, with what the AI told you about it.
        </p>

        {loading && <p className="mt-8 text-muted-foreground">Loading...</p>}
        {error && <p className="mt-8 text-sm text-destructive">{error}</p>}

        {!loading && !error && scans.length === 0 && (
          <p className="mt-12 text-center text-muted-foreground">
            No scans yet. Point your camera at a monument to get started.
          </p>
        )}

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {scans.map((scan) => (
            <Card key={scan.id} className="overflow-hidden">
              {token && (
                <ScanImage
                  scanId={scan.id}
                  token={token}
                  alt={titleFor(scan)}
                  className="h-48 w-full object-cover"
                />
              )}
              <CardHeader>
                <CardTitle>{titleFor(scan)}</CardTitle>
                {scan.matched && scan.specificFeature && scan.landmarkName && (
                  <p className="text-sm text-muted-foreground">
                    Part of {scan.landmarkName}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {parseServerDate(scan.scannedAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </CardHeader>
              <CardContent>
                {scan.generatedContext ? (
                  <p className="text-sm">{scan.generatedContext}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    We couldn't confidently identify this one.
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Layout>
  );
}
