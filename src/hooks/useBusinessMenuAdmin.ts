import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ZodError } from "../lib/zod";
import { validateMenuItemImageFile } from "../lib/publicImages";
import { logError } from "../lib/logger";
import {
  businessOrderSettingsFormSchema,
  getValidationMessage,
  menuCategoryFormSchema,
  menuItemFormSchema,
  menuOptionFormSchema,
  menuOptionGroupFormSchema,
} from "../lib/validation";
import {
  businessDashboardQueryKeys,
  createBusinessMenuCategory,
  createBusinessMenuItem,
  createBusinessMenuOption,
  createBusinessMenuOptionGroup,
  deleteBusinessMenuCategory,
  deleteBusinessMenuItem,
  deleteBusinessMenuOption,
  deleteBusinessMenuOptionGroup,
  getBusinessMenuAdmin,
  removeBusinessMenuItemImage,
  saveBusinessOrderSettings,
  settingsFormFromBusinessSettings,
  toggleBusinessHasMenu,
  toggleBusinessMenuItemAvailability,
  toggleBusinessMenuOptionAvailability,
  updateBusinessMenuItem,
  updateBusinessMenuOption,
  updateBusinessMenuOptionGroup,
  uploadBusinessMenuItemImage,
} from "../services/businessDashboardService";
import type { PanelNoticeState } from "../components/PanelNotice";
import type {
  MenuCategory,
  MenuItem,
  MenuOption,
  MenuOptionGroup,
  PaymentMethod,
  PixKeyType,
} from "../types/database";

export type BusinessMenuSettingsForm = {
  accepts_delivery: boolean;
  accepts_pickup: boolean;
  delivery_fee: string;
  delivery_fee_second_range_km: string;
  delivery_fee_second_range_fee: string;
  delivery_fee_third_range_fee: string;
  delivery_max_distance_km: string;
  minimum_order: string;
  average_delivery_minutes: string;
  payment_methods: PaymentMethod[];
  pix_key: string;
  pix_key_type: PixKeyType | "";
  pickup_address: string;
  is_open_for_orders: boolean;
};

export type BusinessMenuNewItemForm = {
  name: string;
  description: string;
  price: string;
  category_id: string;
};

export type BusinessMenuEditItemForm = BusinessMenuNewItemForm;

export type BusinessMenuOptionGroupForm = {
  name: string;
  min_select: string;
  max_select: string;
};

export type BusinessMenuOptionForm = {
  name: string;
  price_delta: string;
};

const defaultSettings: BusinessMenuSettingsForm = {
  accepts_delivery: true,
  accepts_pickup: true,
  delivery_fee: "0",
  delivery_fee_second_range_km: "",
  delivery_fee_second_range_fee: "",
  delivery_fee_third_range_fee: "",
  delivery_max_distance_km: "",
  minimum_order: "0",
  average_delivery_minutes: "",
  payment_methods: ["money", "card_on_delivery", "pix"],
  pix_key: "",
  pix_key_type: "",
  pickup_address: "",
  is_open_for_orders: true,
};

const defaultNewItem: BusinessMenuNewItemForm = {
  name: "",
  description: "",
  price: "",
  category_id: "",
};

const defaultOptionGroup: BusinessMenuOptionGroupForm = {
  name: "",
  min_select: "0",
  max_select: "1",
};

const defaultOption: BusinessMenuOptionForm = {
  name: "",
  price_delta: "0",
};

function toMoneyNumber(value: string) {
  return Number(value.replace(",", ".")) || 0;
}

