export function editablePlan(plan) {
  return {
    expectedVersion: plan.editVersion ?? 0,
    overview: plan.overview,
    travelTips: plan.travelTips,
    days: plan.days.map(({ date, title, activities }) => ({
      date,
      title,
      activities: activities.map(({ slot, title: activityTitle, detail, done }) => ({ slot, title: activityTitle, detail, done })),
    })),
  };
}
