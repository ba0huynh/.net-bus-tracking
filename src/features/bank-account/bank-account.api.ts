import * as z from "zod";
import env from "@/../env";
import {
	BankAccount as BankAccountSchema,
	Bank as BankSchema,
} from "@/common/schemas/Bank";
import api from "@/utils/api";

const ACCOUNT_URL = `${env.API_URL}/bank-accounts`;

/** Every bank VietQR knows — its directory, not ours. */
async function getBanks() {
	return z.array(BankSchema).parse(
		(
			await api.fetchJson<any>("https://api.vietqr.io/v2/banks", {
				method: "GET",
			})
		).data,
	);
}

/** The signed-in user's own accounts. */
async function getList({ token }: { token: string }) {
	return z
		.array(BankAccountSchema)
		.parse(await api.fetchJson(ACCOUNT_URL, { method: "GET", token }));
}

/**
 * The account payouts go to. Answers `null` with a 200 when nothing is set, or
 * when the stored default points at a deleted account — the server re-checks
 * ownership on the way out rather than trusting the stored id.
 */
async function getDefault({ token }: { token: string }) {
	const raw = await api.fetchJson(`${ACCOUNT_URL}/default`, {
		method: "GET",
		token,
	});
	// `.nullable()` rather than a truthiness check: "no default" is a 200 with
	// a null body, not an error and not a 404.
	return BankAccountSchema.nullable().parse(raw ?? null);
}

async function create({
	token,
	number,
	bankBin,
}: {
	token: string;
	number: string;
	bankBin: string;
}) {
	return await api.fetchJson<string>(ACCOUNT_URL, {
		method: "POST",
		body: { number, bankBin },
		token,
	});
}

async function update({
	token,
	bankAccountId,
	data,
}: {
	token: string;
	bankAccountId: string;
	data: Partial<{ number: string; bankBin: string }>;
}) {
	await api.fetch(`${ACCOUNT_URL}/${bankAccountId}`, {
		method: "PATCH",
		body: data,
		token,
	});
}

async function remove({
	token,
	bankAccountId,
}: {
	token: string;
	bankAccountId: string;
}) {
	await api.fetchJson(`${ACCOUNT_URL}/${bankAccountId}`, {
		method: "DELETE",
		token,
	});
}

const BankAccountApi = {
	getBanks,
	getList,
	getDefault,
	create,
	update,
	remove,
} as const;
export default BankAccountApi;
