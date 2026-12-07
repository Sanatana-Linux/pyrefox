# Logins & passwords page

A replacement for `about:logins` with:

- list, search and sort (site, username, last used, date created, times used, password changed)
- filters: all, alerts, never used, unused for a year
- per-row reveal, edit and copy
- checkbox multi-select with bulk delete and bulk export
- import from CSV or JSON, export to CSV, JSON or HTML

Password reveal and export ask for OS or primary-password re-authentication, as `about:logins` does. The authentication lasts 5 minutes.

![Logins page (screenshot taken in an empty test profile)](screenshots/03-logins.png)

**Source:** `src/pages/logins/logins.{ts,html,css}`, a Lit port of the theme's `resources/logins/logins.mjs`, served at `chrome://pyrefox/content/logins/logins.html`.

## How it opens

`PyrefoxRedirects` patches `LoginHelper.openPasswordManager` once per app, so every "Passwords" entry point opens this page.

| Pref | Default | Meaning |
|---|---|---|
| `pyrefox.logins.page.enabled` | `true` | Open this page instead of `about:logins` |
