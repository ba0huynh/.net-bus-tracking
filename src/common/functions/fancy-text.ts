/**
 * Text pasted from social posts is often "styled" with Unicode: 𝐁𝐨𝐥𝐝, 𝘐𝘵𝘢𝘭𝘪𝘤 and
 * the like are letters from the Mathematical Alphanumeric Symbols block, not
 * bold or italic text. The app's fonts have no glyphs for them, and no glyphs
 * for Vietnamese marks stacked on them either, so "𝐓𝐮𝐲𝐞̂̉𝐧" shows as boxes.
 *
 * Each such letter, with the combining marks after it, is turned into the plain
 * letter (and composed, so "e" + "ˆ" + "?" becomes "ể"). Nothing else is touched:
 * a blanket NFKC would also rewrite "½", "…" and full-width forms.
 */
const STYLED_RUN = /[\u{1D400}-\u{1D7FF}][̀-ͯ]*/gu;
const HAS_STYLED = /[\u{1D400}-\u{1D7FF}]/u;

export function normalizeFancyText(text: string): string;
export function normalizeFancyText(text: null | undefined): null | undefined;
export function normalizeFancyText(text: string | null | undefined) {
	if (!text || !HAS_STYLED.test(text)) return text;
	return text.replace(STYLED_RUN, (run) => run.normalize("NFKC"));
}
