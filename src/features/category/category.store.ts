import * as z from "zod";
import { create } from "zustand";
import type { CategoryType } from "@/entities/category.entity";

type CategoryStore = {
	categories: CategoryType[];
};

export const useCategoryStore = create<CategoryStore>((set, get) => ({
	categories: [],
}));
