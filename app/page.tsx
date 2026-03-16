import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 gap-6">
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>
      <h1 className="text-3xl font-bold">GoHighLevel Management</h1>
      <p className="text-muted-foreground text-center max-w-md">
        Streamlined management for social planning, automations, pipeline, and
        conversations.
      </p>
      <div className="flex gap-4">
        <Button asChild>
          <Link href="/login">Get started</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/connect">Learn more</Link>
        </Button>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary">Open modal</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Welcome</DialogTitle>
              <DialogDescription>
                This modal confirms shadcn/UI and theme support are working.
                Light and dark mode are available via system or toggle.
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}
