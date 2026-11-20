// How complete a companion's profile is, and the next thing to add. Fuller profiles get more bookings,
// and "Recommended" search puts them first. Pure function, unit tested.
type P = { headline: string; bio: string; birthYear: number | null; occupation: string; interests: string; favoriteSpots: string; idealMeetup: string; goodToKnow: string };

export function profileStrength(p: P, hasPhoto: boolean, extraPhotos: number) {
  const items: [boolean, string][] = [
    [hasPhoto, "Add a main photo of your face"],
    [extraPhotos >= 2, "Add at least 2 more photos"],
    [p.headline.length > 0, "Write a headline"],
    [p.bio.length >= 120, "Tell people more about you (a few sentences)"],
    [p.birthYear != null, "Add your age"],
    [p.occupation.length > 0, "Add your work or study"],
    [p.interests.length > 0, "Add your interests"],
    [p.favoriteSpots.length > 0, "Add your favourite spots in Addis"],
    [p.idealMeetup.length > 0, "Describe a perfect meet-up with you"],
    [p.goodToKnow.length > 0, "Pick a few 'Good to know' tags"],
  ];
  const done = items.filter(([ok]) => ok).length;
  return { done, total: items.length, percent: Math.round((done / items.length) * 100), missing: items.filter(([ok]) => !ok).map(([, tip]) => tip) };
}
