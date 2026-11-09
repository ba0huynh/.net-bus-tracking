import { Wallet } from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import PaymentFilterModal from "../../../../features/job-search/modals/PaymentFilter";
import { FilterButton } from "./FilterButton";

const PaymentFilter = () => {
	const { t } = useTranslation();
	const [isOpen, setIsOpen] = React.useState(false);
	const minimumTotalPayment = useJobSearchStore(
		(state) => state.filters.minimumTotalPayment,
	);
	const minimumHourlyPayment = useJobSearchStore(
		(state) => state.filters.minimumHourlyPayment,
	);

	const onChange = useJobSearchStore((state) => state.onChange);

	const filterActive =
		minimumTotalPayment != null || minimumHourlyPayment != null;

	return (
		<>
			<FilterButton
				label={t("filters.payment")}
				isOpen={isOpen}
				isFilterActive={filterActive}
				onToggle={() => setIsOpen(true)}
				icon={Wallet}
			/>
			<PaymentFilterModal
				initialPayment={
					filterActive ? { minimumTotalPayment, minimumHourlyPayment } : null
				}
				onPaymentSelect={(payment) =>
					onChange({
						// null, not undefined: the filter is saved as JSON, which drops
						// undefined keys, and the saved filter must still parse.
						minimumTotalPayment: payment?.minimumTotalPayment ?? null,
						minimumHourlyPayment: payment?.minimumHourlyPayment ?? null,
					})
				}
				visible={isOpen}
				onVisibleChange={(change) => setIsOpen(change)}
			/>
		</>
	);
};

export default PaymentFilter;
