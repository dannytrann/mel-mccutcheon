import type { ShowLike } from "@/lib/seo";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_MS = 24 * 60 * 60 * 1000;

// Choices for "Which show did you see?": recent past shows, plus any in the
// Upcoming list that have already arrived (people scan the code on the night).
// Listings carry no year, so each show is dated to its latest occurrence.
export function reviewShows(upcoming: ShowLike[], past: ShowLike[], now = new Date()) {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver" })
    .format(now)
    .split("-")
    .map(Number);
  const today = Date.UTC(y, m - 1, d);

  const dated = (show: ShowLike) => {
    const month = MONTHS.findIndex((name) => name.slice(0, 3) === show.month?.slice(0, 3));
    const day = Number(show.day);
    if (month < 0 || !day || !show.venue) return [];
    const year = Date.UTC(y, month, day) > today ? y - 1 : y;
    return [
      {
        time: Date.UTC(year, month, day),
        label: `${show.venue} (${MONTHS[month].slice(0, 3)} ${day})`,
        value: `${show.venue}, ${MONTHS[month]} ${year}`,
      },
    ];
  };

  return [...upcoming.flatMap(dated).filter((s) => today - s.time < 60 * DAY_MS), ...past.flatMap(dated)]
    .sort((a, b) => b.time - a.time)
    .slice(0, 10)
    .map(({ label, value }) => ({ label, value }));
}
