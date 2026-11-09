/**
 * A job's description is kept as HTML — the job page, the website and the cards
 * all read it that way — but the job form edits it as plain text.
 */

import { normalizeFancyText } from "./fancy-text";

const NAMED_ENTITIES: Record<string, string> = {
	"&nbsp;": " ",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&apos;": "'",
	"&#39;": "'",
};

/**
 * The description as the text to edit: a paragraph or line break becomes a new
 * line, a list item a "• " line, any other tag is dropped. Reads both what the
 * form saves (`plainTextToDescription`) and what the old rich-text editor did.
 */
export function descriptionToPlainText(html: string | null | undefined) {
	if (!html) return "";
	return (
		normalizeFancyText(html)
			// A line break in the markup is only whitespace; tags are what break lines.
			.replace(/\r?\n/g, " ")
			// A paragraph holding just a <br> is one blank line, not two.
			.replace(/<p[^>]*>\s*<br\s*\/?>\s*<\/p>/gi, "<p></p>")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/<li[^>]*>/gi, "• ")
			.replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n")
			.replace(/<[^>]*>/g, "")
			.replace(/&(?:nbsp|lt|gt|quot|apos|#39);/g, (m) => NAMED_ENTITIES[m] ?? m)
			.replace(/&#(\d+);/g, (m, n) => {
				const code = Number(n);
				return code <= 0x10ffff ? String.fromCodePoint(code) : m;
			})
			// Last, or "&amp;lt;" would come out as "<" instead of "&lt;".
			.replace(/&amp;/g, "&")
			// The last paragraph's end is a terminator, not a blank line.
			.replace(/\n$/, "")
	);
}

/**
 * The text as the HTML to store: one `<p>` per line, an empty line as
 * `<p><br></p>`. Everything typed is escaped, so a "<" in the text stays text.
 * Blank text is no description at all.
 */
export function plainTextToDescription(text: string | null | undefined) {
	const value = (text ?? "").replace(/\r\n?/g, "\n");
	if (!value.trim()) return "";
	const escapeHtml = (line: string) =>
		line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	return value
		.split("\n")
		.map((line) => `<p>${line ? escapeHtml(line) : "<br>"}</p>`)
		.join("");
}
