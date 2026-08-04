import { PremarketPlanPage as PremarketPlanWorkspace } from "@/components/premarket/premarket-plan-page";
import { getPacificPlanDate } from "@/lib/premarket-plan";

export default function PremarketPlanPage() {
  return <PremarketPlanWorkspace initialPlanDate={getPacificPlanDate()} />;
}
