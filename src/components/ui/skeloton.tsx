import { useEffect, useRef } from "react";
import { Animated, type ViewProps } from "react-native";
import { USE_NATIVE_DRIVER } from "@/common/constants/animation";

interface SkeletonProps extends ViewProps {
	className?: string;
	width?: number | `${number}%`;
	height?: number | `${number}%`;
}

export function Skeleton({ style, width, height, ...props }: SkeletonProps) {
	const opacity = useRef(new Animated.Value(0.3)).current;

	useEffect(() => {
		Animated.loop(
			Animated.sequence([
				Animated.timing(opacity, {
					toValue: 1,
					duration: 700,
					useNativeDriver: USE_NATIVE_DRIVER,
				}),
				Animated.timing(opacity, {
					toValue: 0.3,
					duration: 700,
					useNativeDriver: USE_NATIVE_DRIVER,
				}),
			]),
		).start();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	return (
		<Animated.View
			style={[
				{
					backgroundColor: "#e5e7eb",
					borderRadius: 6,
					width,
					height,
					opacity,
				},
				style,
			]}
			{...props}
		/>
	);
}
