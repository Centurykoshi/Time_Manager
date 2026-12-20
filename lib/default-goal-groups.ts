export const defaultGoalGroups = [
  { name: "Weekly", slug: "weekly", type: "WEEKLY" },
  { name: "Monthly", slug: "monthly", type: "MONTHLY" },
  { name: "Yearly", slug: "yearly", type: "YEARLY" },
  { name: "All Time", slug: "all-time", type: "ALL_TIME" },
] as const;

export function hasDefaultGoalGroups(groups: ReadonlyArray<{ slug: string }>) {
  const slugs = new Set(groups.map((group) => group.slug));
  return defaultGoalGroups.every((group) => slugs.has(group.slug));
}
