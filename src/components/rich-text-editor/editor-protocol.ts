/**
 * What the editor page and the screen say to each other.
 *
 * The editor is a small HTML page — a WebView on the phones, an iframe on the
 * web — so the two sides talk by message, as JSON strings. The same page and the
 * same messages serve both.
 */

export type EditorCommand = "bold" | "italic" | "heading" | "ul" | "ol";
export type ActiveFormats = Partial<Record<EditorCommand, boolean>>;

/** Page → screen. */
export type EditorToHost =
	| { type: "ready" }
	/** The person edited: the cleaned-up HTML, or "" when nothing is written. */
	| { type: "change"; html: string }
	/** How tall the content is, so the frame can grow with it instead of scrolling inside. */
	| { type: "height"; value: number }
	/** Which formats the caret is in, for the toolbar's highlighted buttons. */
	| { type: "state"; active: ActiveFormats }
	/** The writing area gained or lost focus — the keyboard opens or closes with it. */
	| { type: "focus" }
	| { type: "blur" }
	/** Where the caret's line is, in px from the top of the page, while it has focus. */
	| { type: "caret"; top: number; bottom: number }
	/** Web only: a mouse wheel over the frame, in px, for the page around it to scroll by. */
	| { type: "wheel"; dx: number; dy: number };

/** Screen → page. */
export type HostToEditor =
	| { type: "cmd"; name: EditorCommand }
	/** Replaces the content, for a value that changed from outside (a reset, a loaded job). */
	| { type: "set"; html: string }
	/** Gives up focus, which closes the keyboard — for a tap outside the editor. */
	| { type: "blur" };

/** An iframe's messages share the window with everything else on the page; this marks ours. */
export const WEB_MESSAGE_PREFIX = "jf-editor:";
