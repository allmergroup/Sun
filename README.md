# Sun

Today's sunset, compared with yesterday, one week ago and one month ago, in the Allmer house style.
Single standalone `index.html`, no build step, no dependencies.

## Features

- Today's sunset time, sunrise, daylight and the usual temperature for the date.
- How much later or earlier the sun sets **today** than it did then, how much more or less daylight
  there is, and, against a week and a month ago, how much warmer or colder it is on average.
- Three and six months ago, in a section you can open.
- Milestones: shortest and longest day, earliest and latest sunset and sunrise, equinoxes, clock changes,
  and the coldest and warmest day on average.
- "Toward the Equinox": how fast the days are changing and how that speed builds, with a year-long curve.
- Civil, nautical and astronomical twilight for every day, with the sun's angle, and where it stands now.
- A calendar page: go through the months, each day drawn as a 24-hour bar of day, twilight and night,
  or all twelve months at once as averages.
- Pick a city, enter coordinates or use your location.

## Usage

Open `index.html` in any modern browser.

Sun times are calculated on the device (NOAA solar formulas). Temperatures come from
[Open-Meteo](https://open-meteo.com/) (every day since 1940), which receives the chosen coordinates
rounded to two decimals.

## Widget

`widget/` holds an experimental iPhone widget for the Claude app (sun times only, no temperature).
It has not yet been run on a real iPhone.

---

© Allmer Group
