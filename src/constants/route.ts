import env from "@/../env";

const base = env.API_URL || "";
const employerBase = `${base}/employer`;
const employer = {
	jobs: (() => {
		const route = `${employerBase}/jobs`;
		return {
			route,
			/**
			 * Deleting field definitions, deliberately without a `:jobId` — ids are
			 * globally unique, so the body may span several of the employer's jobs.
			 */
			workerFields: `${route}/worker-fields`,
			detail: (jobId: string) => {
				const detailRoute = `${route}/${jobId}`;
				return {
					route: detailRoute,
					/** The job's custom worker-field definitions: GET to read, PUT to upsert. */
					workerFields: `${detailRoute}/worker-fields`,
					workers: (() => {
						const workerRoute = `${detailRoute}/workers`;
						return {
							route: workerRoute,
							detail: (workerId: string) => {
								const workerDetailRoute = `${workerRoute}/${workerId}`;
								return {
									route: workerDetailRoute,
									detail: `${workerDetailRoute}/details-new`,
									status: `${workerDetailRoute}/status`,
									workerFields: `${workerDetailRoute}/worker-fields`,
								};
							},
						};
					})(),
				};
			},
		};
	})(),
	shifts: (() => {
		const route = `${employerBase}/shifts`;
		return {
			route,
			detail: (shiftId: string) => {
				const detailRoute = `${route}/${shiftId}`;
				return { route: detailRoute };
			},
		};
	})(),
	organizations: (() => {
		const route = `${employerBase}/organizations`;
		return {
			route,
			/**
			 * GET the invitations waiting on the signed-in user. Always their own —
			 * there is no id to pass.
			 */
			invitations: `${route}/invitations`,
			/**
			 * DELETE to turn one down. Not `detail(id).route`'s DELETE, which leaves
			 * an organization already joined and transfers the jobs with it.
			 */
			invitation: (organizationId: string) =>
				`${route}/invitations/${organizationId}`,
			detail: (organizationId: string) => {
				const detailRoute = `${route}/${organizationId}`;
				return {
					/** PATCH renames it; DELETE deletes it as owner, or leaves it as member. */
					route: detailRoute,
					/** GET the members, POST to invite, DELETE to remove. */
					users: `${detailRoute}/users`,
					/** PATCH to accept — the id must be the signed-in user's own. */
					user: (userId: string) => `${detailRoute}/users/${userId}`,
				};
			},
		};
	})(),
} as const;
const baseRoutes = {
	chats: (() => {
		const route = base + "/chats";
		return {
			route,
			/** GET the group an invite link is for; POST `…/join` to join it. */
			invite: (code: string) => ({
				route: `${route}/invite/${encodeURIComponent(code)}`,
				join: `${route}/invite/${encodeURIComponent(code)}/join`,
			}),
			detail: (id: string) => {
				const detailRoute = route + "/" + id;
				return {
					call: detailRoute + "/call",
					acceptCall: detailRoute + "/accept-call",
					route: detailRoute,
					messages: detailRoute + "/messages",
					users: detailRoute + "/users",
					/** Everyone in the chat with their role — for choosing who may send. */
					members: detailRoute + "/members",
					/** GET the active links, POST to make one, DELETE to switch them all off — owner and admins. */
					inviteLinks: detailRoute + "/invite-links",
					/** PATCH `{ role }` — owner only: make a member an admin, or not. */
					user: (userId: string) => detailRoute + "/users/" + userId,
					endCall: detailRoute + "/end-call",
				};
			},
		};
	})(),
	auth: (() => {
		const route = `${base}/auth`;
		return {
			session: `${route}/session`,
			signin: `${route}/signin`,
			signup: `${route}/signup`,
			signout: `${route}/signout`,
			passwordRecovery: `${route}/password-recovery`,
			emailVerification: `${route}/email-verification`,
			/** GET: does this account have a password? PUT: set or change it. */
			password: `${route}/password`,
			/** POST only — emails a code to an account that has no password yet. */
			passwordCode: `${route}/password/code`,

			social: (() => {
				const socialRoute = `${route}/social`;
				return {
					apple: `${socialRoute}/apple`,
					google: `${socialRoute}/google`,
				};
			})(),
		};
	})(),
	verification: {
		/** Hands out presigned upload URLs. Records nothing — see `submitted`. */
		submit: { route: `${base}/verification/submit` },
		/** The call that actually submits: sets `pending` and alerts reviewers. */
		submitted: `${base}/verification/submitted`,
		/** GET: where this account's verification stands right now. */
		status: `${base}/verification/status`,
		/** DELETE: takes back a submission still waiting for review. */
		submission: `${base}/verification/submission`,
		/** Mints a short-lived code for someone to look the user up with. */
		code: `${base}/verification/code`,
		/** The user's own codes; DELETE takes them all back. */
		codes: `${base}/verification/codes`,
		/** DELETE takes one code back. */
		codeDetail: (id: string) => `${base}/verification/codes/${id}`,
		/** The user's own ID card photos (front/back), as short-lived links. */
		documents: `${base}/verification/documents`,
		/** GET the pending request to delete the user's ID data; POST asks, DELETE withdraws. */
		deletion: `${base}/verification/deletion`,
	},
	init: (() => {
		const initRoute = `${base}/init`;
		return { route: initRoute, employer: `${initRoute}/employer` };
	})(),
	users: (() => {
		const route = `${base}/users`;
		return {
			route,
			delete: `${route}/delete`,
			profile: `${route}/profile`,
			detail: (id: string) => {
				const detailRoute = `${route}/${id}`;
				return {
					route: detailRoute,
					reviews: `${detailRoute}/reviews`,
					employer: `${detailRoute}/employer`,
					employerHistory: `${detailRoute}/employer/history`,
					relationship: `${detailRoute}/relationship`,
					joinChat: `${detailRoute}/join-chat`,
				};
			},
		};
	})(),
	reviews: `${base}/reviews`,
	reviewEligibility: (userId: string) =>
		`${base}/reviews/eligibility/${userId}`,
	supportTickets: (() => {
		const route = `${base}/support-tickets`;
		return {
			route,
			detail: (id: string) => `${route}/${encodeURIComponent(id)}`,
			close: (id: string) => `${route}/${encodeURIComponent(id)}/close`,
		};
	})(),
	notifications: (() => {
		const route = `${base}/notifications`;
		return {
			route,
			detail: (id: string) => `${route}/${id}`,
			unreadCount: `${route}/unread-count`,
			/**
			 * A GET that mutates. **With no `id` it marks everything read**, so the
			 * id is a required argument here rather than an optional query param —
			 * one undefined value must not silently become "mark all".
			 */
			read: (id: string) => `${route}/read?id=${encodeURIComponent(id)}`,
			readAll: `${route}/read`,
		};
	})(),
	slots: `${base}/slots`,
	jobs: (() => {
		const route = `${base}/jobs`;
		return {
			route,
			employer: `${route}/employer`,
			/**
			 * Every pending *application* across the employer's jobs. Not the same
			 * queue as `shifts.pendingWorkers`, which is the shift roster.
			 */
			pendingWorkers: `${route}/pending-workers`,
			/**
			 * DELETE empties the bin of the list `?organizationId=` names, for good;
			 * `bin(id)` deletes one job in it. Organization owner only.
			 */
			bin: (() => {
				const binRoute = `${route}/bin`;
				return Object.assign((id: string) => `${binRoute}/${id}`, {
					route: binRoute,
				});
			})(),
			search: (() => {
				const searchRoute = `${route}/search`;
				return {
					route: searchRoute,
					detail: (id: string) => {
						const searchDetailRoute = `${searchRoute}/${id}`;
						return { shifts: `${searchDetailRoute}/shifts` };
					},
				};
			})(),
			images: (() => {
				const imageRoute = `${route}/images`;
				return {
					detail: (id: string) => {
						const imageDetailRoute = `${imageRoute}/${id}`;
						return {
							route: imageDetailRoute,
						};
					},
				};
			})(),
			detail: (id: string) => {
				const detailRoute = `${route}/${id}`;
				return {
					route: detailRoute,
					employer: `${detailRoute}/employer`,
					/** POST: brings a deleted job back from the bin. */
					restore: `${detailRoute}/restore`,
					/** POST: copies the job, without its shifts and workers. */
					duplicate: `${detailRoute}/duplicate`,
					apply: `${detailRoute}/apply`,
					/**
					 * PUT `{ hidden }` — the worker dismissing the job from their own
					 * feed. Not an exit: it changes nothing the employer can see.
					 */
					hidden: `${detailRoute}/hidden`,
					/**
					 * PUT `{ enabled }` — the worker's switch for taking this job's new
					 * shifts automatically. 403 unless they are on the job.
					 */
					autoApply: `${detailRoute}/auto-apply`,
					checkHasPendingShiftWorker: `${detailRoute}/check-has-pending-shift-worker`,
					shifts: `${detailRoute}/shifts`,
					workerShifts: `${detailRoute}/shifts/worker`,
					shiftsFormated: `${detailRoute}/shifts/formated`,
					images: `${detailRoute}/images`,
					categories: `${detailRoute}/categories`,
					workers: (() => {
						const workerRoute = `${detailRoute}/workers`;
						return {
							route: workerRoute,
							detail: (workerId: string) => {
								const workerDetailRoute = `${workerRoute}/${workerId}`;
								return {
									route: workerDetailRoute,
									profile: `${workerDetailRoute}/profile`,
								};
							},
						};
					})(),
				};
			},
		};
	})(),
	places: (() => {
		const route = `${base}/places`;
		return {
			route,
			autocomplete: `${route}/autocomplete`,
			detail: (id: string) => {
				const detailRoute = `${route}/${id}`;
				return { route: detailRoute };
			},
		};
	})(),
	/** The AI job assistant: an info dump in, a draft job with shifts out. */
	jobAi: {
		analyze: `${base}/job-ai/analyze`,
	},
	jobAlert: (() => {
		const route = `${base}/job-alert`;

		return {
			route,
			categories: `${route}/categories`,
			needConfigure: `${route}/need-configure`,
		};
	})(),
	shifts: (() => {
		const route = `${base}/shifts`;
		return {
			pendingWorkers: `${route}/pending-workers`,
			/** GET the employer's shifts that have ended but are not marked finished. */
			due: `${route}/due`,
			/** POST marks every one of the employer's due shifts finished. */
			dueFinish: `${route}/due/finish`,
			/** GET workers still owed money on the employer's finished shifts. */
			pendingPayments: `${route}/pending-payments`,
			/** POST the worker id — everything they are owed, as one payment. */
			pendingPaymentsPrepare: `${route}/pending-payments/prepare`,
			/** POST the worker id and the shift ids that payment covered. */
			pendingPaymentsConfirm: `${route}/pending-payments/confirm`,
			/** GET the worker's own finished shifts, with how each was paid. */
			history: `${route}/history`,
			route,
			detail: (id: string) => {
				const detailRoute = `${route}/${id}`;
				return {
					route: detailRoute,
					/** GET shift details, job, employer and reports for the worker. */
					worker: `${detailRoute}/worker`,
					confirm: `${detailRoute}/confirm`,
					/** POST marks an ended, in-progress shift finished. */
					finish: `${detailRoute}/finish`,
					employer: `${detailRoute}/employer`,
					apply: `${detailRoute}/apply`,
					/** PUT `{ hidden }` — same as the job's, scoped to one shift. */
					hidden: `${detailRoute}/hidden`,
					/** DELETE withdraws a pending leave or swap request. */
					request: `${detailRoute}/request`,
					/** GET who is owed what; POST records a transfer that already happened. */
					payments: `${detailRoute}/payments`,
					/** POST — the worker says they were paid for this shift. */
					paymentReceived: `${detailRoute}/payment-received`,
					workers: (() => {
						const workerRoute = detailRoute + "/workers";
						return {
							route: workerRoute,
							detail: (id: string) => {
								const workerDetailRoute = workerRoute + "/" + id;
								return {
									route: workerDetailRoute,
									request: workerDetailRoute + "/request",
									status: workerDetailRoute + "/status",
								};
							},
						};
					})(),
				};
			},
		};
	})(),
};
const API_ROUTES = { employer, ...baseRoutes } as const;
export default API_ROUTES;
