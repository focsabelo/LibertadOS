export function parseAmount(value: string) {
  const trimmed = value.trim();
  const lastComma = trimmed.lastIndexOf(",");
  const lastDot = trimmed.lastIndexOf(".");

  if (lastComma >= 0 && lastDot >= 0) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const thousandsSeparator = decimalSeparator === "," ? "." : ",";
    const parsed = Number(
      trimmed
        .split(thousandsSeparator)
        .join("")
        .replace(decimalSeparator, "."),
    );

    return Number.isFinite(parsed) ? parsed : 0;
  }

  const separator = lastComma >= 0 ? "," : lastDot >= 0 ? "." : "";

  if (!separator) {
    const parsed = Number(trimmed);

    return Number.isFinite(parsed) ? parsed : 0;
  }

  const parts = trimmed.split(separator);
  const normalized = parts.slice(1).every((part) => part.length === 3)
    ? parts.join("")
    : trimmed.replace(separator, ".");
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function hasAny(text: string, words: string[]) {
  const normalized = normalize(text);

  return words.some((word) => normalized.includes(normalize(word)));
}
