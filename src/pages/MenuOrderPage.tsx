import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Search, Share2, ShoppingBag } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { isAberto } from "../lib/horarios";
import {
  formatMoney,
  isOrderIdConflict,
  nextOrderAttempt,
  saveStoredOrderLink,
  type OrderAttempt,
} from "../lib/orderUtils";
import { validateReceiptFile } from "../lib/paymentReceipt";
import {
  buildReorderCart,
  calculateCartItemTotal,
  clearStoredCart,
  loadStoredCart,
  saveStoredCart,
  type CartItem,
  type MenuItemWithOptions,
  type ReorderItem,
} from "../lib/menuCart";
import { getSafePublicImageUrl } from "../lib/publicImages";
import {
  calculateDeliveryFeeForDistance,
  calculateDeliveryFeeResult,
} from "../lib/deliveryFee";
import { checkoutInputSchema, getValidationMessage } from "../lib/validation";
import {
  DeliveryRouteRateLimitError,
  getDeliveryRouteQuote,
} from "../services/deliveryRouteService";
import {
  attachPaymentReceipt,
  getMenuBySlug,
  submitMenuOrder,
} from "../services/clientOrderService";
import { cityConfig } from "../config/city";
import { CartScreen } from "../components/menu-order/CartScreen";
import { CheckoutHeader } from "../components/menu-order/CheckoutHeader";
import { CheckoutScreen } from "../components/menu-order/CheckoutScreen";
import { MenuNotice } from "../components/menu-order/MenuNotice";
import { MenuProductCard } from "../components/menu-order/MenuProductCard";
import { ProductOptionsSheet } from "../components/menu-order/ProductOptionsSheet";
import {
  availablePaymentMethods,
  defaultMenuOrderSettings,
  type CheckoutData,
  type MenuOrderSettings,
} from "../components/menu-order/checkout";
import type {
  Comercio,
  MenuCategory,
} from "../types/database";

type ReorderLocationState = {
  reorder?: {
    orderId: string;
    items: ReorderItem[];
  };
};

function getComercioImage(comercio: Comercio) {
  return (
    getSafePublicImageUrl(comercio.imagem_url, "comercios") ||
    "/logos/og-image.png"
  );
}

function getSubmitOrderErrorMessage(error: unknown) {
  const message =
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
      ? error.message
      : "";

  if (message === "business is not available for orders") {
    return "A loja fechou ou pausou os pedidos antes da confirmação. Seu pedido não foi enviado. Se você já pagou no Pix, guarde o comprovante e fale com o comércio para combinar reembolso ou atendimento manual.";
  }

  if (message === "delivery address is outside delivery area") {
    return "Este endereço está fora da área de entrega deste comércio.";
  }

  if (message === "invalid delivery fee") {
    return "A taxa de entrega não confere com o endereço. Escolha o endereço de novo no mapa e tente outra vez.";
  }

  if (message === "delivery route rate limited") {
    return "Você calculou a entrega muitas vezes seguidas. Espere alguns minutos e tente de novo.";
  }

  if (message === "delivery route could not be calculated") {
    return "Não foi possível calcular a rota de entrega. Confira o endereço e tente novamente.";
  }

  return "Não foi possível enviar o pedido. Tente novamente.";
}

