import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import type {
  CartItem,
  MenuItemWithOptions,
  MenuOptionGroupWithOptions,
} from "../../lib/menuCart";
import { formatMoney } from "../../lib/orderUtils";

export function ProductOptionsSheet({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItemWithOptions;
  onClose: () => void;
  onAdd: (item: CartItem) => void;
}) {
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string[]>
  >({});
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const selectedOptionRows = item.optionGroups.flatMap((group) => {
    const selectedIds = selectedOptions[group.id] || [];
    return group.options
      .filter((option) => selectedIds.includes(option.id))
      .map((option) => ({
        groupId: group.id,
        optionId: option.id,
        groupName: group.name,
        optionName: option.name,
        priceDelta: Number(option.price_delta || 0),
      }));
  });

  const optionsTotal = selectedOptionRows.reduce(
    (total, option) => total + option.priceDelta,
    0,
  );
  const total = (Number(item.price || 0) + optionsTotal) * quantity;

  const toggleOption = (
    group: MenuOptionGroupWithOptions,
    optionId: string,
  ) => {
    setSelectedOptions((current) => {
      const selected = current[group.id] || [];
      const isSelected = selected.includes(optionId);

      if (isSelected) {
        return {
          ...current,
          [group.id]: selected.filter((id) => id !== optionId),
        };
      }

      if (group.max_select === 1) {
        return { ...current, [group.id]: [optionId] };
      }

      if (selected.length >= group.max_select) return current;
      return { ...current, [group.id]: [...selected, optionId] };
    });
  };

  const canAdd = item.optionGroups.every((group) => {
    const selectedCount = selectedOptions[group.id]?.length || 0;
    return selectedCount >= group.min_select;
  });

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/45">
      <div className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white pb-24 shadow-xl">
        <div className="sticky top-0 z-10 flex justify-end bg-white/95 p-4 backdrop-blur">
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100"
          >
            <X size={19} />
          </button>
        </div>

        <div className="px-4">
          <h2 className="text-xl font-extrabold">{item.name}</h2>
          {item.description && (
            <p className="mt-1 text-sm text-gray-600">{item.description}</p>
          )}

          <div className="mt-5 space-y-6">
            {item.optionGroups.map((group) => {
              const selectedCount = selectedOptions[group.id]?.length || 0;

              return (
                <section key={group.id}>
                  <h3 className="font-extrabold">
                    {group.name}{" "}
                    <span className="text-xs font-medium text-gray-500">
                      {group.is_required ? "(obrigatório)" : "(opcional)"}
                    </span>
                  </h3>
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      selectedCount >= group.min_select
                        ? "text-green-600"
                        : "text-orange-500"
                    }`}
                  >
                    {group.min_select > 0
                      ? `${selectedCount} de ${group.min_select} selecionado(s)`
                      : `Ate ${group.max_select}`}
                  </p>

                  <div className="mt-3 space-y-2">
                    {group.options.map((option) => {
                      const selected =
                        selectedOptions[group.id]?.includes(option.id) || false;

                      return (
                        <button
                          key={option.id}
                          onClick={() => toggleOption(group, option.id)}
                          className={`flex w-full items-center justify-between rounded-2xl px-4 py-4 text-left text-sm font-bold ${
                            selected
                              ? "border-2 border-orange-500 bg-orange-50"
                              : "border-2 border-transparent bg-gray-100"
                          }`}
                        >
                          <span>{option.name}</span>
                          <span className="text-gray-500">
                            {formatMoney(Number(option.price_delta || 0))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Alguma observação?"
              className="h-24 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
            />
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-3 border-t border-gray-100 bg-white p-3">
        <div className="flex h-12 items-center rounded-full bg-gray-100">
          <button
            onClick={() => setQuantity((current) => Math.max(1, current - 1))}
            className="flex h-12 w-12 items-center justify-center"
          >
            <Minus size={18} />
          </button>
          <span className="w-8 text-center font-extrabold">{quantity}</span>
          <button
            onClick={() => setQuantity((current) => current + 1)}
            className="flex h-12 w-12 items-center justify-center"
          >
            <Plus size={18} />
          </button>
        </div>

        <button
          disabled={!canAdd}
          onClick={() =>
            onAdd({
              id: crypto.randomUUID(),
              menuItemId: item.id,
              name: item.name,
              description: item.description,
              quantity,
              unitPrice: Number(item.price || 0),
              options: selectedOptionRows,
              notes,
            })
          }
          className="h-12 flex-1 rounded-full bg-orange-500 px-4 text-sm font-extrabold text-white shadow-lg disabled:bg-gray-200 disabled:text-gray-500"
        >
          {canAdd ? `Adicionar - ${formatMoney(total)}` : "Selecione uma opcao"}
        </button>
      </div>
    </div>
  );
}
