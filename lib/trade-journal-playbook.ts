import type { Playbook, PlaybookDirection } from "@/types/playbook";
import type { TradeJournalPlaybookSnapshot } from "@/types/trade-journal";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PLAYBOOK_DIRECTIONS = new Set<string>(["long", "short", "both"]);

export type TradeJournalPlaybookOption = {
  id: string;
  name: string;
  category: string | null;
  direction: PlaybookDirection;
  status: "active" | "archived" | "historical";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function isValidPlaybookId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function normalizeTradeJournalPlaybookId(
  value: string | null | undefined,
): string | null {
  const normalized = value?.trim() ?? "";
  return normalized || null;
}

export function parseTradeJournalPlaybookSnapshot(
  value: unknown,
  expectedPlaybookId?: string | null,
): TradeJournalPlaybookSnapshot | null {
  if (value === null) return null;
  if (!isRecord(value)) return null;

  const schemaVersion = value.schema_version;
  const playbookId = value.playbook_id;
  const name = value.name;
  const category = value.category;
  const direction = value.direction;
  const playbookUpdatedAt = value.playbook_updated_at;
  const capturedAt = value.captured_at;

  if (
    schemaVersion !== 1 ||
    !isValidPlaybookId(playbookId) ||
    typeof name !== "string" ||
    !name.trim() ||
    (category !== null && typeof category !== "string") ||
    typeof direction !== "string" ||
    !PLAYBOOK_DIRECTIONS.has(direction) ||
    !isTimestamp(playbookUpdatedAt) ||
    !isTimestamp(capturedAt)
  ) {
    return null;
  }

  if (expectedPlaybookId !== undefined && playbookId !== expectedPlaybookId) {
    return null;
  }

  return {
    schemaVersion: 1,
    playbookId,
    name,
    category,
    direction: direction as PlaybookDirection,
    playbookUpdatedAt,
    capturedAt,
  };
}

export function getTradeJournalPlaybookOptions(
  playbooks: readonly Playbook[],
  currentSnapshot: TradeJournalPlaybookSnapshot | null = null,
): TradeJournalPlaybookOption[] {
  const currentId = currentSnapshot?.playbookId ?? null;
  const options: TradeJournalPlaybookOption[] = playbooks.flatMap((playbook) => {
    if (!playbook.active && playbook.id !== currentId) return [];

    return [{
      id: playbook.id,
      name: playbook.name,
      category: playbook.category,
      direction: playbook.direction,
      status: playbook.active ? "active" as const : "archived" as const,
    }];
  });

  if (currentSnapshot && !options.some((option) => option.id === currentId)) {
    options.push({
      id: currentSnapshot.playbookId,
      name: currentSnapshot.name,
      category: currentSnapshot.category,
      direction: currentSnapshot.direction,
      status: "historical",
    });
  }

  return options.toSorted(
    (left, right) =>
      Number(left.status !== "active") - Number(right.status !== "active") ||
      left.name.localeCompare(right.name) ||
      left.id.localeCompare(right.id),
  );
}
