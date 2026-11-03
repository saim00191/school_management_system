import { CircleDollarSign, WalletCards } from "lucide-react";
import { FeaturePage } from "@/components/portal/feature-page";
import { Metric } from "@/components/portal/ui";
export default function ExpensesPage() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric
          label="Fees collected"
          value="PKR 5.42m"
          detail="This month"
          icon={CircleDollarSign}
        />
        <Metric
          label="Total expenses"
          value="PKR 1.18m"
          detail="This month"
          icon={WalletCards}
          tone="bg-rose-50 text-rose-700"
        />
        <Metric
          label="Cash in hand"
          value="PKR 4.24m"
          detail="Net operating balance"
          icon={WalletCards}
          tone="bg-amber-50 text-amber-700"
        />
      </div>
      <FeaturePage
        eyebrow="Cashflow"
        title="Expenses & petty cash"
        subtitle="Record operational spending and keep a clean school ledger."
        action="Add expense"
        columns={["Date", "Expense title", "Category", "Amount", "Recorded by"]}
        rows={[
          [
            "06 Oct",
            "Generator Diesel",
            "Utilities",
            "PKR 18,500",
            "Ayesha Rahman",
          ],
          [
            "04 Oct",
            "Stationery Supplies",
            "Supplies",
            "PKR 12,800",
            "Ayesha Rahman",
          ],
          [
            "02 Oct",
            "K-Electric Bill",
            "Utilities",
            "PKR 46,200",
            "Ayesha Rahman",
          ],
        ]}
      />
    </div>
  );
}
