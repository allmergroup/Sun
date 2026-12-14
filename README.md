# Sun

Today's sunset, compared with yesterday, one week ago and one month ago, in the Allmer house style.
Single standalone `index.html`, no build step, no dependencies.

## Features

- Today's sunset time, sunrise, daylight and average temperature.
- How much later or earlier the sun sets **today** than it did then, how much more or less daylight
  there is, and how much warmer or colder the day is.
- "Toward the Equinox": how fast the days are changing and how that speed builds, with a year-long curve.
- Pick a city, enter coordinates or use your location.

## Usage

Open `index.html` in any modern browser.

Sun times are calculated on the device (NOAA solar formulas). Temperatures come from
[Open-Meteo](https://open-meteo.com/), which receives the chosen coordinates rounded to two decimals.

## Widget

`widget/` holds an experimental iPhone widget for the Claude app (sun times only, no temperature).
It has not yet been run on a real iPhone.

---

© Allmer Group
