export const CATEGORY_STYLES: Record<string, { icon: string; bg: string; text: string }> = {
  'Food & Restaurants': { icon: '🍽️', bg: 'bg-orange-100 dark:bg-orange-950', text: 'text-orange-700 dark:text-orange-300' },
  Transportation: { icon: '🚕', bg: 'bg-sky-100 dark:bg-sky-950', text: 'text-sky-700 dark:text-sky-300' },
  Accommodation: { icon: '🏨', bg: 'bg-violet-100 dark:bg-violet-950', text: 'text-violet-700 dark:text-violet-300' },
  Shopping: { icon: '🛍️', bg: 'bg-pink-100 dark:bg-pink-950', text: 'text-pink-700 dark:text-pink-300' },
  Entertainment: { icon: '🎬', bg: 'bg-fuchsia-100 dark:bg-fuchsia-950', text: 'text-fuchsia-700 dark:text-fuchsia-300' },
  'Tickets & Activities': { icon: '🎟️', bg: 'bg-indigo-100 dark:bg-indigo-950', text: 'text-indigo-700 dark:text-indigo-300' },
  Fuel: { icon: '⛽', bg: 'bg-amber-100 dark:bg-amber-950', text: 'text-amber-700 dark:text-amber-300' },
  Groceries: { icon: '🛒', bg: 'bg-emerald-100 dark:bg-emerald-950', text: 'text-emerald-700 dark:text-emerald-300' },
  'Personal Expenses': { icon: '🧾', bg: 'bg-slate-200 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300' },
  Other: { icon: '📦', bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-700 dark:text-gray-300' },
};

export function categoryStyle(category: string) {
  return CATEGORY_STYLES[category] ?? CATEGORY_STYLES.Other;
}
