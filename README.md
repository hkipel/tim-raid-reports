# Raid reports

Paste a Warcraft Logs link and get five images for Hyjal Summit or the Barrow Deeps: raid awards, avoidable damage, boss debuff coverage, the raid leader's report and the wall of shame.

It is a plain website with no server. It has to be online to work: opening `index.html` straight from your computer will not. Everything runs in the visitor's browser, and each person signs in with their own Warcraft Logs account.

## Put it online (GitHub Pages, free)

1. Unzip the download.
2. On GitHub, make a new **public** repository, for example `hyjal-reports`.
3. Choose **uploading an existing file**, then drag in everything from inside the unzipped folder, including the `assets` and `fonts` folders. Commit.
4. Go to **Settings > Pages**. Under Branch pick `main` and `/ (root)`, then Save.
5. After a minute or two the site is at `https://YOUR-NAME.github.io/hyjal-reports/`.

## Connect it to Warcraft Logs (once)

1. Open your new site. It shows a setup box with the exact redirect URL to use.
2. Go to https://forever.warcraftlogs.com/api/clients/ and choose **Create Client**. Give it a name, paste the redirect URL, tick **Public Client** and create it.
3. In your repository, open `config.js`, click the pencil, and paste the client ID between the quotes on the `CLIENT_ID` line. Commit.

The setup box disappears and the link is ready to share. The client ID is meant to be public. Never put a client secret in these files.

## Settings

`config.js` also holds:

- `OPTIONAL_ENCHANTS`: slots shown on the wall of shame but not counted. Head and legs to start with.
- `KEEP_FULL_NAME`: raiders who go by both names.

`raids.js` holds each raid's bosses and avoidable abilities, plus the debuffs, potions and explosives. The raid is picked from the log. If a log has both, the one with more boss kills is shown and **Adjust** switches to the other.

## Good to know

- Warcraft Logs gives a set number of points each hour. The page shows how many are left, and when they run out it says so and counts down to the reset.
- Finished reports are kept in that browser, so opening one again uses no points.
- Pulls where nobody died count as resets and are left out. **Adjust** lets you change that, and fix anyone's role.
- Public and unlisted logs work. A private log may work for someone who can already see it on Warcraft Logs.
- `sample.json` is the December 30 raid, shown by **See an example**. To remove it, delete that file and the `example` button in `index.html`.
