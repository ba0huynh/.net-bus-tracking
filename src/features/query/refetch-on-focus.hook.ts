import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";

/**
 * Re-reads a query each time its screen comes back into view.
 *
 * A screen further down the stack stays mounted, so returning to it is not a
 * mount and the query cache would not look again by itself. The first focus is
 * skipped: mounting has just read it.
 *
 * Pass the query's `refetch`. An answer already on its way is left to finish
 * rather than started again.
 */
export default function useRefetchOnFocus(
	refetch: (options?: { cancelRefetch?: boolean }) => unknown,
) {
	const isFirstFocus = useRef(true);
	useFocusEffect(
		useCallback(() => {
			if (isFirstFocus.current) {
				isFirstFocus.current = false;
				return;
			}
			refetch({ cancelRefetch: false });
		}, [refetch]),
	);
}
