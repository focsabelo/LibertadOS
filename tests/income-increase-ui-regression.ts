import { readFileSync } from "node:fs";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const panelSource = readFileSync(
  "src/components/libertad-dashboard/income-increase-panel.tsx",
  "utf8",
);

assert(
  panelSource.includes('<label className="grid min-w-0 gap-2">'),
  "income rule fields should shrink inside the narrow policy card without overlapping",
);

assert(
  panelSource.includes(
    '<div className={`${inputShellClass} min-w-0 w-full`}>',
  ),
  "income rule input shells should override their intrinsic minimum width",
);
