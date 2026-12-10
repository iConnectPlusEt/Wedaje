# Wedaje design guidance

Adapted from the Airbnb marketplace analysis in `awesome-design-md/design-md/airbnb/DESIGN.md`. Use its marketplace interaction patterns while keeping Wedaje's own brand, language, and local context.

## Design principles

- Put people and their real photos first. Keep cards calm, readable, and easy to scan.
- Show the information needed to compare options early: name, area, activity, and rate.
- Keep the main action and the rate available on mobile while someone reads a profile.
- Use familiar, generously sized touch targets, clear focus states, and responsive layouts.
- Keep discovery controls close to results. Sorting should not be hidden inside the filter panel.
- Preserve a warm, clearly platonic tone in copy. Explain fees and booking terms before the user commits.

## Wedaje visual language

- Retain the current Wedaje green as the primary action and trust color. Use the existing neutral backgrounds, text colors, borders, and shadows from the app tokens.
- Use the app's existing display and body font stacks. Do not introduce Airbnb fonts or its red palette.
- Keep rounded cards and pills consistent with existing components; reserve stronger fills for selected states and primary actions.
- Use spacing that keeps people cards legible without making browsing unnecessarily long. On phones, maintain a two-column people grid where text remains readable.
- Support both English and Amharic. Avoid hard-coded copy where shared translations already exist.

## Marketplace patterns to apply

- Listing cards: photo, name, location, concise activity cues, and a prominent rate.
- Profile page: name, trust context, rate, and booking/message actions near the top; detailed information can follow.
- Mobile booking bar: keep the current message and booking actions together and show the hourly rate beside them.
- Browse controls: keep result count and sort choices visible, with detailed filters in a separate expandable panel.

## Accessibility and trust

- Keep controls keyboard reachable and visibly focused; do not rely on color alone for selected states.
- Provide meaningful image alternatives and preserve text contrast on image badges.
- Label new profiles clearly when ratings are absent, and show response or completed booking signals only when supported by data.
- Review public profile copy and activity claims before publication; keep safety guidance close to booking decisions.
