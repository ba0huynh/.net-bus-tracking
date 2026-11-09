import { Linking, Platform } from "react-native";

/**
 * Anything in running text that looks like a web address — "https://…",
 * "www.…", or a bare domain like "zalo.me/abc" or "facebook.com/page" — made
 * into a link, a job description's Google Maps link above all. A bare domain
 * needs a known ending ("shop.vn" yes, "t7.cn" no), so abbreviations and
 * numbers are left alone, and an e-mail address is not a link.
 */
const TLDS =
	"com|vn|net|org|me|io|app|info|edu|gov|biz|co|xyz|store|shop|online|site|link|page|ly|asia|tv|dev|ai|gl";
const URL_PATTERN = new RegExp(
	`https?:\\/\\/[^\\s<>"']+|www\\.[^\\s<>"']+|(?:[a-z0-9-]+\\.)+(?:${TLDS})(?![\\p{L}\\p{N}_-])(?:[/?#][^\\s<>"']*)?`,
	"giu",
);
/** Before a match, these mean it is the middle of a word, or an e-mail address. */
const GLUED = /[\p{L}\p{N}@_./-]/u;
const TRAILING = /[.,;:!?)\]]+$/;

/** `text` is what was written; `url` is where it goes (with "https://" added). */
export type TextPart = { text: string; url?: string };

const hrefOf = (written: string) =>
	/^https?:\/\//i.test(written) ? written : `https://${written}`;

/** The text cut into plain runs and links, in order. */
export function splitLinks(text: string): TextPart[] {
	const parts: TextPart[] = [];
	let last = 0;
	for (const match of text.matchAll(URL_PATTERN)) {
		const written = match[0].replace(TRAILING, "");
		const start = match.index ?? 0;
		if (!written || start < last) continue;
		if (start > 0 && GLUED.test(text[start - 1] ?? "")) continue;
		if (start > last) parts.push({ text: text.slice(last, start) });
		parts.push({ text: written, url: hrefOf(written) });
		last = start + written.length;
	}
	if (last < text.length) parts.push({ text: text.slice(last) });
	return parts;
}

/**
 * The HTML with each address in its text wrapped in `<a>`. Tags, their
 * attributes and text already inside a link are left alone.
 */
export function linkifyHtml(html: string): string {
	let inLink = 0;
	return html
		.split(/(<[^>]*>)/)
		.map((piece) => {
			if (piece.startsWith("<")) {
				if (/^<a[\s>]/i.test(piece)) inLink++;
				else if (/^<\/a>/i.test(piece)) inLink = Math.max(0, inLink - 1);
				return piece;
			}
			if (inLink > 0) return piece;
			// "&nbsp;" is a space in the page, not part of the address before it.
			return piece
				.split(/(&nbsp;)/)
				.map((segment) =>
					splitLinks(segment)
						.map((part) =>
							part.url ? `<a href="${part.url}">${part.text}</a>` : part.text,
						)
						.join(""),
				)
				.join("");
		})
		.join("");
}

/** Opens an address outside the app: a new tab on the web. */
export function openLink(url: string) {
	if (Platform.OS === "web") {
		window.open(url, "_blank", "noopener,noreferrer");
		return;
	}
	Linking.openURL(url).catch(() => {});
}
