export function editablePlan(plan) {
  return {
    overview: plan.overview,
    travelTips: plan.travelTips,
    days: plan.days.map(({ date, title, activities }) => ({
      date,
      title,
      activities: activities.map(({ slot, title: activityTitle, detail }) => ({ slot, title: activityTitle, detail })),
    })),
  };
}
