# Security

## How the dashboard is meant to run

- It runs on **your own computer** and keeps everything in one database file there. There is no account, no cloud and no tracking.
- One password (`APP_PASSWORD` in `.env.local`) unlocks it. After 10 wrong passwords in 15 minutes, logging in pauses for a while.
- Keys and passwords you save on the Settings page are encrypted with a key file (`prisma/settings.key`) that never leaves your computer.
- It is served over plain `http` for use at home. **Do not open port 3000 to the internet** (no port forwarding on your router). To use it away from home, use a private network such as Tailscale (see the README), which encrypts the connection.

## Reporting a problem

If you find a security problem, please do not open a public issue. Use **Report a vulnerability** on the repository's **Security** tab on GitHub (private vulnerability reporting), with the steps to reproduce it. You will get an answer as soon as possible.

Only the newest version gets fixes, so update first (`scripts\windows\update-dashboard.ps1`) and check whether the problem is still there.
