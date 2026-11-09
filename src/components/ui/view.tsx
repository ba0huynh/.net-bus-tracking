import { forwardRef } from "react";
import type { ViewInstance } from "react-native";
import { View as RNView, type ViewProps } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";

type Surface = "background" | "surface" | "transparent";

interface Props extends ViewProps {
	surface?: Surface;
}

const View = forwardRef<ViewInstance, Props>(function View(
	{ surface = "background", style, pointerEvents, ...props },
	ref,
) {
	const { colors } = useTheme();

	const bg = {
		background: colors.background,
		surface: colors.surface,
		transparent: "transparent",
	}[surface];

	return (
		<RNView
			ref={ref}
			style={[
				{ backgroundColor: bg },
				pointerEvents ? { pointerEvents } : undefined,
				style,
			]}
			{...props}
		/>
	);
});

export default View;
