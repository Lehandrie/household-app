# Household app

A small shared home app: plans, money, meals, chores and notes. It installs to a phone's home screen and works offline.

This repository holds only the app's code and made-up sample data. Real household data is kept in a separate private repository, which each phone reaches with its own key. Never put personal data or keys here.

After changing any file, run `node tools/build.cjs` so installed phones pick up the update. Tests: `node tools/test-merge.cjs` and `node tools/test-phones.cjs`.

Fonts: Caprasimo and Nunito, under the SIL Open Font License (see `fonts/`).

## Till slips

Slip photos are read on the phone itself by [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0, in `ocr/` with its licences). No reading service is used. Photos are saved to `slips/<year-month>/` in the private data repository.
