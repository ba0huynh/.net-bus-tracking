import { create } from "zustand";
import ChatApi from "@/api/chat.api";
import type { ChatMemberType } from "./chat.type";

type FilterStore = {
	users: ChatMemberType[];
	get: (token: string, chatId: string) => Promise<void>;
	loadedChats: string[];
};

export const useChatUserStore = create<FilterStore>((set, get) => ({
	users: [],
	loadedChats: [],
	get: async (token, chatId) => {
		if (get().loadedChats.includes(chatId)) return;
		set((state) => ({ loadedChats: [...state.loadedChats, chatId] }));
		const res = await ChatApi.getChatUsers({ token, chatId });
		set((state) => ({
			users: [...state.users, ...res],
		}));
	},
}));
