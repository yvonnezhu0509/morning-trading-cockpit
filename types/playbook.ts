export const PLAYBOOK_DIRECTIONS = ["long", "short", "both"] as const;

export type PlaybookDirection = (typeof PLAYBOOK_DIRECTIONS)[number];

export type PlaybookRuleFields = {
  entryCriteria: string[];
  invalidationConditions: string[];
  managementRules: string[];
  riskRules: string[];
  mistakesToAvoid: string[];
};

export type PlaybookMutableFields = PlaybookRuleFields & {
  name: string;
  category: string | null;
  direction: PlaybookDirection;
  active: boolean;
  description: string;
  marketConditions: string | null;
};

export type PlaybookCreateInput = PlaybookMutableFields;

export type PlaybookUpdateInput = PlaybookMutableFields;

export type Playbook = PlaybookMutableFields & {
  id: string;
  createdAt: string;
  updatedAt: string;
};
