# Deploy: auto-update on a server Mac

`docker-compose.yml` runs the image GitHub Actions publishes to `ghcr.io/sushilsainju/reels-studio:latest`
(`.github/workflows/docker.yml`, on every push to `main` that touches `app/`). These two files keep a Mac
that runs it up to date without anyone logging in to deploy.

| File | What it does |
| --- | --- |
| `reels-studio-update` | Pulls the code (`--ff-only`) and the image; restarts the containers and prunes the old image only when either changed; checks the web app answers. Logs only changes and errors to `~/Library/Logs/reels-studio-update.log`. |
| `com.reels-studio.autoupdate.plist` | launchd job: runs the script every 5 minutes and at login, at low priority. |

Both assume the clone is at `~/Documents/Work/reels-studio` and the user is `sushil`: change the paths first on another setup.

## Install

The job pulls from GHCR with the logged-in user's credentials (`docker login ghcr.io`, or the `gh` credential helper with the
`read:packages` scope), so it runs as a LaunchAgent in that user's session, and only while someone is logged in.

```sh
cp deploy/reels-studio-update ~/.local/bin/ && chmod 755 ~/.local/bin/reels-studio-update
mkdir -p ~/Library/LaunchAgents && cp deploy/com.reels-studio.autoupdate.plist ~/Library/LaunchAgents/
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.reels-studio.autoupdate.plist
```

The installed copy does not follow this folder: after changing the script here, copy it to `~/.local/bin` again.

- Run now: `launchctl kickstart -k gui/$(id -u)/com.reels-studio.autoupdate`
- Pause: `launchctl bootout gui/$(id -u)/com.reels-studio.autoupdate`
- Status: `launchctl print gui/$(id -u)/com.reels-studio.autoupdate | grep -E "state|last exit"`
