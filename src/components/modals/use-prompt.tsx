import { useCallback, useRef, useState } from "react";
import Input from "@/components/ui/input";
import { ConfirmModal } from "./Confirm";

export type PromptOptions = {
	title: string;
	description?: string;
	placeholder?: string;
	confirmLabel?: string;
	variant?: "default" | "destructive";
	/** The answer may not be empty (the API needs a reason). */
	required?: boolean;
	initialValue?: string;
};

/**
 * Asks for a line of text — a pause reason, why a stop was skipped — and
 * resolves with it, or null when cancelled. `Alert.prompt` is iOS only and
 * does nothing on web, so this is a modal everywhere.
 */
export default function usePrompt() {
	const [options, setOptions] = useState<PromptOptions | null>(null);
	const [visible, setVisible] = useState(false);
	const [value, setValue] = useState("");
	const resolver = useRef<((answer: string | null) => void) | null>(null);

	const prompt = useCallback((next: PromptOptions) => {
		setOptions(next);
		setValue(next.initialValue ?? "");
		setVisible(true);
		return new Promise<string | null>((resolve) => {
			resolver.current = resolve;
		});
	}, []);

	const finish = (answer: string | null) => {
		setVisible(false);
		resolver.current?.(answer);
		resolver.current = null;
	};

	const promptElement = (
		<ConfirmModal
			visible={visible}
			title={options?.title}
			description={options?.description}
			confirmLabel={options?.confirmLabel}
			variant={options?.variant}
			onConfirm={() => {
				const answer = value.trim();
				if (options?.required && !answer) return;
				finish(answer);
			}}
			onCancel={() => finish(null)}
		>
			<Input
				value={value}
				onChangeText={setValue}
				placeholder={options?.placeholder}
				autoFocus
			/>
		</ConfirmModal>
	);

	return { prompt, promptElement };
}
