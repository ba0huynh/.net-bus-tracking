const cleanHtml = (text: string) => {
	if (!text) return "";
	return (
		text
			.replace(/\r\n|\r|\n/g, "<br>")
			// strip attributes from div but keep the tag (it provides line breaks)
			.replace(/<div[^>]*>/gi, "<div>")
			// unwrap font tags but keep content
			.replace(/<font[^>]*>/gi, "")
			.replace(/<\/font>/gi, "")
			// strip style/class/color/face attributes from any remaining tags
			.replace(/\s*style="[^"]*"/gi, "")
			.replace(/\s*class="[^"]*"/gi, "")
			// unwrap spans
			.replace(/<span[^>]*>/gi, "")
			.replace(/<\/span>/gi, "")
			// collapse 3+ br
			.replace(/(<br\s*\/?>\s*){3,}/gi, "<br><br>")
	);
};
export default cleanHtml;
