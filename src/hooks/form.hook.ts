import { useRef, useState } from "react";
import isDirty from "@/common/functions/isDirty";
import useRender from "./render.hook";

type ArrayKeys<T> = {
	[K in keyof T]: T[K] extends readonly any[] ? K : never;
}[keyof T];
type ObjectKeys<T> = {
	[K in keyof T]: T[K] extends object ? K : never;
}[keyof T];
export default function useForm<F, E, V>({
	watch = [],
	initialValue,
	onSubmit: onSubmitForm,
	errors: initialErrors = {} as E,
	validate,
	watchAll = false,
}: {
	initialValue: F;
	onSubmit: (form: F, args?: V) => Promise<void>;
	errors?: E;
	validate?: (form: F, vars?: V) => NoInfer<E> | void;
	watch?: (keyof F)[];
	args?: V;
	watchAll?: boolean;
}) {
	const formRef = useRef<F>(structuredClone(initialValue));
	// Values the form is considered clean against. Re-seeded by reset(), and by
	// markPristine() after a successful submit — at that point the caller's
	// `initialValue` still holds the pre-save data (or the server's differently
	// shaped response), so comparing against it would leave the form dirty forever.
	const baselineRef = useRef<F>(structuredClone(initialValue));
	const [errors, setErrors] = useState<E>(initialErrors as E);
	const { handleRender } = useRender();
	const [isSubmiting, setIsSubmiting] = useState(false);
	async function handleSubmit(vars?: V) {
		const errors = validate?.(formRef.current, vars);
		if (errors) {
			setErrors(errors);
			return;
		}
		// Passed validation, so any message left from an earlier attempt is stale.
		setErrors(initialErrors as E);
		setIsSubmiting(true);
		try {
			await onSubmitForm(formRef.current, vars);
		} finally {
			// A submit that throws must not leave the button stuck in its
			// loading state.
			setIsSubmiting(false);
		}
	}

	function handleChange(key: keyof F, value: F[keyof F]) {
		formRef.current[key] = value;
		if (watch.includes(key) || watchAll) {
			handleRender();
		}
	}

	function useFieldObject<
		TKey extends ObjectKeys<F>,
		ObjectT extends Extract<F[TKey], object>,
	>({ key: keyObj, watch = [] }: { key: TKey; watch?: (keyof ObjectT)[] }) {
		function handleChange<I extends keyof ObjectT>(key: I, value: ObjectT[I]) {
			const object = formRef.current[keyObj] as ObjectT;
			object[key] = value;
			formRef.current[keyObj] = object;
			if (watch.includes(key)) {
				handleRender();
			}
		}
		return { handleChange };
	}

	function useFieldArray<
		TKey extends ArrayKeys<F>,
		ArrayT extends Extract<F[TKey], any[]>,
		ItemT extends ArrayT[number],
	>({
		key: arrayKey,
		watch: watchArray = [],
		watchAll = false,
	}: {
		key: TKey;
		watch?: (keyof ItemT)[];
		watchAll?: boolean;
	}) {
		type ItemType = ArrayT[number];
		function handleChange<I extends keyof ItemType>(
			index: number,
			key: I,
			value: ItemType[I],
		) {
			const array = formRef.current[arrayKey] as ArrayT;
			array[index][key] = value;
			formRef.current[arrayKey] = array;

			if (watchArray.includes(key) || watchAll) {
				handleRender();
			}
		}
		function push(item: ItemType) {
			const array = formRef.current[arrayKey] as ArrayT;
			array.push(item);
			formRef.current[arrayKey] = array;
			handleRender();
		}

		/** Puts an item at `index`, moving the rest along — push, but anywhere. */
		function insert(index: number, item: ItemType) {
			const array = formRef.current[arrayKey] as ArrayT;
			array.splice(index, 0, item);
			formRef.current[arrayKey] = array;
			handleRender();
		}

		function remove(index: number) {
			const array = formRef.current[arrayKey] as ArrayT;
			array.splice(index, 1);
			formRef.current[arrayKey] = array;
			handleRender();
		}

		return { handleChange, push, insert, remove };
	}

	function reset() {
		baselineRef.current = structuredClone(initialValue);
		formRef.current = structuredClone(initialValue);
		setErrors(initialErrors);
		handleRender();
	}

	/** Treats the current values as saved, so the form stops reporting itself dirty. */
	function markPristine() {
		baselineRef.current = structuredClone(formRef.current);
		handleRender();
	}

	return {
		form: formRef.current,
		isDirty: isDirty(formRef.current, baselineRef.current),
		markPristine,
		isSubmiting,
		handleSubmit,
		errors,
		handleChange,
		reset,
		useFieldArray,
		useFieldObject,
	};
}
