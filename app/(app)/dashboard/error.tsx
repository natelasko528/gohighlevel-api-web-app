"use client";

import { useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error:", error);
  }, [error]);

  return (
    <main className="min-h-screen p-4 sm:p-6 lg:p-8 flex items-center justify-center">
      <Card className="max-w-md border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">Dashboard error</CardTitle>
          <CardDescription>
            Something went wrong loading the dashboard. You can try again or go
            back to the dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Button onClick={reset}>Try again</Button>
          <Button variant="outline" asChild>
            <a href="/dashboard">Back to dashboard</a>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
