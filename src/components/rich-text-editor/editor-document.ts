import { WEB_MESSAGE_PREFIX } from "./editor-protocol";

/**
 * The editor itself: one HTML page with a `contenteditable` area, and a script
 * that keeps what it holds to a few tags the app can draw (`RenderHTML` in
 * `components/ui`): paragraphs, bold, italic, one heading level and lists.
 * Anything else — pasted styling, spans, fonts — is unwrapped or dropped, so the
 * text saved for a job is always that small, safe set.
 */

export type EditorColors = {
	text: string;
	muted: string;
};

/** Plain text written before this editor existed has no tags; it is made into paragraphs. */
export function toEditorHtml(value: string | null | undefined) {
	const text = value ?? "";
	if (!text.trim()) return "";
	if (/<\/?[a-z][\s\S]*>/i.test(text)) return text;
	const escape = (line: string) =>
		line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	return text
		.split(/\r?\n/)
		.map((line) => `<p>${line ? escape(line) : "<br>"}</p>`)
		.join("");
}

export function buildEditorDocument({
	html,
	placeholder,
	minHeight,
	colors,
}: {
	html: string;
	placeholder: string;
	minHeight: number;
	colors: EditorColors;
}) {
	// JSON inside a <script> must not be able to close it.
	const json = (value: unknown) =>
		JSON.stringify(value).replace(/</g, "\\u003c");

	return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>
  html, body { margin: 0; padding: 0; background: transparent; }
  body { font-family: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; font-size: 14px; line-height: 22px; color: ${colors.text}; }
  #e { outline: none; min-height: ${minHeight}px; padding: 12px; box-sizing: border-box; word-break: break-word; -webkit-user-select: text; user-select: text; }
  #e:empty:before { content: attr(data-placeholder); color: ${colors.muted}; pointer-events: none; }
  #e p { margin: 0 0 8px; }
  #e h3 { margin: 0 0 8px; font-size: 16px; line-height: 24px; font-weight: 700; }
  #e ul, #e ol { margin: 0 0 8px; padding-left: 22px; }
  #e li { margin: 0; }
</style>
</head>
<body>
<div id="e" contenteditable="true" data-placeholder=${json(placeholder)}></div>
<script>
(function () {
  var ed = document.getElementById("e");
  var PREFIX = ${json(WEB_MESSAGE_PREFIX)};
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {}

  function send(message) {
    var text = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else parent.postMessage(PREFIX + text, "*");
  }

  // Kept as they are; B, I, DIV and the other heading levels become the ones the app draws.
  var KEEP = { P: 1, STRONG: 1, EM: 1, H3: 1, UL: 1, OL: 1, LI: 1 };
  var RENAME = { B: "STRONG", I: "EM", DIV: "P", H1: "H3", H2: "H3", H4: "H3", H5: "H3", H6: "H3" };
  var BLOCK = { P: 1, H3: 1, UL: 1, OL: 1 };

  function copy(from, to) {
    for (var n = from.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) { to.appendChild(document.createTextNode(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      var tag = RENAME[n.tagName] || n.tagName;
      if (tag === "BR") { to.appendChild(document.createElement("br")); continue; }
      if (!KEEP[tag]) { copy(n, to); continue; } // a span, a font, ...: keep its text, drop the wrapper
      var el = document.createElement(tag.toLowerCase());
      copy(n, el);
      to.appendChild(el);
    }
  }

  function cleanHtml() {
    var flat = document.createElement("div");
    copy(ed, flat);
    // Browsers put a list or heading inside the paragraph the caret was in, which is
    // not valid HTML: lift them out so the paragraph's own text stays a paragraph.
    var nested = flat.querySelectorAll("p");
    for (var i = 0; i < nested.length; i++) {
      var para = nested[i];
      if (!para.querySelector("ul, ol, h3, p")) continue;
      var parent = para.parentNode;
      while (para.firstChild) parent.insertBefore(para.firstChild, para);
      parent.removeChild(para);
    }
    // Text typed before the first Enter sits straight in the editor: gather it into a paragraph.
    var out = document.createElement("div");
    var run = null;
    for (var n = flat.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 1 && BLOCK[n.tagName]) { run = null; out.appendChild(n.cloneNode(true)); continue; }
      if (!run) { run = document.createElement("p"); out.appendChild(run); }
      run.appendChild(n.cloneNode(true));
    }
    // A line break left at the end of a paragraph that has text is the browser's
    // placeholder for the caret, and would draw as a blank line.
    var paragraphs = out.querySelectorAll("p");
    for (var j = 0; j < paragraphs.length; j++) {
      var p = paragraphs[j];
      while (p.lastChild && p.lastChild.nodeName === "BR" && p.textContent.trim()) p.removeChild(p.lastChild);
    }
    // Empty paragraphs at the end are only the caret's line.
    while (out.lastChild && out.lastChild.nodeName === "P" && !out.lastChild.textContent.trim()) {
      out.removeChild(out.lastChild);
    }
    return out.textContent.trim().length > 0 ? out.innerHTML : "";
  }

  function active() {
    var block = "";
    try { block = String(document.queryCommandValue("formatBlock")).toLowerCase(); } catch (e) {}
    return {
      bold: !!document.queryCommandState("bold"),
      italic: !!document.queryCommandState("italic"),
      ul: !!document.queryCommandState("insertUnorderedList"),
      ol: !!document.queryCommandState("insertOrderedList"),
      heading: block === "h3" || block === "h1" || block === "h2"
    };
  }

  var lastHeight = 0;
  function reportHeight() {
    var h = Math.ceil(ed.getBoundingClientRect().height);
    if (h !== lastHeight) { lastHeight = h; send({ type: "height", value: h }); }
  }
  function changed() {
    send({ type: "change", html: cleanHtml() });
    reportHeight();
  }

  // Where the caret's line is, so the screen can keep it above the keyboard. A
  // collapsed range on an empty line has no box, so its block's box stands in.
  var lastCaret = "";
  function reportCaret() {
    if (document.activeElement !== ed) return;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    var range = sel.getRangeAt(0);
    var rect = range.getClientRects()[0] || range.getBoundingClientRect();
    if (!rect || (rect.top === 0 && rect.bottom === 0)) {
      var node = sel.focusNode;
      if (node && node.nodeType === 3) node = node.parentNode;
      if (!node || !node.getBoundingClientRect) return;
      rect = node.getBoundingClientRect();
    }
    // From the top of the page, not of what is showing: when a line is added the
    // page is briefly taller than the frame and the browser scrolls it inside,
    // which would make every position after that read too small.
    var offset = window.pageYOffset || document.documentElement.scrollTop || 0;
    var top = Math.round(rect.top + offset), bottom = Math.round(rect.bottom + offset);
    var key = top + ":" + bottom;
    if (key === lastCaret) return;
    lastCaret = key;
    send({ type: "caret", top: top, bottom: bottom });
  }

  ed.addEventListener("input", function () { changed(); reportCaret(); });
  document.addEventListener("selectionchange", function () {
    send({ type: "state", active: active() });
    reportCaret();
  });
  window.addEventListener("resize", reportHeight);
  // Web only: a wheel over an iframe never reaches the page around it, so the
  // form would stop scrolling under the cursor. Hand it to the host instead.
  if (!window.ReactNativeWebView) {
    window.addEventListener("wheel", function (event) {
      var unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      send({ type: "wheel", dx: event.deltaX * unit, dy: event.deltaY * unit });
    }, { passive: true });
  }
  // The frame grows with the text and the screen around it scrolls, so this page
  // never scrolls itself. If the browser scrolls it to reveal the caret before the
  // frame has grown, put it back: left shifted, the top of the text is cut off.
  window.addEventListener("scroll", function () {
    if (window.pageYOffset) window.scrollTo(0, 0);
  });
  ed.addEventListener("focus", function () {
    lastCaret = "";
    send({ type: "focus" });
    reportCaret();
  });
  ed.addEventListener("blur", function () { send({ type: "blur" }); });

  // Backspace at the very start of a list item takes it out of the list (it becomes
  // a paragraph) instead of joining it to the item above — the way every editor
  // does, and the only way to get rid of an empty bullet. A second Backspace then
  // joins the paragraph to what is above, as usual. \`beforeinput\` rather than
  // \`keydown\`: soft keyboards on Android report Backspace there as key 229.
  ed.addEventListener("beforeinput", function (event) {
    if (event.inputType !== "deleteContentBackward") return;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
    var item = sel.anchorNode;
    while (item && item !== ed && !(item.nodeType === 1 && item.tagName === "LI")) item = item.parentNode;
    if (!item || item === ed) return;
    var before = document.createRange();
    before.selectNodeContents(item);
    before.setEnd(sel.anchorNode, sel.anchorOffset);
    if (before.toString() !== "") return; // something is before the caret: delete it as usual
    event.preventDefault();
    var ordered = item.parentNode && item.parentNode.tagName === "OL";
    document.execCommand(ordered ? "insertOrderedList" : "insertUnorderedList");
    changed();
    send({ type: "state", active: active() });
  });

  // Pasted formatting is not wanted: take the text, line by line.
  ed.addEventListener("paste", function (event) {
    event.preventDefault();
    var text = (event.clipboardData || window.clipboardData).getData("text/plain") || "";
    text.split(/\\r?\\n/).forEach(function (line, i) {
      if (i > 0) document.execCommand("insertParagraph");
      if (line) document.execCommand("insertText", false, line);
    });
  });

  function run(name) {
    ed.focus();
    if (name === "bold") document.execCommand("bold");
    else if (name === "italic") document.execCommand("italic");
    else if (name === "ul") document.execCommand("insertUnorderedList");
    else if (name === "ol") document.execCommand("insertOrderedList");
    else if (name === "heading") {
      var current = "";
      try { current = String(document.queryCommandValue("formatBlock")).toLowerCase(); } catch (e) {}
      document.execCommand("formatBlock", false, current === "h3" ? "p" : "h3");
    }
    changed();
    send({ type: "state", active: active() });
  }

  function onMessage(event) {
    var data = event.data;
    if (typeof data !== "string") return;
    var message;
    try { message = JSON.parse(data); } catch (e) { return; }
    if (message.type === "cmd") run(message.name);
    else if (message.type === "set") { ed.innerHTML = message.html || ""; reportHeight(); }
    else if (message.type === "blur") {
      // Dropping the selection too: on iOS a caret left behind keeps the keyboard up.
      ed.blur();
      var sel = window.getSelection();
      if (sel) sel.removeAllRanges();
    }
  }
  window.addEventListener("message", onMessage);   // iOS WebView and the browser
  document.addEventListener("message", onMessage); // Android WebView

  ed.innerHTML = ${json(html)};
  reportHeight();
  send({ type: "ready" });
})();
</script>
</body>
</html>`;
}
