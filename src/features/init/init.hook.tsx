import type { CategoryType } from "@/entities/category.entity";
import { useCategoryStore } from "@/features/category/category.store";

export default function useInitHook() {
	const isVersionBelow = (current: string, required: string): boolean => {
		const cur = current.split(".").map(Number);
		const req = required.split(".").map(Number);
		const len = Math.max(cur.length, req.length);

		for (let i = 0; i < len; i++) {
			const c = cur[i] ?? 0;
			const r = req[i] ?? 0;
			if (c < r) return true;
			if (c > r) return false;
		}
		return false;
	};
	const handleCategory = (categories: CategoryType[]) => {
		useCategoryStore.setState({ categories });
	};

	return {
		isVersionBelow,
		handleCategory,
	};
}
