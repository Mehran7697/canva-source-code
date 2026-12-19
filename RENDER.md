# PosterMaker on Render

Use the Node web service, not a static site.

- Build: bun install --frozen-lockfile && bun run build
- Start: bun run start -- --hostname 0.0.0.0
- Node: 24; Bun: 1.4.0.
- Set DATABASE_URL securely through Render. Set APP_ORIGIN to the final HTTPS origin.
- Start with a new PostgreSQL database. The app applies its schema on first connection.
- Do not add a local environment file or a database dump to the release branch.
- Configure SMTP separately if account verification or password reset emails are needed.
- The GitHub Pages poster stays separate; the editor does not replace its hosting.
