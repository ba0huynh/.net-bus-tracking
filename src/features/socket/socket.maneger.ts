import type { Auth } from "@/features/auth/auth.type";
import { handleCreditTopup } from "@/features/credit-topup/credit-topup.events";
import { handlePaymentConfirmed } from "@/features/shift-payment/payment-confirmed.events";
import SocketHandler from "./socket.handler";
import { type SocketCallback, SocketEvents } from "./socket.type";

export default class SocketManager {
	private listeners: Map<string, Set<SocketCallback>> = new Map();
	constructor(
		private getAuth: () => NonNullable<Auth>,
		private getWs: () => NonNullable<WebSocket>,
	) {}

	public handleIncomingPacket(event: string, data: any): void {
		console.log("socket manager, event:", event, data);
		switch (event) {
			case SocketEvents.PING:
				this.handleServerPing();
				break;
			case SocketEvents.CHAT_MESSAGE:
				SocketHandler.handleChatMessage(data);
				break;
			case SocketEvents.END_CALL:
				SocketHandler.handleEndCall(data);
				break;
			case SocketEvents.RECONNECT:
				SocketHandler.handleReconnect(data);
				break;
			case SocketEvents.JOB_WORKER_APPLY:
				SocketHandler.handleJobWorkerApply(data);
				break;
			case SocketEvents.JOB_WORKER_LEAVE:
				SocketHandler.handleJobWorkerLeave(data);
				break;
			case SocketEvents.SHIFT_WORKER_APPLY:
				SocketHandler.handleShiftWorkerApply(data);
				break;
			case SocketEvents.SHIFT_WORKER_LEAVE:
				SocketHandler.handleShiftWorkerLeave(data);
				break;
			case SocketEvents.SHIFT_WORKER_REQUEST:
				SocketHandler.handleShiftWorkerRequest(data);
				break;
			case SocketEvents.SHIFT_WORKER_REQUEST_DELETE:
				SocketHandler.handleShiftWorkerRequestDelete(data);
				break;
			case SocketEvents.SHIFT_REQUEST_APPOVED:
				SocketHandler.handleShiftReqestApprove(data);
				break;
			case SocketEvents.CREDIT_TOPUP:
				handleCreditTopup(data);
				break;
			case SocketEvents.SHIFT_PAYMENT_CONFIRMED:
				handlePaymentConfirmed(data);
				break;
			case SocketEvents.ERROR:
				console.warn("[SERVER ERROR EVENT]:", data);
				break;
			default:
				console.log(
					"[NATIVE SOCKET] Custom or unhandled core event token:",
					event,
				);
		}

		const customCallbacks = this.listeners.get(event);
		if (customCallbacks) {
			customCallbacks.forEach((cb) => {
				cb(data);
			});
		}
	}

	private handleServerPing(): void {
		const ws = this.getWs();
		if (ws.readyState === WebSocket.OPEN) {
			ws.send(JSON.stringify({ action: "pong" }));
		}
	}

	public addListener(event: string, callback: SocketCallback): void {
		if (!this.listeners.has(event)) {
			this.listeners.set(event, new Set());
		}
		this.listeners.get(event)!.add(callback);
	}

	public removeListener(event: string, callback: SocketCallback): void {
		const set = this.listeners.get(event);
		if (set) {
			set.delete(callback);
			if (set.size === 0) {
				this.listeners.delete(event);
			}
		}
	}
}
