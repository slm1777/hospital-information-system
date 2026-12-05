import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AccessDeniedPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="text-2xl">
            <h1>Access denied</h1>
          </CardTitle>
          <CardDescription>
            Your role does not include this part of the hospital system.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/" className="text-sm font-medium underline">
            Back to home
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
