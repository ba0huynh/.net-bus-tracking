/**
 * VietQR quick-link image for one transfer.
 *
 * The amount is baked into the code, so the URL must be rebuilt whenever the
 * employer edits the figure — a stale URL means they scan a code for the old
 * amount and transfer the wrong money.
 */
export function vietQrUrl({
	bin,
	accountNumber,
	amount,
	accountName,
	addInfo,
}: {
	bin: string;
	accountNumber: string;
	/** Integer VND. Rounded here rather than trusted — see below. */
	amount: number;
	accountName?: string | null;
	addInfo?: string | null;
}) {
	const params = new URLSearchParams();
	// Must be a bare integer: "200.000" or "200,000" produce a broken code, and
	// the input this comes from is free text.
	if (amount > 0) params.set("amount", String(Math.round(amount)));
	// URLSearchParams encodes for us — Vietnamese names carry diacritics and
	// spaces, and an unencoded one breaks the QR.
	if (addInfo) params.set("addInfo", addInfo);
	if (accountName) params.set("accountName", accountName);

	const query = params.toString();
	return (
		`https://img.vietqr.io/image/${bin}-${accountNumber}-compact2.png` +
		(query ? `?${query}` : "")
	);
}

/**
 * The description the worker sees on their statement, so it has to identify the
 * shift: "Phục vụ quán cà phê 05/09".
 */
export function transferDescription(
	jobTitle: string | null | undefined,
	startTime: string,
) {
	const date = new Date(startTime);
	const day = String(date.getDate()).padStart(2, "0");
	const month = String(date.getMonth() + 1).padStart(2, "0");
	return [jobTitle, `${day}/${month}`].filter(Boolean).join(" ");
}

/** Thousands-separated VND for display only — never for the QR. */
export function formatVnd(amount: number) {
	return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

/** Digits only, so a pasted "200.000" still becomes 200000. */
export function parseAmountInput(text: string) {
	const digits = text.replace(/[^0-9]/g, "");
	return digits ? Number(digits) : 0;
}
