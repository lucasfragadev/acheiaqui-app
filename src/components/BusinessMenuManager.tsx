import { ExternalLink, ImagePlus, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { formatMoney } from "../lib/orderUtils";
import { pixKeyPlaceholder, pixKeyTypeLabel, pixKeyTypes } from "../lib/pixKey";
import { getDashboardErrorMessage } from "../services/businessDashboardService";
import { useBusinessMenuAdmin } from "../hooks/useBusinessMenuAdmin";
import { PanelNotice } from "./PanelNotice";
import { PanelActionDialog } from "./PanelActionDialog";
import { PanelErrorState } from "./PanelErrorState";
import type { PaymentMethod, PixKeyType } from "../types/database";

const paymentOptions: Array<{ value: PaymentMethod; label: string }> = [
  { value: "money", label: "Dinheiro" },
  { value: "card_on_delivery", label: "Cartão na entrega" },
  { value: "pix", label: "Pix" },
];

export function BusinessMenuManager({ businessId }: { businessId: string }) {
  const {
    business,
    categories,
    items,
    loading,
    loadError,
    loadMenuAdmin,
    savingSettings,
    creatingItem,
    updatingItem,
    savingOptionGroup,
    savingOption,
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
  } = useBusinessMenuAdmin({ businessId });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gold-base border-t-transparent" />
      </div>
    );
  }

  if (loadError) {
    return (
      <PanelErrorState
        title="Não foi possível carregar o cardápio"
        message={getDashboardErrorMessage(
          loadError,
          "As configurações, categorias ou itens do cardápio não foram carregados.",
        )}
        onRetry={() => void loadMenuAdmin()}
      />
    );
  }

  if (business?.menu_enabled !== true) {
    return (
      <div className="space-y-6">
        <PanelNotice notice={notice} onClose={() => setNotice(null)} />
        <section className="rounded-xl border border-gold-subtle bg-brand-shadow/60 p-5">
          <h2 className="text-lg font-bold text-content-primary">
            Cardápio digital
          </h2>
          <p className="mt-2 text-sm text-content-subtitle">
            O acesso ao Cardápio não está liberado para este estabelecimento.
            Fale com o administrador para habilitar este recurso no plano ou no
            tipo de negócio.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PanelNotice notice={notice} onClose={() => setNotice(null)} />
      <PanelActionDialog
        open={Boolean(categoryToDelete)}
        title="Remover categoria"
        description={
          categoryToDelete
            ? `Remover "${categoryToDelete.name}"? Os itens dessa categoria ficarão sem categoria.`
            : undefined
        }
        confirmLabel="Remover"
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={deleteCategory}
      />
      <PanelActionDialog
        open={Boolean(itemToDelete)}
        title="Remover item"
        description={
          itemToDelete
            ? `Remover "${itemToDelete.name}" do cardápio?`
            : "Remover este item do cardápio?"
        }
        confirmLabel="Remover"
        onCancel={() => setItemToDelete(null)}
        onConfirm={deleteItem}
      />

      <section className="rounded-xl border border-gold-subtle bg-brand-shadow/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-content-primary">
              Cardápio digital
            </h2>
            <p className="text-sm text-content-subtitle">
              Ative para liberar a rota pública de pedidos.
            </p>
          </div>
          <button
            onClick={toggleHasMenu}
            className={`rounded-xl px-4 py-3 font-semibold ${
              business?.has_menu
                ? "bg-status-open/20 text-status-open border border-status-open/40"
                : "bg-brand-base text-content-subtitle border border-gold-subtle"
            }`}
          >
            {business?.has_menu ? "Cardápio ativo" : "Ativar cardápio"}
          </button>
        </div>

        {business?.has_menu && business.slug && (
          <a
            href={`/cardapio/${business.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold-base"
          >
            Abrir cardápio público
            <ExternalLink size={15} />
          </a>
        )}
      </section>

      <section className="rounded-xl border border-gold-subtle bg-brand-shadow/60 p-5">
        <h2 className="mb-4 text-lg font-bold text-content-primary">
          Configurações de pedido
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-content-primary">
            <input
              type="checkbox"
              checked={settings.accepts_delivery}
              onChange={(event) =>
                setSettings({ ...settings, accepts_delivery: event.target.checked })
              }
            />
            Aceita entrega
          </label>
          <label className="flex items-center gap-2 text-content-primary">
            <input
              type="checkbox"
              checked={settings.accepts_pickup}
              onChange={(event) =>
                setSettings({ ...settings, accepts_pickup: event.target.checked })
              }
            />
            Aceita retirada
          </label>
          <label className="flex items-center gap-2 text-content-primary">
            <input
              type="checkbox"
              checked={settings.is_open_for_orders}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  is_open_for_orders: event.target.checked,
                })
              }
            />
            Aberto para pedidos
          </label>
        </div>

        <div className="mt-4 rounded-xl border border-gold-subtle/40 bg-brand-base/50 p-4">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-content-primary">
              Faixas de entrega
            </h3>
            <p className="text-xs text-content-muted">
              Use somente o primeiro valor para frete fixo ou preencha as três
              faixas para cobrar por distância.
            </p>
          </div>

          <div className="grid gap-3">
            <DeliveryRangeRow
              number="1"
              label="Até 3 km"
              value={settings.delivery_fee}
              onChange={(value) =>
                setSettings({ ...settings, delivery_fee: value })
              }
            />
            <DeliveryRangeRow
              number="2"
              label="Acima de 3 km até"
              limitValue={settings.delivery_fee_second_range_km}
              value={settings.delivery_fee_second_range_fee}
              onLimitChange={(value) =>
                setSettings({ ...settings, delivery_fee_second_range_km: value })
              }
              onChange={(value) =>
                setSettings({ ...settings, delivery_fee_second_range_fee: value })
              }
            />
            <DeliveryRangeRow
              number="3"
              label={`Acima de ${
                settings.delivery_fee_second_range_km || "..."
              } km até o limite`}
              value={settings.delivery_fee_third_range_fee}
              onChange={(value) =>
                setSettings({ ...settings, delivery_fee_third_range_fee: value })
              }
            />
          </div>

          <div className="mt-3 rounded-xl border border-gold-subtle/30 bg-brand-shadow/40 p-3">
            <Input
              label="Entregar até quantos km?"
              value={settings.delivery_max_distance_km}
              onChange={(value) =>
                setSettings({ ...settings, delivery_max_distance_km: value })
              }
            />
            <p className="mt-2 text-xs text-content-muted">
              Endereços acima desse limite não poderão finalizar o pedido para
              entrega.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Input
            label="Pedido mínimo"
            value={settings.minimum_order}
            onChange={(value) => setSettings({ ...settings, minimum_order: value })}
          />
          <Input
            label="Tempo médio (min)"
            value={settings.average_delivery_minutes}
            onChange={(value) =>
              setSettings({ ...settings, average_delivery_minutes: value })
            }
          />
        </div>

        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-content-primary">
            Pagamentos
          </p>
          <div className="flex flex-wrap gap-2">
            {paymentOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => togglePaymentMethod(option.value)}
                className={`rounded-full px-3 py-2 text-sm font-semibold ${
                  settings.payment_methods.includes(option.value)
                    ? "bg-gold-base text-brand-shadow"
                    : "bg-brand-base text-content-subtitle border border-gold-subtle"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-content-muted">
              Tipo da chave Pix
            </span>
            <select
              value={settings.pix_key_type}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  pix_key_type: event.target.value as PixKeyType | "",
                })
              }
              className="w-full rounded-xl border border-gold-subtle bg-brand-base px-4 py-3 text-content-primary outline-none focus:border-gold-base"
            >
              <option value="">Escolha o tipo</option>
              {pixKeyTypes.map((type) => (
                <option key={type} value={type}>
                  {pixKeyTypeLabel[type]}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="Chave Pix"
            value={settings.pix_key}
            placeholder={
              settings.pix_key_type
                ? pixKeyPlaceholder[settings.pix_key_type]
                : undefined
            }
            onChange={(value) => setSettings({ ...settings, pix_key: value })}
          />
          {settings.pix_key && !settings.pix_key_type && (
            <p className="text-xs font-semibold text-red-200 sm:col-span-2">
              Escolha o tipo da chave. Sem ele, o Pix não aparece no cardápio.
            </p>
          )}
          <Input
            label="Endereço de retirada"
            value={settings.pickup_address}
            onChange={(value) =>
              setSettings({ ...settings, pickup_address: value })
            }
          />
        </div>

        <button
          onClick={saveSettings}
          disabled={savingSettings}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gold-gradient px-5 py-3 font-semibold text-brand-shadow disabled:opacity-60"
        >
          <Save size={18} />
          {savingSettings ? "Salvando..." : "Salvar configurações"}
        </button>
      </section>

      <section className="rounded-xl border border-gold-subtle bg-brand-shadow/60 p-5">
        <h2 className="mb-4 text-lg font-bold text-content-primary">
          Categorias
        </h2>
        <div className="flex gap-2">
          <input
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            placeholder="Ex: Bebidas"
            className="min-w-0 flex-1 rounded-xl border border-gold-subtle bg-brand-base px-4 py-3 text-content-primary outline-none focus:border-gold-base"
          />
          <button
            onClick={createCategory}
            className="rounded-xl bg-gold-gradient px-4 font-semibold text-brand-shadow"
          >
            <Plus size={19} />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((category) => (
            <span
              key={category.id}
              className="inline-flex items-center gap-2 rounded-full bg-brand-base px-3 py-2 text-sm text-content-subtitle border border-gold-subtle/40"
            >
              {category.name}
              <button
                type="button"
                onClick={() => setCategoryToDelete(category)}
                className="text-content-muted hover:text-status-closed"
                aria-label={`Remover categoria ${category.name}`}
              >
                <Trash2 size={13} />
              </button>
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-gold-subtle bg-brand-shadow/60 p-5">
        <h2 className="mb-4 text-lg font-bold text-content-primary">Itens</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Nome"
            value={newItem.name}
            onChange={(value) => setNewItem({ ...newItem, name: value })}
          />
          <Input
            label="Preço"
            value={newItem.price}
            onChange={(value) => setNewItem({ ...newItem, price: value })}
          />
          <select
            value={newItem.category_id}
            onChange={(event) =>
              setNewItem({ ...newItem, category_id: event.target.value })
            }
            className="rounded-xl border border-gold-subtle bg-brand-base px-4 py-3 text-content-primary outline-none focus:border-gold-base"
          >
            <option value="">Sem categoria</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <div>
            <span className="mb-1 block text-xs font-semibold text-content-muted">
              Imagem .avif
            </span>
            <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gold-subtle bg-brand-base px-4 py-3 text-sm font-semibold text-content-subtitle transition hover:border-gold-base">
              <ImagePlus size={17} />
              {newItemImage ? newItemImage.name : "Selecionar .avif"}
              <input
                type="file"
                accept="image/avif,.avif"
                className="hidden"
                onChange={(event) =>
                  selectNewItemImage(event.target.files?.[0] || null)
                }
              />
            </label>
          </div>
          {newItemImagePreview && (
            <div className="relative overflow-hidden rounded-xl border border-gold-subtle bg-brand-base">
              <img
                src={newItemImagePreview}
                alt="Preview da imagem do item"
                className="h-32 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => selectNewItemImage(null)}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-brand-shadow/80 text-content-primary"
                aria-label="Remover imagem"
              >
                <X size={16} />
              </button>
            </div>
          )}
          <textarea
            value={newItem.description}
            onChange={(event) =>
              setNewItem({ ...newItem, description: event.target.value })
            }
            placeholder="Descrição"
            className="sm:col-span-2 h-24 rounded-xl border border-gold-subtle bg-brand-base px-4 py-3 text-content-primary outline-none focus:border-gold-base"
          />
        </div>
        <button
          onClick={createItem}
          disabled={creatingItem}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gold-gradient px-5 py-3 font-semibold text-brand-shadow disabled:opacity-60"
        >
          <Plus size={18} />
          {creatingItem ? "Salvando..." : "Adicionar item"}
        </button>

        <div className="mt-6 space-y-3">
          {editingItem && (
            <div className="rounded-xl border border-gold-subtle bg-brand-shadow/70 p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-content-primary">
                    Editar item
                  </h3>
                  <p className="text-sm text-content-subtitle">
                    Ajuste nome, preço, descrição, categoria e imagem.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={cancelEditingItem}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-subtle text-content-subtitle"
                  aria-label="Cancelar edição"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Nome"
                  value={editItem.name}
                  onChange={(value) => setEditItem({ ...editItem, name: value })}
                />
                <Input
                  label="Preço"
                  value={editItem.price}
                  onChange={(value) => setEditItem({ ...editItem, price: value })}
                />
                <select
                  value={editItem.category_id}
                  onChange={(event) =>
                    setEditItem({ ...editItem, category_id: event.target.value })
                  }
                  className="rounded-xl border border-gold-subtle bg-brand-base px-4 py-3 text-content-primary outline-none focus:border-gold-base"
                >
                  <option value="">Sem categoria</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <div>
                  <span className="mb-1 block text-xs font-semibold text-content-muted">
                    Imagem .avif
                  </span>
                  <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gold-subtle bg-brand-base px-4 py-3 text-sm font-semibold text-content-subtitle transition hover:border-gold-base">
                    <ImagePlus size={17} />
                    {editItemImage ? editItemImage.name : "Trocar imagem"}
                    <input
                      type="file"
                      accept="image/avif,.avif"
                      className="hidden"
                      onChange={(event) =>
                        selectEditItemImage(event.target.files?.[0] || null)
                      }
                    />
                  </label>
                </div>

                {(editItemImagePreview ||
                  (editingItem.image_url && !removeEditItemImage)) && (
                  <div className="relative overflow-hidden rounded-xl border border-gold-subtle bg-brand-base">
                    <img
                      src={editItemImagePreview || editingItem.image_url || ""}
                      alt="Imagem atual do item"
                      className="h-32 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={
                        editItemImagePreview
                          ? () => selectEditItemImage(null)
                          : toggleRemoveEditItemImage
                      }
                      className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-brand-shadow/80 text-content-primary"
                      aria-label="Remover imagem"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}

                {editingItem.image_url && !editItemImagePreview && (
                  <button
                    type="button"
                    onClick={toggleRemoveEditItemImage}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                      removeEditItemImage
                        ? "border-status-closed/50 bg-status-closed/10 text-status-closed"
                        : "border-gold-subtle text-content-subtitle"
                    }`}
                  >
                    {removeEditItemImage
                      ? "Imagem será removida"
                      : "Remover imagem atual"}
                  </button>
                )}

                <textarea
                  value={editItem.description}
                  onChange={(event) =>
                    setEditItem({ ...editItem, description: event.target.value })
                  }
                  placeholder="Descrição"
                  className="sm:col-span-2 h-24 rounded-xl border border-gold-subtle bg-brand-base px-4 py-3 text-content-primary outline-none focus:border-gold-base"
                />
              </div>

              <div className="mt-6 rounded-xl border border-gold-subtle/40 bg-brand-base/50 p-4">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-content-primary">
                      Complementos do item
                    </h4>
                    <p className="text-sm text-content-subtitle">
                      Grupos e adicionais que aparecem na tela do pedido.
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_100px_100px_auto] sm:items-end">
                  <Input
                    label="Novo grupo"
                    value={newOptionGroup.name}
                    onChange={(value) =>
                      setNewOptionGroup({ ...newOptionGroup, name: value })
                    }
                  />
                  <Input
                    label="Mínimo"
                    value={newOptionGroup.min_select}
                    onChange={(value) =>
                      setNewOptionGroup({
                        ...newOptionGroup,
                        min_select: value,
                      })
                    }
                  />
                  <Input
                    label="Máximo"
                    value={newOptionGroup.max_select}
                    onChange={(value) =>
                      setNewOptionGroup({
                        ...newOptionGroup,
                        max_select: value,
                      })
                    }
                  />
                  <button
                    type="button"
                    onClick={createOptionGroup}
                    disabled={savingOptionGroup}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gold-gradient px-4 font-semibold text-brand-shadow disabled:opacity-60"
                  >
                    <Plus size={17} />
                    Grupo
                  </button>
                </div>

                <div className="mt-5 space-y-4">
                  {getOptionGroupsForItem(editingItem.id).map((group) => {
                    const groupEdit = getOptionGroupEdit(group);
                    const optionDraft = optionDrafts[group.id] || {
                      name: "",
                      price_delta: "0",
                    };

                    return (
                      <div
                        key={group.id}
                        className="rounded-xl border border-gold-subtle/30 bg-brand-shadow/40 p-4"
                      >
                        <div className="grid gap-3 sm:grid-cols-[1fr_90px_90px_auto_auto] sm:items-end">
                          <Input
                            label="Grupo"
                            value={groupEdit.name}
                            onChange={(value) =>
                              setOptionGroupEdit(group.id, {
                                ...groupEdit,
                                name: value,
                              })
                            }
                          />
                          <Input
                            label="Mínimo"
                            value={groupEdit.min_select}
                            onChange={(value) =>
                              setOptionGroupEdit(group.id, {
                                ...groupEdit,
                                min_select: value,
                              })
                            }
                          />
                          <Input
                            label="Máximo"
                            value={groupEdit.max_select}
                            onChange={(value) =>
                              setOptionGroupEdit(group.id, {
                                ...groupEdit,
                                max_select: value,
                              })
                            }
                          />
                          <button
                            type="button"
                            onClick={() => updateOptionGroup(group)}
                            disabled={savingOptionGroup}
                            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-gold-subtle px-4 font-semibold text-gold-base disabled:opacity-60"
                          >
                            <Save size={16} />
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteOptionGroup(group)}
                            disabled={savingOptionGroup}
                            className="inline-flex h-12 items-center justify-center rounded-xl bg-status-closed/20 px-4 text-status-closed disabled:opacity-60"
                            aria-label={`Remover grupo ${group.name}`}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>

                        <div className="mt-4 space-y-2">
                          {getOptionsForGroup(group.id).map((option) => {
                            const optionEdit = getOptionEdit(option);

                            return (
                              <div
                                key={option.id}
                                className="grid gap-2 rounded-xl border border-gold-subtle/20 bg-brand-base/70 p-3 sm:grid-cols-[1fr_120px_auto_auto_auto] sm:items-end"
                              >
                                <Input
                                  label="Complemento"
                                  value={optionEdit.name}
                                  onChange={(value) =>
                                    setOptionEdit(option.id, {
                                      ...optionEdit,
                                      name: value,
                                    })
                                  }
                                />
                                <Input
                                  label="Adicional R$"
                                  value={optionEdit.price_delta}
                                  onChange={(value) =>
                                    setOptionEdit(option.id, {
                                      ...optionEdit,
                                      price_delta: value,
                                    })
                                  }
                                />
                                <button
                                  type="button"
                                  onClick={() => updateOption(option)}
                                  disabled={savingOption}
                                  className="h-12 rounded-xl border border-gold-subtle px-4 font-semibold text-gold-base disabled:opacity-60"
                                >
                                  Salvar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleOptionAvailability(option)}
                                  disabled={savingOption}
                                  className={`h-12 rounded-xl px-4 text-sm font-semibold disabled:opacity-60 ${
                                    option.is_available
                                      ? "bg-status-open/20 text-status-open"
                                      : "bg-brand-shadow text-content-muted"
                                  }`}
                                >
                                  {option.is_available ? "Disponível" : "Oculto"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteOption(option)}
                                  disabled={savingOption}
                                  className="h-12 rounded-xl bg-status-closed/20 px-4 text-status-closed disabled:opacity-60"
                                  aria-label={`Remover complemento ${option.name}`}
                                >
                                  <Trash2 size={17} />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
                          <Input
                            label="Novo complemento"
                            value={optionDraft.name}
                            onChange={(value) =>
                              setOptionDraft(group.id, {
                                ...optionDraft,
                                name: value,
                              })
                            }
                          />
                          <Input
                            label="Adicional R$"
                            value={optionDraft.price_delta}
                            onChange={(value) =>
                              setOptionDraft(group.id, {
                                ...optionDraft,
                                price_delta: value,
                              })
                            }
                          />
                          <button
                            type="button"
                            onClick={() => createOption(group.id)}
                            disabled={savingOption}
                            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gold-gradient px-4 font-semibold text-brand-shadow disabled:opacity-60"
                          >
                            <Plus size={17} />
                            Complemento
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={updateItem}
                  disabled={updatingItem}
                  className="inline-flex items-center gap-2 rounded-xl bg-gold-gradient px-5 py-3 font-semibold text-brand-shadow disabled:opacity-60"
                >
                  <Save size={18} />
                  {updatingItem ? "Salvando..." : "Salvar alterações"}
                </button>
                <button
                  type="button"
                  onClick={cancelEditingItem}
                  disabled={updatingItem}
                  className="rounded-xl border border-gold-subtle px-5 py-3 font-semibold text-content-subtitle disabled:opacity-60"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-subtle/30 bg-brand-base/50 p-4"
            >
              <div>
                <p className="font-bold text-content-primary">{item.name}</p>
                <p className="text-sm text-content-subtitle">
                  {formatMoney(Number(item.price || 0))}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => startEditingItem(item)}
                  className="rounded-lg border border-gold-subtle px-3 py-2 text-gold-base"
                  aria-label={`Editar ${item.name}`}
                >
                  <Pencil size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => toggleItemAvailability(item)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                    item.is_available
                      ? "bg-status-open/20 text-status-open"
                      : "bg-brand-shadow text-content-muted"
                  }`}
                >
                  {item.is_available ? "Disponível" : "Oculto"}
                </button>
                <button
                  type="button"
                  onClick={() => setItemToDelete(item)}
                  className="rounded-lg bg-status-closed/20 px-3 py-2 text-status-closed"
                  aria-label={`Remover ${item.name}`}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Input({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-content-muted">
        {label}
      </span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gold-subtle bg-brand-base px-4 py-3 text-content-primary outline-none focus:border-gold-base"
      />
    </label>
  );
}

function DeliveryRangeRow({
  number,
  label,
  limitValue,
  value,
  onLimitChange,
  onChange,
}: {
  number: string;
  label: string;
  limitValue?: string;
  value: string;
  onLimitChange?: (value: string) => void;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2 rounded-xl border border-gold-subtle/30 bg-brand-shadow/40 p-3 sm:grid-cols-[auto_1fr_auto] sm:items-center">
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold-base text-xs font-bold text-brand-shadow">
          {number}
        </span>
        <span className="text-sm font-semibold text-content-primary">
          {label}
        </span>
      </div>

      {onLimitChange ? (
        <div className="flex items-center gap-2">
          <input
            value={limitValue}
            onChange={(event) => onLimitChange(event.target.value)}
            placeholder="Ex.: 8"
            className="h-11 w-28 rounded-xl border border-gold-subtle bg-brand-base px-3 text-content-primary outline-none focus:border-gold-base"
          />
          <span className="text-sm font-semibold text-content-muted">km</span>
        </div>
      ) : (
        <div />
      )}

      <label className="flex items-center gap-2 sm:justify-end">
        <span className="text-sm font-semibold text-content-muted">R$</span>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="0,00"
          className="h-11 w-full rounded-xl border border-gold-subtle bg-brand-base px-3 text-content-primary outline-none focus:border-gold-base sm:w-28"
        />
      </label>
    </div>
  );
}
