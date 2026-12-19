interface CategoryFilterProps {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

export function CategoryFilter({ categories, selectedCategory, onSelectCategory }: CategoryFilterProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
      <button
        onClick={() => onSelectCategory('')}
        className={`px-5 py-2.5 rounded-xl font-medium whitespace-nowrap transition-all ${
          selectedCategory === ''
            ? 'bg-gold-gradient text-brand-shadow shadow-gold'
            : 'bg-brand-shadow/50 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle hover:border-gold-strong'
        }`}
      >
        Todos
      </button>
      {categories.map((category) => (
        <button
          key={category}
          onClick={() => onSelectCategory(category)}
          className={`px-5 py-2.5 rounded-xl font-medium whitespace-nowrap transition-all ${
            selectedCategory === category
              ? 'bg-gold-base text-brand-shadow shadow-gold-sm'
              : 'bg-brand-shadow/50 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle hover:border-gold-strong'
          }`}
        >
          {category}
        </button>
      ))}
    </div>
  );
}