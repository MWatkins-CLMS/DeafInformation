// Leaflet (lib/leaflet, the map library) is loaded only by the pages that show a map — イベント, 仕事,
// 地図で探す and イベントを作る — so the other pages don't download it. Loaded once, then kept.

let loading = null;

/** Resolves when window.L is ready. Rejects if the files could not be loaded (it can be tried again). */
export function loadLeaflet() {
	if (window.L) return Promise.resolve(window.L);
	loading ??= new Promise((resolve, reject) => {
		const css = document.createElement("link");
		css.rel = "stylesheet";
		css.href = "lib/leaflet/leaflet.css";
		const script = document.createElement("script");
		script.src = "lib/leaflet/leaflet.js";
		script.onload = () => resolve(window.L);
		script.onerror = () => { loading = null; css.remove(); script.remove(); reject(new Error("leaflet")); };
		document.head.append(css, script);
	});
	return loading;
}
