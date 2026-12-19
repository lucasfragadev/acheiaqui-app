import { ChevronLeft } from "lucide-react";

export function CheckoutHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-gray-100 bg-white px-4">
      <button
        onClick={onBack}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100"
      >
        <ChevronLeft size={20} />
      </button>
      <h1 className="font-extrabold">{title}</h1>
    </header>
  );
}
