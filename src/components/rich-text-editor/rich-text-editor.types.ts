import type { RichTextEditorHost } from "./rich-text-editor-host";

export type RichTextEditorProps = {
	/** The HTML to show — or plain text from before this editor, which is shown as paragraphs. */
	value: string;
	/** The cleaned-up HTML after each edit, "" when empty. Not called for changes made through `value`. */
	onChange: (html: string) => void;
	placeholder?: string;
	/** The writing area's least height, in px; it grows with what is written. */
	minHeight?: number;
	/**
	 * The scrolling screen around it, from `useRichTextEditorHost`. Without it the
	 * phones' editor can end up under the keyboard and only loses focus when
	 * another field takes it. Unused on the web, where the browser does both.
	 */
	host?: RichTextEditorHost;
};