export function MenuOrderPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { usuario, isAuthenticated, loading: authLoading } = useAuth();
  const reorderState = (location.state as ReorderLocationState | null)
    ?.reorder;
  const appliedReorderOrderId = useRef<string | null>(null);
  const cartBusinessIdRef = useRef<string | null>(null);
  const orderAttemptRef = useRef<OrderAttempt | null>(null);

  const [comercio, setComercio] = useState<Comercio | null>(null);
  const [settings, setSettings] =
    useState<MenuOrderSettings>(defaultMenuOrderSettings);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItemWithOptions[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [selectedItem, setSelectedItem] = useState<MenuItemWithOptions | null>(
    null,
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [screen, setScreen] = useState<"menu" | "cart" | "checkout">("menu");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const categoryNavRef = useRef<HTMLDivElement | null>(null);
  const categoryButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const categorySectionRefs = useRef(new Map<string, HTMLElement>());

  const [checkout, setCheckout] = useState<CheckoutData>({
    customerName: "",
    customerPhone: "",
    fulfillmentType: "delivery",
    deliveryAddress: "",
    deliveryNeighborhood: "",
    deliveryReference: "",
    deliveryLatitude: null,
    deliveryLongitude: null,
    paymentMethod: "money",
    paymentReceiptFile: null,
    changeFor: "",
    notes: "",
  });

  const subtotal = useMemo(
    () => cart.reduce((total, item) => total + calculateCartItemTotal(item), 0),
    [cart],
  );

  const deliveryFeeResult =
    checkout.fulfillmentType === "delivery"
      ? routeDistanceKm != null
        ? calculateDeliveryFeeForDistance({
            settings,
            distanceKm: routeDistanceKm,
          })
        : calculateDeliveryFeeResult({
            comercio,
            settings,
            deliveryLatitude: checkout.deliveryLatitude,
            deliveryLongitude: checkout.deliveryLongitude,
          })
      : { fee: 0, isAvailable: true };
  const deliveryFee = deliveryFeeResult.fee;
  const deliveryAddressIsOutsideArea =
    checkout.fulfillmentType === "delivery" && !deliveryFeeResult.isAvailable;
  const total = subtotal + deliveryFee;
  const itemCount = cart.reduce(
    (totalItems, item) => totalItems + item.quantity,
    0,
  );
  const businessIsOpen = useMemo(
    () => (comercio ? isAberto(comercio.horario) : false),
    [comercio],
  );
  const canAcceptOrders = settings.is_open_for_orders && businessIsOpen;
  const orderingUnavailableMessage = !settings.is_open_for_orders
    ? "Este comércio pausou os pedidos pelo cardápio no momento."
    : !businessIsOpen
      ? "Este comércio está fechado no momento."
      : "";

  const loadMenu = useCallback(async () => {
    if (!slug) return;

    try {
      setLoading(true);
      setError(null);

      const menu = await getMenuBySlug(slug);
      if (!menu) {
        setError("Cardápio não encontrado.");
        return;
      }

      const { business, items: menuItems } = menu;
      setComercio(business);
      const storedCart = loadStoredCart(business.id, menuItems);

      setCategories(menu.categories);
      setItems(menuItems);
      setSettings({
        ...defaultMenuOrderSettings,
        ...(menu.settings || {}),
      });
      setCart(storedCart.cartItems);
      cartBusinessIdRef.current = business.id;

      if (storedCart.droppedItemsCount > 0) {
        setNotice("Alguns itens do carrinho não estão mais disponíveis.");
      }
    } catch (loadError) {
      console.error("Erro ao carregar cardápio:", loadError);
      setError("Não foi possível carregar o cardápio.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  useEffect(() => {
    // Until this store's cart is restored, the state is still the previous store's (or empty).
    if (comercio && cartBusinessIdRef.current === comercio.id) {
      saveStoredCart(comercio.id, cart);
    }
  }, [cart, comercio]);

  useEffect(() => {
    setRouteDistanceKm(null);

    if (
      checkout.fulfillmentType !== "delivery" ||
      comercio?.latitude == null ||
      comercio.longitude == null ||
      checkout.deliveryLatitude == null ||
      checkout.deliveryLongitude == null
    ) {
      return;
    }

    let cancelled = false;

    getDeliveryRouteQuote({
      businessId: comercio.id,
      destination: {
        lat: checkout.deliveryLatitude,
        lng: checkout.deliveryLongitude,
      },
    })
      .then((quote) => {
        if (!cancelled) {
          setRouteDistanceKm(quote.distanceKm);
        }
      })
      .catch((routeError) => {
        console.error("Erro ao calcular rota de entrega:", routeError);
      });

    return () => {
      cancelled = true;
    };
  }, [
    checkout.deliveryLatitude,
    checkout.deliveryLongitude,
    checkout.fulfillmentType,
    comercio?.id,
    comercio?.latitude,
    comercio?.longitude,
  ]);

  useEffect(() => {
    if (
      loading ||
      !reorderState ||
      appliedReorderOrderId.current === reorderState.orderId
    ) {
      return;
    }

    appliedReorderOrderId.current = reorderState.orderId;

    const { cartItems, missingOptionsCount, skippedItemsCount } =
      buildReorderCart(reorderState.items, items);

    if (cartItems.length === 0) {
      setNotice("Nenhum item deste pedido está disponível no cardápio atual.");
      return;
    }

    setCart(cartItems);
    setScreen("cart");

    if (skippedItemsCount > 0 || missingOptionsCount > 0) {
      setNotice("Alguns itens ou opções não estão mais disponíveis.");
      return;
    }

    setNotice("Pedido adicionado ao carrinho.");
  }, [items, loading, reorderState]);

  useEffect(() => {
    if (!usuario) return;

    // Only fills what is empty: the customer may order on behalf of someone else.
    setCheckout((current) => ({
      ...current,
      customerName: current.customerName || usuario.nome || "",
      customerPhone: current.customerPhone || usuario.telefone || "",
    }));
  }, [usuario]);

  useEffect(() => {
    if (!settings.accepts_delivery && settings.accepts_pickup) {
      setCheckout((current) => ({ ...current, fulfillmentType: "pickup" }));
    }
  }, [settings.accepts_delivery, settings.accepts_pickup]);

  useEffect(() => {
    const paymentMethods = availablePaymentMethods(settings);
    const firstAvailablePaymentMethod = paymentMethods[0];

    if (
      firstAvailablePaymentMethod &&
      !paymentMethods.includes(checkout.paymentMethod)
    ) {
      setCheckout((current) => ({
        ...current,
        paymentMethod: firstAvailablePaymentMethod,
        changeFor: "",
        paymentReceiptFile:
          firstAvailablePaymentMethod === "pix"
            ? current.paymentReceiptFile
            : null,
      }));
    }
  }, [checkout.paymentMethod, settings]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" || item.category_id === selectedCategory;
      const term = search.trim().toLowerCase();
      const matchesSearch =
        term.length === 0 ||
        item.name.toLowerCase().includes(term) ||
        item.description?.toLowerCase().includes(term);

      return matchesCategory && matchesSearch;
    });
  }, [items, search, selectedCategory]);

  const groupedItems = useMemo(() => {
    return categories
      .map((category) => ({
        category,
        items: filteredItems.filter((item) => item.category_id === category.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, filteredItems]);

  const uncategorizedItems = filteredItems.filter((item) => !item.category_id);

  useEffect(() => {
    if (screen !== "menu" || selectedCategory !== "all") return;

    if (groupedItems.length === 0) {
      setActiveCategory("all");
      return;
    }

    const updateActiveCategory = () => {
      const navBottom =
        categoryNavRef.current?.getBoundingClientRect().bottom ?? 0;
      const activationPoint = navBottom + 8;
      let nextActiveCategory = "all";

      for (const group of groupedItems) {
        const section = categorySectionRefs.current.get(group.category.id);
        const firstItem = section?.querySelector("[data-menu-category-item]");

        if (!firstItem) continue;
        if (firstItem.getBoundingClientRect().top > activationPoint) break;

        nextActiveCategory = group.category.id;
      }

      setActiveCategory((currentCategory) =>
        currentCategory === nextActiveCategory
          ? currentCategory
          : nextActiveCategory,
      );
    };

    updateActiveCategory();
    window.addEventListener("scroll", updateActiveCategory, { passive: true });
    window.addEventListener("resize", updateActiveCategory);

    return () => {
      window.removeEventListener("scroll", updateActiveCategory);
      window.removeEventListener("resize", updateActiveCategory);
    };
  }, [groupedItems, screen, selectedCategory]);

  useEffect(() => {
    categoryButtonRefs.current
      .get(activeCategory)
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [activeCategory]);

  const handleShare = async () => {
    if (!comercio) return;
    const url = window.location.href;

    if (navigator.share) {
      await navigator.share({
        title: `${comercio.nome} - Cardápio ${cityConfig.appName}`,
        text: `Veja o cardápio de ${comercio.nome}`,
        url,
      });
      return;
    }

    await navigator.clipboard.writeText(url);
    setNotice("Link do cardápio copiado.");
  };

  const addToCart = (item: CartItem) => {
    setCart((current) => [...current, item]);
    setSelectedItem(null);
  };

  const updateCartQuantity = (cartItemId: string, quantity: number) => {
    setCart((current) =>
      current
        .map((item) =>
          item.id === cartItemId
            ? { ...item, quantity: Math.max(1, quantity) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const removeCartItem = (cartItemId: string) => {
    setCart((current) => current.filter((item) => item.id !== cartItemId));
  };

  const submitOrder = async () => {
    if (!comercio || cart.length === 0) return;

    if (!canAcceptOrders) {
      setNotice(orderingUnavailableMessage);
      return;
    }

    if (authLoading) {
      setNotice("Aguarde a validação do login.");
      return;
    }

    if (!isAuthenticated) {
      setNotice("Entre na sua conta para enviar o pedido.");
      return;
    }

    const parsedCheckout = checkoutInputSchema.safeParse(checkout);
    if (!parsedCheckout.success) {
      setNotice(getValidationMessage(parsedCheckout.error));
      return;
    }
    const checkoutInput = parsedCheckout.data;

    if (settings.minimum_order > 0 && subtotal < settings.minimum_order) {
      setNotice(`Pedido mínimo: ${formatMoney(settings.minimum_order)}.`);
      return;
    }

    if (
      checkoutInput.fulfillmentType === "delivery" &&
      !deliveryFeeResult.isAvailable
    ) {
      setNotice("Este endereço está fora da área de entrega deste comércio.");
      return;
    }

    if (checkoutInput.paymentMethod === "pix" && checkout.paymentReceiptFile) {
      if (!usuario?.id) {
        setNotice("Entre na sua conta para enviar o comprovante.");
        return;
      }

      const receiptValidation = validateReceiptFile(checkout.paymentReceiptFile);
      if (receiptValidation) {
        setNotice(receiptValidation);
        return;
      }
    }

    try {
      setSubmitting(true);

      let finalDeliveryFee = 0;

      if (checkoutInput.fulfillmentType === "delivery") {
        if (
          comercio.latitude == null ||
          comercio.longitude == null ||
          checkoutInput.deliveryLatitude == null ||
          checkoutInput.deliveryLongitude == null
        ) {
          setNotice("Selecione um endereço válido no mapa para calcular a entrega.");
          return;
        }

        const routeQuote = await getDeliveryRouteQuote({
          businessId: comercio.id,
          destination: {
            lat: checkoutInput.deliveryLatitude,
            lng: checkoutInput.deliveryLongitude,
          },
        }).catch((routeError) => {
          throw new Error(
            routeError instanceof DeliveryRouteRateLimitError
              ? "delivery route rate limited"
              : "delivery route could not be calculated",
          );
        });

        const finalDeliveryFeeResult = calculateDeliveryFeeForDistance({
          settings,
          distanceKm: routeQuote.distanceKm,
        });

        if (!finalDeliveryFeeResult.isAvailable) {
          setNotice("Este endereço está fora da área de entrega deste comércio.");
          return;
        }

        setRouteDistanceKm(routeQuote.distanceKm);
        finalDeliveryFee = finalDeliveryFeeResult.fee;
      }

      const finalTotal = subtotal + finalDeliveryFee;

      const orderContent = {
        business_id: comercio.id,
        customer_name: checkoutInput.customerName,
        customer_phone: checkoutInput.customerPhone,
        fulfillment_type: checkoutInput.fulfillmentType,
        delivery_address:
          checkoutInput.fulfillmentType === "delivery"
            ? checkoutInput.deliveryAddress
            : null,
        delivery_neighborhood:
          checkoutInput.fulfillmentType === "delivery"
            ? checkoutInput.deliveryNeighborhood || null
            : null,
        delivery_reference:
          checkoutInput.fulfillmentType === "delivery"
            ? checkoutInput.deliveryReference || null
            : null,
        delivery_latitude:
          checkoutInput.fulfillmentType === "delivery"
            ? checkoutInput.deliveryLatitude
            : null,
        delivery_longitude:
          checkoutInput.fulfillmentType === "delivery"
            ? checkoutInput.deliveryLongitude
            : null,
        payment_method: checkoutInput.paymentMethod,
        change_for:
          checkoutInput.paymentMethod === "money" && checkoutInput.changeFor
            ? Number(checkoutInput.changeFor.replace(",", "."))
            : null,
        delivery_fee: finalDeliveryFee,
        payment_receipt_url: null,
        notes: checkoutInput.notes || null,
      };

      const orderItems = cart.map((cartItem) => ({
        menu_item_id: cartItem.menuItemId,
        quantity: cartItem.quantity,
        notes: cartItem.notes || null,
        options: cartItem.options.map((option) => ({
          option_id: option.optionId,
        })),
      }));

      // Clicking again on the same order resends the same id (nextOrderAttempt)
      orderAttemptRef.current = nextOrderAttempt(
        orderAttemptRef.current,
        JSON.stringify([orderContent, orderItems]),
      );
      const orderId = orderAttemptRef.current.id;
      const orderPayload = { id: orderId, ...orderContent };

      const submitResult = await submitMenuOrder(orderPayload, orderItems);
      const persistedOrderId = submitResult.order_id || orderId;
      const persistedAccessToken = submitResult.access_token;
      const persistedOrderCode =
        submitResult.order_code ??
        (() => {
          console.warn("order_code not returned by RPC, using local fallback");
          return orderId.slice(0, 8).toUpperCase();
        })();
      const persistedTotal =
        submitResult.total != null ? Number(submitResult.total) : finalTotal;

      if (!persistedAccessToken) {
        throw new Error("submit_menu_order did not return an access_token");
      }

      saveStoredOrderLink({
        orderId: persistedOrderId,
        accessToken: persistedAccessToken,
        orderCode: persistedOrderCode,
        businessName: comercio.nome,
        total: Number.isFinite(persistedTotal) ? persistedTotal : finalTotal,
        status: "created",
        createdAt: new Date().toISOString(),
      });

      clearStoredCart(comercio.id);
      orderAttemptRef.current = null;

      let receiptAttachFailed = false;
      if (
        checkoutInput.paymentMethod === "pix" &&
        checkout.paymentReceiptFile &&
        usuario?.id
      ) {
        try {
          await attachPaymentReceipt({
            file: checkout.paymentReceiptFile,
            userId: usuario.id,
            orderId: persistedOrderId,
            accessToken: persistedAccessToken,
          });
        } catch (receiptError) {
          console.error("Erro ao anexar comprovante no checkout:", receiptError);
          receiptAttachFailed = true;
        }
      }

      navigate(`/pedido/${persistedOrderId}?token=${persistedAccessToken}`, {
        replace: true,
        state: { receiptAttachFailed },
      });
    } catch (submitError) {
      console.error("Erro ao enviar pedido:", submitError);
      if (isOrderIdConflict(submitError)) orderAttemptRef.current = null;
      setNotice(getSubmitOrderErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="menu-flow min-h-screen bg-brand-gradient flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  if (error || !comercio) {
    return (
      <div className="menu-flow min-h-screen bg-brand-gradient px-5 py-10 text-center">
        <p className="font-semibold text-gray-900">{error}</p>
        <button
          onClick={() => navigate("/")}
          className="mt-5 rounded-full bg-orange-500 px-5 py-3 font-semibold text-white"
        >
          Voltar
        </button>
      </div>
    );
  }

  if (screen === "cart" || screen === "checkout") {
    return (
      <div className="menu-flow min-h-screen bg-brand-gradient pb-28">
        <CheckoutHeader
          title={screen === "cart" ? "Meu pedido" : "Finalizar pedido"}
          onBack={() => setScreen(screen === "cart" ? "menu" : "cart")}
        />

        {screen === "cart" ? (
          <CartScreen
            cart={cart}
            settings={settings}
            checkout={checkout}
            subtotal={subtotal}
            deliveryFee={deliveryFee}
            total={total}
            onCheckoutChange={setCheckout}
            onQuantityChange={updateCartQuantity}
            onRemove={removeCartItem}
          />
        ) : (
          <CheckoutScreen
            comercio={comercio}
            settings={settings}
            checkout={checkout}
            subtotal={subtotal}
            deliveryFee={deliveryFee}
            total={total}
            onCheckoutChange={setCheckout}
            onNotice={setNotice}
          />
        )}

        <div className="fixed inset-x-0 bottom-0 border-t border-gray-100 bg-white/95 p-3 backdrop-blur">
          <button
            type="button"
            onClick={() => {
              if (deliveryAddressIsOutsideArea) {
                setNotice("Este endereço está fora da área de entrega deste comércio.");
                return;
              }

              if (screen === "cart") {
                if (!authLoading && !isAuthenticated) {
                  navigate(
                    `/login?redirect=${encodeURIComponent(`/cardapio/${slug}`)}`,
                  );
                  return;
                }

                setScreen("checkout");
                return;
              }

              submitOrder();
            }}
            disabled={
              cart.length === 0 || submitting || !canAcceptOrders
            }
            className={`h-14 w-full rounded-2xl font-bold text-white shadow-lg ${
              screen === "cart" ? "bg-orange-500" : "bg-green-500"
            } disabled:bg-gray-300`}
          >
            {submitting
              ? "Enviando..."
              : !canAcceptOrders
                ? "Pedidos indisponíveis"
                : screen === "cart"
                  ? "Continuar"
                  : "Enviar pedido"}
          </button>
        </div>
        <MenuNotice message={notice} onClose={() => setNotice(null)} />
      </div>
    );
  }

  return (
    <div className="menu-flow min-h-screen bg-brand-gradient pb-28 text-content-primary">
      <div className="relative h-44 overflow-hidden bg-gray-900">
        <img
          src={getComercioImage(comercio)}
          alt={comercio.nome}
          className="h-full w-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 to-black/70" />
        <div className="absolute left-3 right-3 top-3 flex justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-900"
          >
            <ArrowLeft size={20} />
          </button>
          <button
            onClick={handleShare}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-900"
          >
            <Share2 size={19} />
          </button>
        </div>
      </div>

      <section className="-mt-8 mx-3 rounded-3xl bg-white p-4 shadow-lg relative">
        <div className="flex gap-3">
          <img
            src={getComercioImage(comercio)}
            alt={comercio.nome}
            className="h-16 w-16 rounded-2xl object-cover"
          />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-extrabold">{comercio.nome}</h1>
            <p className="line-clamp-1 text-sm text-gray-600">
              {comercio.descricao || comercio.categoria}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-600">
              {!canAcceptOrders && (
                <span className="font-bold text-orange-600">
                  {orderingUnavailableMessage}
                </span>
              )}
              {settings.average_delivery_minutes && (
                <span>{settings.average_delivery_minutes} min</span>
              )}
              {settings.accepts_delivery && (
                <span>Entrega a partir de {formatMoney(settings.delivery_fee)}</span>
              )}
              {settings.minimum_order > 0 && (
                <span>Min. {formatMoney(settings.minimum_order)}</span>
              )}
            </div>
          </div>
        </div>
      </section>

      <div
        ref={categoryNavRef}
        className="sticky top-0 z-20 mt-4 border-b border-gray-100 bg-white"
      >
        <div className="flex gap-2 overflow-x-auto px-3 py-3 scrollbar-hide">
          <button
            ref={(element) => {
              if (element) {
                categoryButtonRefs.current.set("all", element);
              } else {
                categoryButtonRefs.current.delete("all");
              }
            }}
            onClick={() => {
              setSelectedCategory("all");
              setActiveCategory("all");
            }}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-bold ${
              activeCategory === "all"
                ? "bg-orange-500 text-white"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            Todos
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              ref={(element) => {
                if (element) {
                  categoryButtonRefs.current.set(category.id, element);
                } else {
                  categoryButtonRefs.current.delete(category.id);
                }
              }}
              onClick={() => {
                setSelectedCategory(category.id);
                setActiveCategory(category.id);
              }}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-bold ${
                activeCategory === category.id
                  ? "bg-orange-500 text-white"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>
        <div className="px-3 pb-3">
          <label className="menu-search-field flex h-12 w-full items-center rounded-2xl border border-gold-subtle/40 bg-brand-shadow/70 px-4 text-content-muted">
            <Search size={18} className="shrink-0" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar no cardápio..."
              className="menu-search-input ml-3 min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
            />
          </label>
        </div>
      </div>

      <main className="space-y-7 px-3 py-5">
        {groupedItems.map((group) => (
          <section
            key={group.category.id}
            ref={(element) => {
              if (element) {
                categorySectionRefs.current.set(group.category.id, element);
              } else {
                categorySectionRefs.current.delete(group.category.id);
              }
            }}
          >
            <h2 className="mb-3 text-lg font-extrabold">
              {group.category.name}
            </h2>
            <div className="space-y-3">
              {group.items.map((item) => (
                <MenuProductCard
                  key={item.id}
                  item={item}
                  disabled={!canAcceptOrders}
                  onAdd={() =>
                    item.optionGroups.length > 0
                      ? setSelectedItem(item)
                      : addToCart({
                          id: crypto.randomUUID(),
                          menuItemId: item.id,
                          name: item.name,
                          description: item.description,
                          quantity: 1,
                          unitPrice: Number(item.price || 0),
                          options: [],
                          notes: "",
                        })
                  }
                />
              ))}
            </div>
          </section>
        ))}

        {uncategorizedItems.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-extrabold">Cardápio</h2>
            <div className="space-y-3">
              {uncategorizedItems.map((item) => (
                <MenuProductCard
                  key={item.id}
                  item={item}
                  disabled={!canAcceptOrders}
                  onAdd={() => setSelectedItem(item)}
                />
              ))}
            </div>
          </section>
        )}

        {filteredItems.length === 0 && (
          <div className="py-16 text-center text-gray-500">
            Nenhum item encontrado.
          </div>
        )}
      </main>

      {cart.length > 0 && (
        <button
          onClick={() => setScreen("cart")}
          className="fixed bottom-4 left-3 right-3 z-30 flex h-14 items-center justify-between rounded-2xl bg-orange-500 px-5 font-bold text-white shadow-xl"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag size={19} />
            {itemCount} {itemCount === 1 ? "item" : "itens"}
          </span>
          <span>{formatMoney(subtotal)}</span>
        </button>
      )}

      {selectedItem && (
        <ProductOptionsSheet
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onAdd={addToCart}
        />
      )}
      <MenuNotice message={notice} onClose={() => setNotice(null)} />
    </div>
  );
}
