// Global Enum categories matching your application service mappings
export enum SocketEvents {
	CHAT_MESSAGE = "chat_message",
	/** The caller hung up — may arrive before the call was ever accepted. */
	END_CALL = "end_call",
	RECONNECT = "reconnect",
	ERROR = "error",
	PING = "ping",
	JOB_WORKER_LEAVE = "job_worker_leave",
	JOB_WORKER_APPLY = "job_worker_apply",

	SHIFT_WORKER_APPLY = "shift_worker_apply",
	SHIFT_WORKER_LEAVE = "shift_worker_leave",
	SHIFT_WORKER_REQUEST = "shift_worker_REQUEST",
	SHIFT_WORKER_REQUEST_DELETE = "shift_worker_request_delete",

	SHIFT_REQUEST_APPOVED = "shift_request_approved",

	/** A bank transfer topped up this user's credits. */
	CREDIT_TOPUP = "credit_topup",

	/** To the employer: a worker confirmed they were paid for a shift. */
	SHIFT_PAYMENT_CONFIRMED = "shift_payment_confirmed",
}
export enum SocketActions {
	JOB_JOBIDS = "job_jobIds",
	SHIFT_SHIFTIDS = "shift_shiftIds",
	PONG = "pong",
}

export type SocketCallback = (data: any) => void;
