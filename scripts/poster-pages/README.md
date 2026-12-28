# GitHub Pages — one link per poster

In PosterMaker on this computer, open a personal poster and choose **اشتراک‌گذاری → انتشار عمومی پوستر**.
The editor saves the poster first. GitHub serves the saved snapshot at:

`https://mehran7697.github.io/canva-source-code/posters/p-<design-id-without-hyphens>/`

- Drafts and later edits remain local until you click publish again. Republishing updates the same link.
- The original six-page poster URL remains independent and unchanged.
- The public URL doesn't require your editor or database to stay running. The app builds and pushes only the chosen poster and shared static viewer files.
- A public snapshot is visible in the public GitHub repository and its history. Turning off the editor's local share link or deleting the local design won't remove a previously published snapshot.
- The button is enabled only with `POSTER_PAGES_PUBLISH=1` in the local environment, same-origin loopback access, a signed-in account that owns the personal design, and the saved revision. Existing Git credentials need push access to the configured repository; no token is sent to the browser or written into the published files.
- Static viewer releases are shared between posters using the same build. Poster content goes under `posters/`; viewer assets go under `poster-runtime/`. The `main` branch is not changed.
