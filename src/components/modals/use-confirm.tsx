import { useCallback, useState } from "react";
import { ConfirmModal } from "./Confirm";

export type ConfirmOptions = {
	title: string;
	description?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	variant?: "default" | "destructive";
	/** A notice rather than a question: one button, nothing to cancel. */
	hideCancel?: boolean;
	onConfirm?: () => void;
};

/**
 * Asks before doing something, from inside a handler — the place of
 * `Alert.alert`, which does nothing at all in the web build.
 *
 * Call `confirm(...)` where the question comes up and render `confirmElement`
 * somewhere in the component: inside the sheet or modal it belongs to when
 * there is one, so the popup opens over it rather than behind it.
 */
export default function useConfirm() {
	// Kept after closing, so the words do not vanish while the popup fades out.
	const [options, setOptions] = useState<ConfirmOptions | null>(null);
	const [visible, setVisible] = useState(false);

	const confirm = useCallback((next: ConfirmOptions) => {
		setOptions(next);
		setVisible(true);
	}, []);

	const confirmElement = (
		<ConfirmModal
			visible={visible}
			title={options?.title}
			description={options?.description}
			confirmLabel={options?.confirmLabel}
			cancelLabel={options?.cancelLabel}
			variant={options?.variant}
			hideCancel={options?.hideCancel}
			onConfirm={() => {
				setVisible(false);
				options?.onConfirm?.();
			}}
			onCancel={() => setVisible(false)}
		/>
	);

	return { confirm, confirmElement };
}
