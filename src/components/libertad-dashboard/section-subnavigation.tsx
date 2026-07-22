type SectionSubnavigationItem<T extends string> = {
  id: T;
  label: string;
};

export function SectionSubnavigation<T extends string>({
  activeItem,
  items,
  label,
  sectionId,
  onSelect,
}: {
  activeItem: T;
  items: readonly SectionSubnavigationItem<T>[];
  label: string;
  sectionId: string;
  onSelect: (item: T) => void;
}) {
  return (
    <nav
      aria-label={`Secciones de ${label}`}
      className="libertad-surface flex min-w-0 items-center gap-5 rounded-lg px-4 py-2.5 sm:px-5"
    >
      <span className="flex shrink-0 items-center gap-5 text-sm font-semibold text-stone-950">
        {label}
        <span aria-hidden="true" className="h-6 w-px bg-stone-300" />
      </span>
      <div className="libertad-scroll flex min-w-0 flex-1 gap-4 overflow-x-auto">
        {items.map((item) => (
          <button
            aria-controls={`${sectionId}-${item.id}-view`}
            aria-pressed={activeItem === item.id}
            className={`min-h-10 shrink-0 border-b-2 px-0.5 py-2 text-sm font-semibold transition-colors focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
              activeItem === item.id
                ? "border-emerald-700 text-stone-950"
                : "border-transparent text-stone-500 hover:text-stone-950"
            }`}
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
