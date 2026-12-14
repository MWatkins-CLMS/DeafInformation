// 手話の動画・画像 (sign-language videos and pictures) for the spaces across the site (js/views/sign.js).
//
// To add one: put the file in docs/media/jsl/, then add a line below with the space's name. Each empty space
// shows its name (e.g. "link:#/medical"), so you can see which name to use.
//
//   "page:#/medical":   { video: "media/jsl/medical-page.mp4" },             // a video (MP4, plays with controls)
//   "link:#/medical":   { video: "media/jsl/medical.mp4", poster: "media/jsl/medical.jpg" },  // a button: loops
//   "text:life.hospital.1": { image: "media/jsl/hospital-step1.png" },     // a picture (PNG, JPG, GIF, WebP)
//   add  alt: "…"  to describe a picture for screen readers (videos use the text around them).
//
// Names:
//   page:<address>   the explanation at the top of a page          e.g. page:#/gov/Welfare, page:#/life/move
//   link:<address>   every button and link card that goes there    e.g. link:#/map?type=clinic
//   text:<name>      one piece of explanation                        e.g. text:medical.word.食後, text:life.move.2
// The same name used in several places shows the same video in each.

/** Show the empty spaces (with their names) while the videos are being made; false hides them. */
export const SHOW_EMPTY_SIGN_SPACES = true;

export const SIGN_MEDIA = {
	// "page:#/": { video: "media/jsl/top.mp4" },
};
