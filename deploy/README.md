# Deploy: auto-update on a server Mac

`docker-compose.yml` runs the image GitHub Actions publishes to `ghcr.io/sushilsainju/reels-studio:latest`
(`.github/workflows/docker.yml`, on every push to `main` that touches `app/`). These two files keep a Mac
that runs it up to date without anyone logging in to deploy.

| File | What it does |
| --- | --- |
| `reels-studio-update` | Pulls the code (`--ff-only`) and the image; restarts the containers and prunes the old image only when either changed; checks the web app answers. Logs only changes and errors to `~/Library/Logs/reels-studio-update.log`. |
| `com.reels-studio.autoupdate.plist` | launchd job: runs the script every 5 minutes and at login, at low priority. |

Their paths are placeholders (`__REPO__`, `__HOME__`) that the install commands below fill in with the clone's folder and your home folder.

## Install

The job pulls from GHCR with the logged-in user's credentials (`docker login ghcr.io`, or the `gh` credential helper with the
`read:packages` scope), so it runs as a LaunchAgent in that user's session, and only while someone is logged in.

Run these from the repository folder:

```sh
mkdir -p ~/.local/bin ~/Library/LaunchAgents
sed "s#__REPO__#$PWD#" deploy/reels-studio-update > ~/.local/bin/reels-studio-update && chmod 755 ~/.local/bin/reels-studio-update
sed "s#__HOME__#$HOME#g" deploy/com.reels-studio.autoupdate.plist > ~/Library/LaunchAgents/com.reels-studio.autoupdate.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.reels-studio.autoupdate.plist
```

The installed copy does not follow this folder: after changing the script here, run the `sed` line for it again.

- Run now: `launchctl kickstart -k gui/$(id -u)/com.reels-studio.autoupdate`
- Pause: `launchctl bootout gui/$(id -u)/com.reels-studio.autoupdate`
- Status: `launchctl print gui/$(id -u)/com.reels-studio.autoupdate | grep -E "state|last exit"`
