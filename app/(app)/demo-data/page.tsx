import { Card, PageHeader } from "@/components/ui";
import { DemoRemover } from "@/components/demo/demo-remover";
import { findDemoData } from "@/lib/demo";

export default async function DemoDataPage() {
  const groups = await findDemoData();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Remove demo data" subtitle="The example data from the first setup, so only your own entries are left." />
      <Card>
        {groups.length === 0 ? (
          <p className="text-sm text-muted">No demo data found. Everything in the dashboard is yours.</p>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted">
              Only rows that exactly match the example data and were added during setup are listed. Tick what should go. Your trading account, habits,
              setups, mistakes and money categories always stay.
            </p>
            <DemoRemover groups={groups} />
          </>
        )}
      </Card>
    </div>
  );
}
