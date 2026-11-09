import {
	type StyleProp,
	type TextStyle,
	useWindowDimensions,
} from "react-native";
import RenderHtml, { defaultSystemFonts } from "react-native-render-html";
import { normalizeFancyText } from "@/common/functions/fancy-text";
import { linkifyHtml, openLink } from "@/common/functions/text-links";
import { FONT } from "@/common/styles/font";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";

// It falls back to a generic font for any family not listed here.
const SYSTEM_FONTS = [...defaultSystemFonts, ...Object.values(FONT)];

// Each weight is its own file, so bold is a family and the weight itself is
// turned off — see `withFont`.
const bold = (color: string) => ({
	fontFamily: FONT.extraBold,
	fontWeight: "normal" as const,
	color,
});
const heading = (color: string) => ({
	fontFamily: FONT.bold,
	fontWeight: "normal" as const,
	color,
});

export function stripHtmlToText(html: string): string {
	if (!html) return "";
	return html
		.replace(/<br\s*\/?>/gi, " ")
		.replace(/<\/p>/gi, " ")
		.replace(/<[^>]*>/g, " ")
		.replace(/&nbsp;/g, " ")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/\s+/g, " ")
		.trim();
}

export interface RenderHTMLProps {
	html: string;
	numberOfLines?: number;
	style?: StyleProp<TextStyle>;
}

export default function RenderHTML({
	html: rawHtml,
	numberOfLines,
	style,
}: RenderHTMLProps) {
	// Styled Unicode letters ("𝐓𝐮𝐲𝐞̂𝐧") have no glyphs in the app's fonts.
	const html = normalizeFancyText(rawHtml);
	const { width } = useWindowDimensions();
	const { colors } = useTheme();

	if (numberOfLines !== undefined) {
		return (
			<Text
				numberOfLines={numberOfLines}
				ellipsizeMode="tail"
				style={[
					{
						color: colors.text,
						fontFamily: FONT.regular,
						fontSize: 14,
						lineHeight: 22,
					},
					style,
				]}
			>
				{stripHtmlToText(html)}
			</Text>
		);
	}

	return (
		<RenderHtml
			ignoredDomTags={["font"]}
			// Rendered non-selectable by default, which is `user-select: none` on web.
			defaultTextProps={{ selectable: true }}
			// Text pasted into a description often carries its own `font-family`
			// (Arial, Calibri, ...) in an inline style, and that beats everything
			// below. The app's typeface is not the writer's choice.
			ignoredStyles={["fontFamily"]}
			systemFonts={SYSTEM_FONTS}
			contentWidth={width}
			// A Maps link pasted into a description is plain text: made tappable.
			source={{
				html: linkifyHtml(html),
			}}
			renderersProps={{ a: { onPress: (_event, href) => openLink(href) } }}
			baseStyle={{
				color: colors.text,
				fontFamily: FONT.regular,
				fontSize: 14,
				lineHeight: 22,
			}}
			tagsStyles={{
				p: {
					color: colors.text,
					fontFamily: FONT.regular,
					fontSize: 14,
					lineHeight: 22,
					marginTop: 0,
					marginBottom: 0,
				},
				strong: bold(colors.text),
				b: bold(colors.text),
				h1: { ...heading(colors.text), marginTop: 8, marginBottom: 4 },
				h2: { ...heading(colors.text), marginTop: 8, marginBottom: 4 },
				h3: { ...heading(colors.text), marginTop: 6, marginBottom: 4 },
				h4: { ...heading(colors.text), marginTop: 6, marginBottom: 4 },
				h5: { ...heading(colors.text), marginTop: 4, marginBottom: 2 },
				h6: { ...heading(colors.text), marginTop: 4, marginBottom: 2 },
				em: { fontStyle: "italic" },
				i: { fontStyle: "italic" },
				div: {
					color: colors.text,
					fontFamily: FONT.regular,
					fontSize: 14,
					lineHeight: 22,
					marginTop: 0,
					marginBottom: 0,
				},
				ul: { marginTop: 0, marginBottom: 8, fontFamily: FONT.regular },
				ol: { marginTop: 0, marginBottom: 8, fontFamily: FONT.regular },
				li: {
					color: colors.text,
					fontFamily: FONT.regular,
					fontSize: 14,
					lineHeight: 22,
					marginTop: 0,
					marginBottom: 2,
				},
				a: { color: "#2563EB" },
			}}
		/>
	);
}
