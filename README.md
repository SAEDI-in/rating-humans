# Rating Humans

A SAEDI Labs project to discover, rate, and compare public figures using Wikimedia data.

[Open the app](https://saedi.in/open-source/rating-humans) · [Join the free Labs office](https://saedi.in/labs/rating-humans) · [Browse issues](https://github.com/SAEDI-in/rating-humans/issues)

## Run the frontend

Install Node.js and run `npm ci` followed by `npm run dev`. Open http://localhost:3000.
Set `API_ORIGIN` to a reachable SAEDI API. The default is http://localhost:8000.

The backend directory contains the Rating Humans implementation and tests for the SAEDI
host. It depends on SAEDI's PostgreSQL schema, session and guest identity services, and
API middleware. Use a SAEDI development API for an end-to-end preview. The two bundled
football profiles render without that API, while search, ratings and comments need it.

## Contribute

Fork this repository, create a branch, and open a pull request against main.
For bugs, include reproduction steps. For interface changes, include screenshots.
Run `npm run typecheck` with Next.js development running before opening a PR.

## Credits

Code is MIT licensed. The bundled portraits have separate CC BY-SA 3.0 licenses.
See the [Messi portrait](https://commons.wikimedia.org/wiki/File:Lionel_Messi_20180626.jpg)
by Кирилл Венедиктов and the
[Ronaldo portrait](https://commons.wikimedia.org/wiki/File:Cristiano_Ronaldo_2018.jpg)
by Анна Нэсси. Both are from soccer.ru via Wikimedia Commons.
Imported Wikipedia excerpts and Commons photos display their license and source in the app.
