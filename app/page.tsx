import { TodayPage } from "@/components/today/today-page";
import { getPacificDate } from "@/lib/pacific-date";

export default function TodayRoute() {
  return <TodayPage currentPacificDate={getPacificDate()} />;
}
