import { DashboardOverview } from "./dashboard-overview";

export default function DashboardPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
      <DashboardOverview />
    </div>
  );
}
