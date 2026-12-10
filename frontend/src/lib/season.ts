/* ─── Seasonal dressing for the public site ───────────────────────────────────
   Christmas runs from 1 December to 6 January, Kampala time, and switches
   itself off: pages are regenerated at least hourly (lib/api revalidate), so
   the decorations leave on their own.
     NEXT_PUBLIC_SEASON=off   hide it early
     NEXT_PUBLIC_SEASON=xmas  force it on (to preview outside the season)   */

const FORCE = process.env.NEXT_PUBLIC_SEASON;

export function isChristmas(now: Date = new Date()): boolean {
  if (FORCE === "off") return false;
  if (FORCE === "xmas") return true;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kampala", month: "numeric", day: "numeric" }).formatToParts(now);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return month === 12 || (month === 1 && day <= 6);
}

/* Photographs of Ugandan roads from Wikimedia Commons, credited where they are
   shown (CC BY-SA needs the author and licence; our colour grade is an
   adaptation under the same licence). Files: public/season/xmas, see its README. */
export type SeasonPhoto = { src: string; alt: string; author: string; licence: string; licenceUrl?: string; source: string };

export const SEASON_PHOTOS = {
  taxiPark: {
    src: "/season/xmas/taxi-park.jpg",
    alt: "Minibus taxis filling the Old Taxi Park in Kampala",
    author: "Deepak-nsk",
    licence: "CC0",
    source: "https://commons.wikimedia.org/wiki/File:Kampala_old_taxi_park.jpg",
  },
  mabira: {
    src: "/season/xmas/mabira-road.jpg",
    alt: "The Kampala–Jinja highway running through Mabira Forest",
    author: "Emma Oruk",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    source: "https://commons.wikimedia.org/wiki/File:Kampala-Jinja_Highway_around_Mabira_Forest_Reserve.jpg",
  },
  equator: {
    src: "/season/xmas/equator.jpg",
    alt: "A cyclist passing the Equator monument on the Masaka road",
    author: "Marvinjohnz",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    source: "https://commons.wikimedia.org/wiki/File:THE_UGANDA_EQUATOR.jpg",
  },
  kampalaEvening: {
    src: "/season/xmas/kampala-evening.jpg",
    alt: "Evening traffic building up on a Kampala road",
    author: "Kyakwera",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    source: "https://commons.wikimedia.org/wiki/File:Evening_traffic_jam_setting_in_on_Kampala_road_01.jpg",
  },
} satisfies Record<string, SeasonPhoto>;
