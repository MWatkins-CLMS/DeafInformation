# 手話の動画・画像 (sign-language videos and pictures)

Put the site's sign-language videos and pictures in this folder, then list each one in
[`js/sign-media.js`](../../js/sign-media.js) under the name of the space it belongs to.

- Every space on the site shows its name while it is empty (for example `link:#/medical` or
  `text:life.hospital.1`). Copy that name into `sign-media.js`.
- Videos: MP4 (H.264) plays everywhere. Keep them short and small (under ~5 MB); they have no sound.
  A `poster` picture (JPG) is shown before a video plays.
- Pictures: PNG, JPG, GIF or WebP. Add `alt` to describe a picture.
- After adding files, run `node docs/tools/stamp-versions.mjs` as usual, then commit.
- To hide the empty spaces until the videos are ready, set `SHOW_EMPTY_SIGN_SPACES = false` in `sign-media.js`.
