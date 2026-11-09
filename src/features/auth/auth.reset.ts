import {
	useChatMessageStore,
	useChatRoomStore,
} from "@/features/chat/stores/chat-room.store";
import { useJobSearchStore } from "@/features/job-search/search-job.store";

/**
 * Drops everything the signed-in account owns from memory. Makes no request,
 * so it is equally usable when the session is being replaced rather than
 * ended — leaving these stores behind shows the previous account's chats and
 * shifts under the new one.
 *
 * The view mode deliberately survives: it is a device preference like the
 * language or theme, not account data. Clearing it sent every returning user
 * back through the first-run chooser.
 */
export function resetAuthScopedStores() {
	useJobSearchStore.getState().search({ reset: true });
	useChatRoomStore.getState().reset();
	useChatMessageStore.getState().reset();
	// The worker's shifts, schedules and job alert and the employer's jobs live
	// in the query cache, which is reset when the signed-in user changes — see
	// QueryProvider.
}