export function useBusinessMenuAdmin({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<PanelNoticeState | null>(null);
  const [categoryToDelete, setCategoryToDelete] =
    useState<MenuCategory | null>(null);
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [newItem, setNewItem] =
    useState<BusinessMenuNewItemForm>(defaultNewItem);
  const [newItemImage, setNewItemImage] = useState<File | null>(null);
  const [newItemImagePreview, setNewItemImagePreview] = useState("");
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editItem, setEditItem] =
    useState<BusinessMenuEditItemForm>(defaultNewItem);
  const [editItemImage, setEditItemImage] = useState<File | null>(null);
  const [editItemImagePreview, setEditItemImagePreview] = useState("");
  const [removeEditItemImage, setRemoveEditItemImage] = useState(false);
  const [newOptionGroup, setNewOptionGroup] =
    useState<BusinessMenuOptionGroupForm>(defaultOptionGroup);
  const [optionGroupEdits, setOptionGroupEdits] = useState<
    Record<string, BusinessMenuOptionGroupForm>
  >({});
  const [optionDrafts, setOptionDrafts] = useState<
    Record<string, BusinessMenuOptionForm>
  >({});
  const [optionEdits, setOptionEdits] = useState<
    Record<string, BusinessMenuOptionForm>
  >({});
  const [settings, setSettings] =
    useState<BusinessMenuSettingsForm>(defaultSettings);

  const menuAdminQuery = useQuery({
    queryKey: businessDashboardQueryKeys.menuAdmin(businessId),
    queryFn: () => getBusinessMenuAdmin(businessId),
  });

  const business = menuAdminQuery.data?.business || null;
  const categories = menuAdminQuery.data?.categories || [];
  const items = menuAdminQuery.data?.items || [];
  const optionGroups = menuAdminQuery.data?.optionGroups || [];
  const itemOptionGroups = menuAdminQuery.data?.itemOptionGroups || [];
  const options = menuAdminQuery.data?.options || [];

  useEffect(() => {
    if (!menuAdminQuery.data?.settings) return;
    setSettings(settingsFormFromBusinessSettings(menuAdminQuery.data.settings));
  }, [menuAdminQuery.data?.settings]);

  useEffect(
    () => () => {
      if (newItemImagePreview) {
        URL.revokeObjectURL(newItemImagePreview);
      }
    },
    [newItemImagePreview],
  );
  useEffect(
    () => () => {
      if (editItemImagePreview) {
        URL.revokeObjectURL(editItemImagePreview);
      }
    },
    [editItemImagePreview],
  );

  const invalidateMenuAdmin = () =>
    queryClient.invalidateQueries({
      queryKey: businessDashboardQueryKeys.menuAdmin(businessId),
    });

  const getOptionGroupsForItem = (itemId: string) =>
    itemOptionGroups
      .filter((link) => link.item_id === itemId)
      .sort((first, second) => first.display_order - second.display_order)
      .map((link) =>
        optionGroups.find((group) => group.id === link.option_group_id),
      )
      .filter((group): group is MenuOptionGroup => Boolean(group));

  const getOptionsForGroup = (groupId: string) =>
    options
      .filter((option) => option.option_group_id === groupId)
      .sort((first, second) => first.display_order - second.display_order);

  const getOptionGroupEdit = (group: MenuOptionGroup) =>
    optionGroupEdits[group.id] || {
      name: group.name,
      min_select: String(group.min_select),
      max_select: String(group.max_select),
    };

  const getOptionEdit = (option: MenuOption) =>
    optionEdits[option.id] || {
      name: option.name,
      price_delta: String(option.price_delta ?? 0),
    };

  const toggleHasMenuMutation = useMutation({
    mutationFn: toggleBusinessHasMenu,
    onSuccess: (nextValue) => {
      invalidateMenuAdmin();
      setNotice({
        type: "success",
        message: nextValue ? "Cardápio ativado." : "Cardápio pausado.",
      });
    },
    onError: () => {
      setNotice({
        type: "error",
        message: "Não foi possível alterar o status do cardápio.",
      });
    },
  });

  const saveSettingsMutation = useMutation({
    mutationFn: saveBusinessOrderSettings,
    onSuccess: () => {
      invalidateMenuAdmin();
      setNotice({ type: "success", message: "Configurações salvas." });
    },
    onError: () => {
      setNotice({
        type: "error",
        message: "Não foi possível salvar as configurações.",
      });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: createBusinessMenuCategory,
    onSuccess: () => {
      setNewCategory("");
      invalidateMenuAdmin();
    },
    onError: () => {
      setNotice({
        type: "error",
        message: "Não foi possível criar a categoria.",
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: deleteBusinessMenuCategory,
    onSuccess: () => {
      setCategoryToDelete(null);
      invalidateMenuAdmin();
    },
    onError: () => {
      setNotice({
        type: "error",
        message: "Não foi possível remover a categoria.",
      });
    },
  });

  const createItemMutation = useMutation({
    mutationFn: async () => {
      const parsedItem = menuItemFormSchema.safeParse({
        ...newItem,
        price: toMoneyNumber(newItem.price),
      });
      if (!parsedItem.success) {
        throw parsedItem.error;
      }

      const itemId = crypto.randomUUID();
      let uploadedImage: Awaited<
        ReturnType<typeof uploadBusinessMenuItemImage>
      > | null = null;

      if (newItemImage) {
        try {
          uploadedImage = await uploadBusinessMenuItemImage({
            businessId,
            itemId,
            file: newItemImage,
          });
        } catch (imageError) {
          logError("Erro ao enviar imagem do item.", imageError, {
            businessId,
            itemId,
          });
          throw new Error("Não foi possível enviar a imagem do item.");
        }
      }

      try {
        await createBusinessMenuItem({
          businessId,
          itemId,
          input: parsedItem.data,
          displayOrder: items.length,
          imageUrl: uploadedImage ? uploadedImage.publicUrl : null,
        });
      } catch (createError) {
        if (uploadedImage) {
          try {
            await removeBusinessMenuItemImage(uploadedImage.filePath);
          } catch (cleanupError) {
            logError("Erro ao limpar imagem de item não criado.", cleanupError, {
              businessId,
              itemId,
              filePath: uploadedImage.filePath,
            });
          }
        }
        throw createError;
      }
    },
    onSuccess: () => {
      setNewItem(defaultNewItem);
      setNewItemImage(null);
      setNewItemImagePreview("");
      invalidateMenuAdmin();
      setNotice({
        type: "success",
        message: "Item adicionado ao cardápio.",
      });
    },
    onError: (error) => {
      if (error instanceof ZodError) {
        setNotice({
          type: "error",
          message: getValidationMessage(error),
        });
        return;
      }

      logError("Erro ao criar item do cardápio.", error, { businessId });
      setNotice({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível criar o item.",
      });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async () => {
      if (!editingItem) return;

      const parsedItem = menuItemFormSchema.safeParse({
        ...editItem,
        price: toMoneyNumber(editItem.price),
      });
      if (!parsedItem.success) {
        throw parsedItem.error;
      }

      let imageUrl: string | null | undefined;
      if (editItemImage) {
        try {
          const uploadedImage = await uploadBusinessMenuItemImage({
            businessId,
            itemId: editingItem.id,
            file: editItemImage,
          });
          imageUrl = uploadedImage.publicUrl;
        } catch (imageError) {
          logError("Erro ao atualizar imagem do item.", imageError, {
            businessId,
            itemId: editingItem.id,
          });
          throw new Error("Não foi possível enviar a nova imagem do item.");
        }
      } else if (removeEditItemImage) {
        imageUrl = null;
      }

      await updateBusinessMenuItem({
        itemId: editingItem.id,
        input: parsedItem.data,
        imageUrl,
      });

      if (removeEditItemImage && editingItem.image_url && !editItemImage) {
        try {
          await removeBusinessMenuItemImage(
            `menu-items/${businessId}/${editingItem.id}.avif`,
          );
        } catch (cleanupError) {
          logError("Erro ao remover imagem antiga do item.", cleanupError, {
            businessId,
            itemId: editingItem.id,
          });
        }
      }
    },
    onSuccess: () => {
      cancelEditingItem();
      invalidateMenuAdmin();
      setNotice({
        type: "success",
        message: "Item atualizado.",
      });
    },
    onError: (error) => {
      if (error instanceof ZodError) {
        setNotice({
          type: "error",
          message: getValidationMessage(error),
        });
        return;
      }

      logError("Erro ao atualizar item do cardápio.", error, {
        businessId,
        itemId: editingItem?.id,
      });
      setNotice({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível atualizar o item.",
      });
    },
  });

  const toggleItemAvailabilityMutation = useMutation({
    mutationFn: toggleBusinessMenuItemAvailability,
    onSuccess: () => {
      invalidateMenuAdmin();
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: deleteBusinessMenuItem,
    onSuccess: () => {
      setItemToDelete(null);
      invalidateMenuAdmin();
    },
    onError: () => {
      setNotice({ type: "error", message: "Não foi possível remover o item." });
    },
  });

  const createOptionGroupMutation = useMutation({
    mutationFn: async () => {
      if (!editingItem) return;

      const parsedGroup = menuOptionGroupFormSchema.safeParse({
        ...newOptionGroup,
        min_select: Number(newOptionGroup.min_select),
        max_select: Number(newOptionGroup.max_select),
      });
      if (!parsedGroup.success) throw parsedGroup.error;

      await createBusinessMenuOptionGroup({
        businessId,
        itemId: editingItem.id,
        input: parsedGroup.data,
        displayOrder: getOptionGroupsForItem(editingItem.id).length,
      });
    },
    onSuccess: () => {
      setNewOptionGroup(defaultOptionGroup);
      invalidateMenuAdmin();
      setNotice({ type: "success", message: "Grupo de complemento criado." });
    },
    onError: (error) => {
      if (error instanceof ZodError) {
        setNotice({ type: "error", message: getValidationMessage(error) });
        return;
      }
      setNotice({
        type: "error",
        message: "Não foi possível criar o grupo de complemento.",
      });
    },
  });

  const updateOptionGroupMutation = useMutation({
    mutationFn: async (group: MenuOptionGroup) => {
      const edit = getOptionGroupEdit(group);
      const parsedGroup = menuOptionGroupFormSchema.safeParse({
        ...edit,
        min_select: Number(edit.min_select),
        max_select: Number(edit.max_select),
      });
      if (!parsedGroup.success) throw parsedGroup.error;

      await updateBusinessMenuOptionGroup({
        groupId: group.id,
        input: parsedGroup.data,
      });
    },
    onSuccess: () => {
      invalidateMenuAdmin();
      setNotice({ type: "success", message: "Grupo de complemento salvo." });
    },
    onError: (error) => {
      if (error instanceof ZodError) {
        setNotice({ type: "error", message: getValidationMessage(error) });
        return;
      }
      setNotice({
        type: "error",
        message: "Não foi possível salvar o grupo de complemento.",
      });
    },
  });

  const deleteOptionGroupMutation = useMutation({
    mutationFn: deleteBusinessMenuOptionGroup,
    onSuccess: () => {
      invalidateMenuAdmin();
      setNotice({ type: "success", message: "Grupo de complemento removido." });
    },
    onError: () => {
      setNotice({
        type: "error",
        message: "Não foi possível remover o grupo de complemento.",
      });
    },
  });

  const createOptionMutation = useMutation({
    mutationFn: async (groupId: string) => {
      const draft = optionDrafts[groupId] || defaultOption;
      const parsedOption = menuOptionFormSchema.safeParse({
        ...draft,
        price_delta: toMoneyNumber(draft.price_delta),
      });
      if (!parsedOption.success) throw parsedOption.error;

      await createBusinessMenuOption({
        groupId,
        input: parsedOption.data,
        displayOrder: getOptionsForGroup(groupId).length,
      });
    },
    onSuccess: (_data, groupId) => {
      setOptionDrafts((current) => ({
        ...current,
        [groupId]: defaultOption,
      }));
      invalidateMenuAdmin();
      setNotice({ type: "success", message: "Complemento criado." });
    },
    onError: (error) => {
      if (error instanceof ZodError) {
        setNotice({ type: "error", message: getValidationMessage(error) });
        return;
      }
      setNotice({
        type: "error",
        message: "Não foi possível criar o complemento.",
      });
    },
  });

  const updateOptionMutation = useMutation({
    mutationFn: async (option: MenuOption) => {
      const edit = getOptionEdit(option);
      const parsedOption = menuOptionFormSchema.safeParse({
        ...edit,
        price_delta: toMoneyNumber(edit.price_delta),
      });
      if (!parsedOption.success) throw parsedOption.error;

      await updateBusinessMenuOption({
        optionId: option.id,
        input: parsedOption.data,
      });
    },
    onSuccess: () => {
      invalidateMenuAdmin();
      setNotice({ type: "success", message: "Complemento salvo." });
    },
    onError: (error) => {
      if (error instanceof ZodError) {
        setNotice({ type: "error", message: getValidationMessage(error) });
        return;
      }
      setNotice({
        type: "error",
        message: "Não foi possível salvar o complemento.",
      });
    },
  });

  const toggleOptionAvailabilityMutation = useMutation({
    mutationFn: toggleBusinessMenuOptionAvailability,
    onSuccess: () => {
      invalidateMenuAdmin();
    },
  });

  const deleteOptionMutation = useMutation({
    mutationFn: deleteBusinessMenuOption,
    onSuccess: () => {
      invalidateMenuAdmin();
      setNotice({ type: "success", message: "Complemento removido." });
    },
    onError: () => {
      setNotice({
        type: "error",
        message: "Não foi possível remover o complemento.",
      });
    },
  });

  const toggleHasMenu = () => {
    if (!business) return;
    toggleHasMenuMutation.mutate(business);
  };

  const saveSettings = () => {
    const parsedSettings = businessOrderSettingsFormSchema.safeParse({
      ...settings,
      delivery_fee: toMoneyNumber(settings.delivery_fee),
      delivery_fee_second_range_km: settings.delivery_fee_second_range_km
        ? toMoneyNumber(settings.delivery_fee_second_range_km)
        : "",
      delivery_fee_second_range_fee: settings.delivery_fee_second_range_fee
        ? toMoneyNumber(settings.delivery_fee_second_range_fee)
        : "",
      delivery_fee_third_range_fee: settings.delivery_fee_third_range_fee
        ? toMoneyNumber(settings.delivery_fee_third_range_fee)
        : "",
      delivery_max_distance_km: settings.delivery_max_distance_km
        ? toMoneyNumber(settings.delivery_max_distance_km)
        : "",
      minimum_order: toMoneyNumber(settings.minimum_order),
    });
    if (!parsedSettings.success) {
      setNotice({
        type: "error",
        message: getValidationMessage(parsedSettings.error),
      });
      return;
    }

    saveSettingsMutation.mutate({
      businessId,
      settings: parsedSettings.data,
    });
  };

  const createCategory = () => {
    const parsedCategory = menuCategoryFormSchema.safeParse({
      name: newCategory,
    });
    if (!parsedCategory.success) {
      setNotice({
        type: "error",
        message: getValidationMessage(parsedCategory.error),
      });
      return;
    }

    createCategoryMutation.mutate({
      businessId,
      name: parsedCategory.data.name,
      displayOrder: categories.length,
    });
  };

  const deleteCategory = () => {
    if (!categoryToDelete) return;
    deleteCategoryMutation.mutate(categoryToDelete.id);
  };

  const selectNewItemImage = (file: File | null) => {
    if (!file) {
      if (newItemImagePreview) {
        URL.revokeObjectURL(newItemImagePreview);
      }
      setNewItemImage(null);
      setNewItemImagePreview("");
      return;
    }

    const validation = validateMenuItemImageFile(file);
    if (validation) {
      setNotice({ type: "error", message: validation });
      return;
    }

    if (newItemImagePreview) {
      URL.revokeObjectURL(newItemImagePreview);
    }
    setNewItemImage(file);
    setNewItemImagePreview(URL.createObjectURL(file));
  };

  function startEditingItem(item: MenuItem) {
    if (editItemImagePreview) {
      URL.revokeObjectURL(editItemImagePreview);
    }

    setEditingItem(item);
    setEditItem({
      name: item.name,
      description: item.description || "",
      price: String(item.price ?? ""),
      category_id: item.category_id || "",
    });
    setEditItemImage(null);
    setEditItemImagePreview("");
    setRemoveEditItemImage(false);
    setNewOptionGroup(defaultOptionGroup);
    setOptionGroupEdits({});
    setOptionDrafts({});
    setOptionEdits({});
  }

  function cancelEditingItem() {
    if (editItemImagePreview) {
      URL.revokeObjectURL(editItemImagePreview);
    }

    setEditingItem(null);
    setEditItem(defaultNewItem);
    setEditItemImage(null);
    setEditItemImagePreview("");
    setRemoveEditItemImage(false);
    setNewOptionGroup(defaultOptionGroup);
    setOptionGroupEdits({});
    setOptionDrafts({});
    setOptionEdits({});
  }

  const selectEditItemImage = (file: File | null) => {
    if (!file) {
      if (editItemImagePreview) {
        URL.revokeObjectURL(editItemImagePreview);
      }
      setEditItemImage(null);
      setEditItemImagePreview("");
      return;
    }

    const validation = validateMenuItemImageFile(file);
    if (validation) {
      setNotice({ type: "error", message: validation });
      return;
    }

    if (editItemImagePreview) {
      URL.revokeObjectURL(editItemImagePreview);
    }
    setEditItemImage(file);
    setEditItemImagePreview(URL.createObjectURL(file));
    setRemoveEditItemImage(false);
  };

  function toggleRemoveEditItemImage() {
    if (editItemImagePreview) {
      URL.revokeObjectURL(editItemImagePreview);
    }

    setEditItemImage(null);
    setEditItemImagePreview("");
    setRemoveEditItemImage((current) => !current);
  }

  const createItem = () => {
    createItemMutation.mutate();
  };

  const toggleItemAvailability = (item: MenuItem) => {
    toggleItemAvailabilityMutation.mutate(item);
  };

  const updateItem = () => {
    updateItemMutation.mutate();
  };

  const deleteItem = () => {
    if (!itemToDelete) return;
    deleteItemMutation.mutate(itemToDelete.id);
  };

  const setOptionGroupEdit = (
    groupId: string,
    value: BusinessMenuOptionGroupForm,
  ) => {
    setOptionGroupEdits((current) => ({ ...current, [groupId]: value }));
  };

  const setOptionDraft = (groupId: string, value: BusinessMenuOptionForm) => {
    setOptionDrafts((current) => ({ ...current, [groupId]: value }));
  };

  const setOptionEdit = (optionId: string, value: BusinessMenuOptionForm) => {
    setOptionEdits((current) => ({ ...current, [optionId]: value }));
  };

  const createOptionGroup = () => {
    createOptionGroupMutation.mutate();
  };

  const updateOptionGroup = (group: MenuOptionGroup) => {
    updateOptionGroupMutation.mutate(group);
  };

  const deleteOptionGroup = (group: MenuOptionGroup) => {
    deleteOptionGroupMutation.mutate(group.id);
  };

  const createOption = (groupId: string) => {
    createOptionMutation.mutate(groupId);
  };

  const updateOption = (option: MenuOption) => {
    updateOptionMutation.mutate(option);
  };

  const toggleOptionAvailability = (option: MenuOption) => {
    toggleOptionAvailabilityMutation.mutate(option);
  };

  const deleteOption = (option: MenuOption) => {
    deleteOptionMutation.mutate(option.id);
  };

  const togglePaymentMethod = (method: PaymentMethod) => {
    setSettings((current) => {
      const selected = current.payment_methods.includes(method);
      return {
        ...current,
        payment_methods: selected
          ? current.payment_methods.filter((item) => item !== method)
          : [...current.payment_methods, method],
      };
    });
  };

  return {
    business,
    categories,
    items,
    optionGroups,
    itemOptionGroups,
    options,
    loading: menuAdminQuery.isLoading,
    loadError: menuAdminQuery.error,
    loadMenuAdmin: menuAdminQuery.refetch,
    savingSettings: saveSettingsMutation.isPending,
    creatingItem: createItemMutation.isPending,
    updatingItem: updateItemMutation.isPending,
    savingOptionGroup:
      createOptionGroupMutation.isPending ||
      updateOptionGroupMutation.isPending ||
      deleteOptionGroupMutation.isPending,
    savingOption:
      createOptionMutation.isPending ||
      updateOptionMutation.isPending ||
      toggleOptionAvailabilityMutation.isPending ||
      deleteOptionMutation.isPending,
    notice,
    setNotice,
    categoryToDelete,
    setCategoryToDelete,
    itemToDelete,
    setItemToDelete,
    newCategory,
    setNewCategory,
    newItem,
    setNewItem,
    newItemImage,
    newItemImagePreview,
    editingItem,
    editItem,
    setEditItem,
    editItemImage,
    editItemImagePreview,
    removeEditItemImage,
    newOptionGroup,
    setNewOptionGroup,
    optionDrafts,
    getOptionGroupsForItem,
    getOptionsForGroup,
    getOptionGroupEdit,
    getOptionEdit,
    setOptionGroupEdit,
    setOptionDraft,
    setOptionEdit,
    settings,
    setSettings,
    toggleHasMenu,
    saveSettings,
    createCategory,
    deleteCategory,
    selectNewItemImage,
    createItem,
    startEditingItem,
    cancelEditingItem,
    selectEditItemImage,
    toggleRemoveEditItemImage,
    updateItem,
    toggleItemAvailability,
    deleteItem,
    createOptionGroup,
    updateOptionGroup,
    deleteOptionGroup,
    createOption,
    updateOption,
    toggleOptionAvailability,
    deleteOption,
    togglePaymentMethod,
  };
}
