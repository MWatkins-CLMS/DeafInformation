// 手話の動画・画像 (sign-language videos and pictures) for the site (js/views/sign.js). Two kinds of places:
//
//  • Backgrounds — buttons and hero banners. The GIF or video fills the background (a dark layer keeps the
//    text readable). With nothing listed, they look as usual; hovering one shows its name.
//      link:<address>     every button that goes to that page        e.g. link:#/medical, link:#/map?type=clinic
//      page:<address>     a page's big hero banner                    e.g. page:#/, page:#/gov, page:#/medical
//      text:banner.<id>   a side banner on a landing page            e.g. text:banner.undecided-title
//      text:strip.<id>    a narrow strip banner                       e.g. text:strip.home-strip-title
//
//  • Spaces — next to explanations (page explanations without a hero, info cards, life-event steps, 医療 words,
//    prefecture sections). Empty ones show a dashed box with their name.
//      page:<address>     the explanation at the top of a page        e.g. page:#/gov/Welfare, page:#/life/move
//      text:<name>        one piece of explanation                     e.g. text:medical.word.食後, text:life.move.2
//
// To add one: put the file in docs/media/jsl/, then add a line below with its name:
//   "link:#/medical":   { image: "media/jsl/medical.gif" },                                  // a GIF (loops)
//   "page:#/":          { video: "media/jsl/top.mp4", poster: "media/jsl/top.jpg" },         // or an MP4 video
//   "text:life.hospital.1": { image: "media/jsl/hospital-step1.png", alt: "…" },           // a picture, with a description
// For backgrounds, add  still: "media/jsl/….jpg"  to show a still picture to people who turn off animations.
// Short MP4s are much smaller than GIFs for the same clip. The same name in several places shows the same file.

/** Show the empty spaces (with their names) while the videos are being made; false hides them. */
export const SHOW_EMPTY_SIGN_SPACES = true;

export const SIGN_MEDIA = {
	// "link:#/medical": { image: "media/jsl/medical.gif" },
};
