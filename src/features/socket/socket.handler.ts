import * as z from "zod";
import { mergeArrays } from "@/common/functions/mergeArray";
import { parseData } from "@/common/functions/parseData";
import { MessageTypes } from "@/common/types/entity.type";
import useAuthStore from "@/features/auth/hooks/auth.store";
import { useCallStore } from "@/features/call/call.store";
import { reportIncomingCall } from "@/features/call/callkit";
import { endCallLocally } from "@/features/call/end-call-push";
import { toConversationMessage } from "@/features/chat/conversation-id";
import { useChatMessageStore } from "@/features/chat/stores/chat-room.store";
import { JobWorkerSchema } from "@/features/job-worker-list/job-worker.type";
import { updateJobWorkers } from "@/features/job-worker-list/job-workers.keys";
import { updateShiftWorkers } from "@/features/shift-detail-employer/shift-detail.keys";
import { ShiftWorkerSchema } from "@/features/shift-detail-employer/shift-detail-employer.type";
import { updateMyShifts } from "@/features/shift-list-worker/my-shifts.keys";
import { ChatMessageSchema } from "../chat/stores/chat.type";
import { ReconnectSchema } from "./schema/reconnect.schema";

function handleJobWorkerApply(data: unknown) {
	const worker = parseData(JobWorkerSchema, data);
	updateJobWorkers(worker.jobId, (workers) =>
		workers.filter((w) => w.id !== worker.id).concat(worker),
	);
}

function handleJobWorkerLeave(data: unknown) {
	const { jobId, userId } = z
		.object({ jobId: z.string(), userId: z.string() })
		.parse(data);
	updateJobWorkers(jobId, (workers) => workers.filter((w) => w.id !== userId));
}

function handleChatMessage(data: unknown): void {
	console.log("handleChatMessage data", data);

	// A reply under a shift report is filed under its own conversation.
	const message = toConversationMessage(ChatMessageSchema.parse(data));
	console.log("handleChatMessage", message);
	const exist = useChatMessageStore
		.getState()
		.messages.find((m) => m.id === message.id);

	if (exist && exist.isSent) return;

	if (exist) {
		useChatMessageStore.setState((state) => ({
			messages: state.messages.map((m) => (m.id === message.id ? message : m)),
		}));
	} else {
		useChatMessageStore.setState((state) => ({
			messages: [...new Set(state.messages.concat(message))],
		}));

		// Someone else started a call in this chat — ring on this device. Only on
		// the first delivery, so a reconnect replay does not ring again.
		const myUserId = useAuthStore.getState().auth?.user.id;
		if (
			message.type === MessageTypes.Calling &&
			message.chatId &&
			message.sender.id !== myUserId
		) {
			useCallStore.getState().setIncomingCall({
				chatId: message.chatId,
				messageId: message.id,
				callerId: message.sender.id,
				callerName: message.sender.name,
				callerImage: message.sender.image,
			});
			// Hand it to the OS as well, so it rings with the system call UI. Calls
			// that arrive while the app is killed come in through the VoIP push and
			// are reported natively instead.
			reportIncomingCall({
				eventId: message.id,
				// Same id the backend uses as serverCallId on the call pushes.
				serverCallId: message.id,
				chatId: message.chatId,
				caller: {
					id: message.sender.id,
					displayName: message.sender.name,
					avatarUrl: message.sender.image,
				},
			});
		}
	}
}

/**
 * The caller hung up. This may land before the call was ever accepted, so it
 * clears the ring (app state and the system call UI) as well as ending a call
 * already in progress.
 */
function handleEndCall(data: unknown): void {
	const { chatId, serverCallId, reason } = z
		.object({
			chatId: z.string(),
			serverCallId: z.string().nullish(),
			reason: z.string().nullish(),
		})
		.parse(data);

	console.warn(
		`[callkit] end_call over the socket - chat: ${chatId}, id: ${serverCallId ?? "none"}`,
	);

	// Same teardown the hangup pushes use, matched on the same id.
	endCallLocally({
		chatId,
		serverCallId: serverCallId ?? undefined,
		reason:
			reason === "declined"
				? "declinedElsewhere"
				: reason === "answered"
					? "answeredElsewhere"
					: reason === "missed" || reason === "cancelled"
						? "unanswered"
						: "remoteEnded",
	});
}

function handleReconnect(data: unknown): void {
	const { lastMessages } = ReconnectSchema.parse(data);
	useChatMessageStore.setState((state) => ({
		messages: mergeArrays(state.messages, lastMessages),
	}));
}

function handleShiftWorkerApply(data: unknown) {
	const w = ShiftWorkerSchema.parse(data);
	updateShiftWorkers(w.shiftId, (workers) => [
		w,
		...workers.filter((wo) => wo.id !== w.id),
	]);
}

function handleShiftWorkerLeave(data: unknown) {
	const { shiftId, userId } = z
		.object({ shiftId: z.string(), userId: z.string() })
		.parse(data);
	updateShiftWorkers(shiftId, (workers) =>
		workers.filter((wo) => wo.id !== userId),
	);
}

function handleShiftWorkerRequest(data: unknown) {
	const { shiftId, userId, type } = z
		.object({
			shiftId: z.string(),
			userId: z.string(),
			type: z.any(),
		})
		.parse(data);
	updateShiftWorkers(shiftId, (workers) =>
		workers.map((w) => (w.id === userId ? { ...w, request: type } : w)),
	);
}

function handleShiftWorkerRequestDelete(data: unknown) {
	const re = z
		.object({
			shiftId: z.string(),
			userId: z.string(),
		})
		.parse(data);
	updateShiftWorkers(re.shiftId, (workers) =>
		workers.map((w) => (w.id === re.userId ? { ...w, request: null } : w)),
	);
}

function handleShiftReqestApprove(data: unknown) {
	const shiftId = data as string;
	updateMyShifts((shifts) => shifts.filter((s) => s.id !== shiftId));
}

const SocketHandler = {
	handleJobWorkerApply,
	handleJobWorkerLeave,
	handleChatMessage,
	handleEndCall,
	handleReconnect,
	handleShiftWorkerApply,
	handleShiftWorkerLeave,
	handleShiftWorkerRequest,
	handleShiftWorkerRequestDelete,
	handleShiftReqestApprove,
} as const;

export default SocketHandler;
