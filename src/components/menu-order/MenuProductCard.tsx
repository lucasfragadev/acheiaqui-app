import { Plus } from "lucide-react";
import type { MenuItemWithOptions } from "../../lib/menuCart";
import { formatMoney } from "../../lib/orderUtils";
import { getSafePublicImageUrl } from "../../lib/publicImages";

export function MenuProductCard({
  item,
  disabled = false,
  onAdd,
}: {
  item: MenuItemWithOptions;
  disabled?: boolean;
  onAdd: () => void;
}) {
  const itemImageUrl = getSafePublicImageUrl(item.image_url, "menu-items");

  return (
    <article
      data-menu-category-item
      className="flex min-h-28 overflow-hidden rounded-3xl bg-white p-3 shadow-sm"
    >
      <div className="min-w-0 flex-1">
        <h3 className="font-extrabold">{item.name}</h3>
        {item.description && (
          <p className="mt-1 line-clamp-2 text-sm text-gray-600">
            {item.description}
          </p>
        )}
        <div className="mt-5 font-extrabold">
          {formatMoney(Number(item.price || 0))}
        </div>
        {item.optionGroups.length > 0 && (
          <p className="mt-1 text-xs text-gray-500">Veja as opcoes</p>
        )}
      </div>
      <div className="relative ml-3 h-24 w-24 shrink-0">
        {itemImageUrl ? (
          <img
            src={itemImageUrl}
            alt={item.name}
            className="h-full w-full rounded-2xl object-cover"
          />
        ) : (
          <div className="h-full w-full rounded-2xl bg-gray-100" />
        )}
        <button
          disabled={disabled}
          onClick={onAdd}
          className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-orange-500 text-white shadow disabled:bg-gray-300"
        >
          <Plus size={20} />
        </button>
      </div>
    </article>
  );
}
