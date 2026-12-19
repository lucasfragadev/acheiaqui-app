import { z } from "./zod";
import type {
  MenuItem,
  MenuOption,
  MenuOptionGroup,
} from "../types/database";

export type MenuOptionGroupWithOptions = MenuOptionGroup & {
  options: MenuOption[];
};

export type MenuItemWithOptions = MenuItem & {
  optionGroups: MenuOptionGroupWithOptions[];
};

export type CartOption = {
  groupId: string;
  optionId: string;
  groupName: string;
  optionName: string;
  priceDelta: number;
};

export type CartItem = {
  id: string;
  menuItemId: string;
  name: string;
  description: string | null;
  quantity: number;
  unitPrice: number;
  options: CartOption[];
  notes: string;
};

type ReorderOption = {
  optionGroupName: string;
  optionName: string;
};

export type ReorderItem = {
  menuItemId: string | null;
  itemName: string;
  quantity: number;
  notes: string | null;
  options: ReorderOption[];
};

const CART_KEY_PREFIX = "acheiaqui:cart:";
const CART_RETENTION_MS = 24 * 60 * 60 * 1000;

// Only keeps references to the menu: name and price always come from the current version on restore.
const storedCartSchema = z.object({
  savedAt: z.number(),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        menuItemId: z.string().min(1).max(64),
        quantity: z.number().int().min(1).max(999),
        notes: z.string().max(1000),
        optionIds: z.array(z.string().min(1).max(64)).max(100),
      }),
    )
    .max(100),
});

export function calculateCartItemTotal(item: CartItem) {
  const optionsTotal = item.options.reduce(
    (total, option) => total + option.priceDelta,
    0,
  );

  return (item.unitPrice + optionsTotal) * item.quantity;
}

function getCartKey(businessId: string) {
  return `${CART_KEY_PREFIX}${businessId}`;
}

export function saveStoredCart(businessId: string, cart: CartItem[]) {
  try {
    if (cart.length === 0) {
      localStorage.removeItem(getCartKey(businessId));
      return;
    }

    localStorage.setItem(
      getCartKey(businessId),
      JSON.stringify({
        savedAt: Date.now(),
        items: cart.map((item) => ({
          id: item.id,
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          notes: item.notes,
          optionIds: item.options.map((option) => option.optionId),
        })),
      }),
    );
  } catch {
    // No storage (private mode, quota full): the cart stays in memory only.
  }
}

export function clearStoredCart(businessId: string) {
  saveStoredCart(businessId, []);
}

/** On sign-out: the next person to use the device does not inherit the carts. */
export function clearStoredCarts() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(CART_KEY_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Without storage there are no saved carts.
  }
}

function buildCartItem(
  stored: z.infer<typeof storedCartSchema>["items"][number],
  menuItems: MenuItemWithOptions[],
): CartItem | null {
  const menuItem = menuItems.find((item) => item.id === stored.menuItemId);
  if (!menuItem) return null;

  const options: CartOption[] = [];
  for (const optionId of stored.optionIds) {
    const group = menuItem.optionGroups.find((currentGroup) =>
      currentGroup.options.some((option) => option.id === optionId),
    );
    const option = group?.options.find(
      (currentOption) => currentOption.id === optionId,
    );
    if (!group || !option) return null;

    options.push({
      groupId: group.id,
      optionId: option.id,
      groupName: group.name,
      optionName: option.name,
      priceDelta: Number(option.price_delta || 0),
    });
  }

  const fitsGroupLimits = menuItem.optionGroups.every((group) => {
    const selectedCount = options.filter(
      (option) => option.groupId === group.id,
    ).length;
    return (
      selectedCount >= group.min_select && selectedCount <= group.max_select
    );
  });
  if (!fitsGroupLimits) return null;

  return {
    id: stored.id,
    menuItemId: menuItem.id,
    name: menuItem.name,
    description: menuItem.description,
    quantity: stored.quantity,
    unitPrice: Number(menuItem.price || 0),
    options,
    notes: stored.notes,
  };
}

/** Restores the store's saved cart against the current menu; items that no longer exist or are no longer valid are dropped. */
export function loadStoredCart(
  businessId: string,
  menuItems: MenuItemWithOptions[],
): { cartItems: CartItem[]; droppedItemsCount: number } {
  const empty = { cartItems: [], droppedItemsCount: 0 };

  try {
    const raw = localStorage.getItem(getCartKey(businessId));
    if (!raw) return empty;

    const parsed = storedCartSchema.safeParse(JSON.parse(raw));
    if (
      !parsed.success ||
      Date.now() - parsed.data.savedAt > CART_RETENTION_MS
    ) {
      clearStoredCart(businessId);
      return empty;
    }

    const cartItems = parsed.data.items
      .map((item) => buildCartItem(item, menuItems))
      .filter((item): item is CartItem => item !== null);

    return {
      cartItems,
      droppedItemsCount: parsed.data.items.length - cartItems.length,
    };
  } catch {
    clearStoredCart(businessId);
    return empty;
  }
}

function normalizeReorderText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function findReorderMenuItem(
  reorderItem: ReorderItem,
  menuItems: MenuItemWithOptions[],
) {
  if (reorderItem.menuItemId) {
    const itemById = menuItems.find(
      (item) => item.id === reorderItem.menuItemId,
    );
    if (itemById) return itemById;
  }

  const itemName = normalizeReorderText(reorderItem.itemName);
  return menuItems.find(
    (item) => normalizeReorderText(item.name) === itemName,
  );
}

/** "Order again": matches the items of an old order with the current menu (by id and, failing that, by name). */
export function buildReorderCart(
  reorderItems: ReorderItem[],
  menuItems: MenuItemWithOptions[],
) {
  const cartItems: CartItem[] = [];
  let missingOptionsCount = 0;

  reorderItems.forEach((reorderItem) => {
    const menuItem = findReorderMenuItem(reorderItem, menuItems);
    if (!menuItem) return;

    const selectedCountByGroup = new Map<string, number>();
    const options = reorderItem.options.flatMap((reorderOption) => {
      const optionGroupName = normalizeReorderText(
        reorderOption.optionGroupName,
      );
      const optionName = normalizeReorderText(reorderOption.optionName);
      const group = menuItem.optionGroups.find(
        (currentGroup) =>
          normalizeReorderText(currentGroup.name) === optionGroupName,
      );
      const selectedCount = group
        ? selectedCountByGroup.get(group.id) || 0
        : 0;
      const option = group?.options.find(
        (currentOption) =>
          normalizeReorderText(currentOption.name) === optionName,
      );

      if (!group || !option || selectedCount >= group.max_select) {
        missingOptionsCount += 1;
        return [];
      }

      selectedCountByGroup.set(group.id, selectedCount + 1);
      return [
        {
          groupId: group.id,
          optionId: option.id,
          groupName: group.name,
          optionName: option.name,
          priceDelta: Number(option.price_delta || 0),
        },
      ];
    });

    const hasRequiredOptions = menuItem.optionGroups.every((group) => {
      const selectedCount = selectedCountByGroup.get(group.id) || 0;
      return selectedCount >= group.min_select;
    });

    if (!hasRequiredOptions) return;

    cartItems.push({
      id: crypto.randomUUID(),
      menuItemId: menuItem.id,
      name: menuItem.name,
      description: menuItem.description,
      quantity: Math.max(1, Math.floor(reorderItem.quantity)),
      unitPrice: Number(menuItem.price || 0),
      options,
      notes: reorderItem.notes || "",
    });
  });

  return {
    cartItems,
    missingOptionsCount,
    skippedItemsCount: reorderItems.length - cartItems.length,
  };
}
