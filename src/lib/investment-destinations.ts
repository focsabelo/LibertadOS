export type InvestmentDestinationOption = {
  value: string;
  label: string;
};

export const NOTE_STANDARD_INVESTMENT_DESTINATIONS = [
  { value: "etf_usa", label: "ETF Estados Unidos" },
  { value: "etf_europa", label: "ETF Europa" },
  { value: "emergentes", label: "Mercados emergentes" },
  { value: "oro", label: "Oro" },
  { value: "bitcoin", label: "Bitcoin" },
  { value: "bienes_raices", label: "Bienes raíces" },
] satisfies InvestmentDestinationOption[];

export function isNoteInvestmentDestination(
  value: string,
  availableIds?: readonly string[],
) {
  if (availableIds) {
    return availableIds.includes(value);
  }

  return (
    NOTE_STANDARD_INVESTMENT_DESTINATIONS.some(
      (destination) => destination.value === value,
    )
  );
}
