import { Search, X } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function SearchBar({
  value,
  onChange,
  placeholder = "Buscar comércios...",
}: SearchBarProps) {
  return (
    <div className="relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
      <input
        id="search-comercios"
        name="search-comercios"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full pl-12 pr-12 py-4 bg-brand-shadow rounded-2xl border border-gold-subtle focus:border-gold-base focus:ring-4 focus:ring-gold-base/10 outline-none transition-all text-content-primary placeholder:text-content-muted"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-brand-base/50 rounded-full transition-colors"
        >
          <X className="w-4 h-4 text-content-muted" />
        </button>
      )}
    </div>
  );
}
