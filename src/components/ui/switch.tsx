import React, { useEffect, useRef, useState } from "react";
import type { ViewInstance } from "react-native";
import { Switch as RNSwitch, type SwitchProps, View } from "react-native";

interface SwitchComponentProps
	extends Omit<SwitchProps, "value" | "onValueChange"> {
	checked?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	disabled?: boolean;
}

const Switch = React.forwardRef<ViewInstance, SwitchComponentProps>(
	({ checked = false, onCheckedChange, disabled, style, ...props }, ref) => (
		<View ref={ref} style={style}>
			<RNSwitch
				value={checked}
				onValueChange={onCheckedChange}
				disabled={disabled}
				trackColor={{
					false: "#e5e7eb", // bg-input (unchecked)
					true: "#0284c7", // bg-primary (checked)
				}}
				thumbColor="#ffffff" // bg-background
				ios_backgroundColor="#e5e7eb"
				{...props}
			/>
		</View>
	),
);

Switch.displayName = "Switch";

/**
 * A switch's value that moves with the tap, for a switch whose real value
 * lives somewhere slower — a query cache, the session user.
 *
 * React Native's switch is controlled: on iOS, if the render right after a
 * tap still carries the old value, it puts the thumb back, and the new value
 * arriving a tick later throws it forward again — a visible jitter. Setting
 * this in the change handler makes that first render carry the new value. It
 * follows `source` whenever that changes, so a refresh or a revert shows.
 *
 * Not for a switch that only asks (a confirm first, nothing changed yet):
 * there the snap back to the old value is the point.
 */
function useSwitchValue(source: boolean) {
	const [value, setValue] = useState(source);
	useEffect(() => setValue(source), [source]);
	return [value, setValue] as const;
}

/**
 * A switch that saves itself on each change, and stays smooth doing it.
 *
 * `useSwitchValue` plus the save: the value moves with the tap, the switch is
 * never disabled while saving (changing `disabled` mid-animation makes an iOS
 * switch stutter), and taps that land during a save are queued — the last one
 * wins and is saved once the current request is answered. If a save fails the
 * switch goes back to `source`, and `onError` runs.
 *
 * `save` answers whether it took; throwing counts as no. `source` is the value
 * as last known saved, and is followed whenever no save is under way.
 */
function useSavedSwitch(
	source: boolean,
	save: (value: boolean) => Promise<boolean>,
	onError?: () => void,
) {
	const [value, setValue] = useState(source);
	const isSaving = useRef(false);
	/** What the user last tapped to — what ends up saved. */
	const wanted = useRef(source);
	// The latest of each, for a loop that outlives the render it started in.
	const latest = useRef({ source, save, onError });
	latest.current = { source, save, onError };

	useEffect(() => {
		if (isSaving.current) return;
		wanted.current = source;
		setValue(source);
	}, [source]);

	async function onChange(next: boolean) {
		setValue(next);
		wanted.current = next;
		if (isSaving.current) return;
		isSaving.current = true;
		let sent: boolean;
		let ok: boolean;
		do {
			sent = wanted.current;
			ok = await latest.current.save(sent).catch(() => false);
		} while (ok && wanted.current !== sent);
		isSaving.current = false;
		if (!ok) {
			wanted.current = latest.current.source;
			setValue(latest.current.source);
			latest.current.onError?.();
		}
	}

	return [value, onChange] as const;
}

export { Switch, useSavedSwitch, useSwitchValue };
