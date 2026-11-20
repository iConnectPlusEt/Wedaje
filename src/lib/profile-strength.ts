import type { DictKey } from "@/i18n/en";
// How complete a companion's profile is, and the next thing to add. Fuller profiles get more bookings,
// and "Recommended" search puts them first. Pure function, unit tested.
type P = { headline: string; bio: string; birthYear: number | null; occupation: string; interests: string; favoriteSpots: string; idealMeetup: string; goodToKnow: string };

export function profileStrength(p: P, hasPhoto: boolean, extraPhotos: number) {
  const items: [boolean, DictKey][] = [
    [hasPhoto, "ps.photo"],
    [extraPhotos >= 2, "ps.more"],
    [p.headline.length > 0, "ps.headline"],
    [p.bio.length >= 120, "ps.bio"],
    [p.birthYear != null, "ps.age"],
    [p.occupation.length > 0, "ps.work"],
    [p.interests.length > 0, "ps.interests"],
    [p.favoriteSpots.length > 0, "ps.spots"],
    [p.idealMeetup.length > 0, "ps.meetup"],
    [p.goodToKnow.length > 0, "ps.tags"],
  ];
  const done = items.filter(([ok]) => ok).length;
  return { done, total: items.length, percent: Math.round((done / items.length) * 100), missing: items.filter(([ok]) => !ok).map(([, tip]) => tip) };
}
