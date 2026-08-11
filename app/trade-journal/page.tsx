import { TradeJournalPage as TradeJournalWorkspace } from "@/components/trade-journal/trade-journal-page";
import { getPacificDate } from "@/lib/pacific-date";

export default function TradeJournalPage() {
  return <TradeJournalWorkspace initialTradeDate={getPacificDate()} />;
}
