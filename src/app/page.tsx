import { Suspense } from "react";
import { DatabaseStatus } from "@/components/database-status";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function HomePage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle className="text-2xl">
            <h1>Hospital Information System</h1>
          </CardTitle>
          <CardDescription>
            Biomedical Information Systems course project. Application modules
            will be added in later steps.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <p className="text-sm text-muted-foreground">
                Checking database…
              </p>
            }
          >
            <DatabaseStatus />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
