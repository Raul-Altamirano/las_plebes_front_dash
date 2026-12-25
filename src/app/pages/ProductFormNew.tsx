import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  Save,
  Loader2,
  AlertCircle,
  ShieldAlert,
  DollarSign,
  TrendingUp,
  Info,
} from "lucide-react";
import { useProductsStore } from "../store/ProductsContext";
import { useCategories } from "../store/CategoryContext";
import { useColors } from "../store/ColorsContext";
import { useToast } from "../store/ToastContext";
import { useAuth } from "../store/AuthContext";
import { useAudit } from "../store/AuditContext";
import { ImagePickerV2 } from "../components/ImagePickerV2";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { RequirePermission } from "../components/RequirePermission";
import {
  buildSkuPlaceholder,
} from "../config/skuConfig";
import { getSkuPrefix } from "../../api/store";
import { VariantEditor } from "../components/VariantEditor";
import { ProductCatalogFields } from "../components/ProductCatalogFields";
import { useCatalogs } from "../store/CatalogsContext";
import {
  validateProductDraft,
  validateProductActive,
} from "../utils/validation";
import {
  getEffectiveCost,
  calculateUnitProfit,
  calculateMarginPercent,
  formatCurrency,
  formatPercent,
} from "../utils/costHelpers";
import type {
  Product,
  ProductStatus,
  ProductImage,
  ProductVariant,
  ColorGroup,
} from "../types/product";
import { Switch } from "../components/ui/switch";
import { Label } from "../components/ui/label";
import { useEnsureLoaded } from '../hooks/useEnsureLoaded';
import { getNextSku, getProduct } from "../../api/products";
import { getTotalStock } from "../utils/stockHelpers";

const haveVariantsChanged = (
  original: ProductVariant[] | undefined,
  current: ProductVariant[] | undefined,
): boolean => {
  const a = original ?? [];
  const b = current ?? [];

  if (a.length !== b.length) return true;

  return b.some((variant, i) => {
    const orig = a[i];
    if (!orig) return true;
    return (
      variant.id !== orig.id ||
      variant.sku !== orig.sku ||
      variant.size !== orig.size ||
      variant.color !== orig.color ||
      variant.price !== orig.price ||
      variant.stock !== orig.stock ||
      (variant.readyStock ?? 0) !== (orig.readyStock ?? 0) ||
      variant.cost !== orig.cost ||
      variant.colorHex !== orig.colorHex ||
      JSON.stringify((variant.images ?? []).map((i) => i.id).sort()) !==
        JSON.stringify((orig.images ?? []).map((i) => i.id).sort())
    );
  });
};

export function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, createProduct, updateProduct, getById, ensureLoaded: ensureProducts } =
    useProductsStore();
  const { categories, getById: getCategoryById } = useCategories();

  // ─── Colores del catálogo ──────────────────────────────────────────────────
  const { colors } = useColors();
  const { ensureLoaded: ensureCategories, status: categoriesStatus, refresh: refreshCategories } = useCategories();
  const { ensureLoaded: ensureColors } = useColors();
  const { ensureLoaded: ensureCatalogs } = useCatalogs();
  useEnsureLoaded(ensureCategories, ensureColors, ensureCatalogs);

  const { showToast } = useToast();
  const { currentUser, hasPermission } = useAuth();
  const { auditLog } = useAudit();

  const isEdit = Boolean(id);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string>("");

  const [showDiscardDialog, setShowDiscardDialog] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Verificar permisos
  const canUpdateProduct = hasPermission("product:update");
  const canUpdateInventory = hasPermission("inventory:update");
  const canPublish = hasPermission("product:publish");
  const canUploadMedia = hasPermission("media:upload");
  const uploadRef = useRef<(() => Promise<ProductImage[] | null>) | null>(null);
  const variantUploadRefs = useRef<
    Map<string, () => Promise<ProductImage[] | null>>
  >(new Map());

  // Modo "stock-only" para rol OPS
  const isStockOnlyMode = !canUpdateProduct && canUpdateInventory;

  // Get active categories
  const handleVariantUploadRef = (
    variantId: string,
    ref: () => Promise<ProductImage[] | null>,
  ) => {
    variantUploadRefs.current.set(variantId, ref);
  };
  const activeCategories = categories.filter((c) => c.status === "ACTIVE");
  const subcategories = activeCategories.filter((c) => (c.level ?? 0) === 2);

  // ── SKU sugerido ──────────────────────────────────────────────────────────
  // Lo calcula el backend (GET /products/next-sku) con el número más alto real,
  // incluidos productos borrados. Si el servicio falla, se usa la lista cargada.
  const localNextSku = () => {
    const max = products
      .map((p) => parseInt(p.sku?.split("-")[1] || "0"))
      .filter((n) => !isNaN(n))
      .reduce((a, n) => Math.max(a, n), 0);
    return `${getSkuPrefix()}-${String(max + 1).padStart(5, "0")}-01-01`;
  };
  const nextSku = "";
  const skuTouched = useRef(false); // si la persona escribe su propio SKU, no se le cambia
  const [skuLoading, setSkuLoading] = useState(!isEdit);
  const fetchNextSku = async (): Promise<string | null> => {
    try {
      const { sku } = await getNextSku();
      return sku || null;
    } catch (err) {
      console.warn("[nextSku] no se pudo pedir al backend, uso la lista local", err);
      setSkuFallback(true);
      ensureProducts(); // carga la lista (solo si no estaba) para calcular con ella
      return products.length > 0 ? localNextSku() : null;
    }
  };
  // Respaldo: si el servicio falló y la lista llega después, calcular con ella
  const [skuFallback, setSkuFallback] = useState(false);
  useEffect(() => {
    if (isEdit || !skuFallback || skuTouched.current || products.length === 0) return;
    setFormData((prev) => (prev.sku ? prev : { ...prev, sku: localNextSku() }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skuFallback, products, isEdit]);

  // Form state
  const [formData, setFormData] = useState<Partial<Product>>({
    name: "",
    sku: nextSku,
    price: 0,
    stock: 0,
    status: "DRAFT",
    colorHex: "#000000",
    categoryId: null,
    description: "",
    images: [],
    hasVariants: false,
    variants: [],
    cost: 0,
    colorGroups: [],
    trackCost: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Al abrir "Nuevo producto", pedir el siguiente SKU libre
  useEffect(() => {
    if (isEdit) return;
    let cancelled = false;
    fetchNextSku().then((sku) => {
      if (cancelled) return;
      if (sku && !skuTouched.current) {
        setFormData((prev) => ({ ...prev, sku }));
      }
      setSkuLoading(false);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit]);
  // Fotos elegidas por color, incluidas las que todavía no se suben a R2
  const [selectedImageCounts, setSelectedImageCounts] = useState<Record<string, number>>({});
  const handleImageCountChange = (cardId: string, count: number) => {
    setSelectedImageCounts((prev) =>
      (prev[cardId] ?? 0) === count ? prev : { ...prev, [cardId]: count },
    );
  };
  const selectedImagesTotal = Object.values(selectedImageCounts).reduce((a, n) => a + n, 0);
  const [warnings, setWarnings] = useState<Record<string, string>>({});

  // Producto original (para detectar cambios y audit)
  const [originalProduct, setOriginalProduct] = useState<Product | null>(null);
  const [initialized, setInitialized] = useState(false);

  // Load product data in edit mode.
  // Si la lista no está cargada (entraste directo o recargaste la página), se pide al backend.
  useEffect(() => {
    if (!isEdit || !id || initialized) return;
    const apply = (product: Product) => {
      setFormData(product);
      setOriginalProduct(product);
      setInitialized(true);
    };
    const fromList = getById(id);
    if (fromList) { apply(fromList); return; }
    let cancelled = false;
    getProduct(id)
      .then((res) => {
        if (cancelled) return;
        const product = ((res as any)?.data ?? res) as Product;
        if (product?.id) apply(product);
        else throw new Error("vacío");
      })
      .catch(() => {
        if (cancelled) return;
        showToast("error", "Producto no encontrado");
        navigate("/products");
      });
    return () => { cancelled = true; };
  }, [id, isEdit, initialized, getById, navigate, showToast]);

  // Track form changes
  useEffect(() => {
    if (isEdit) {
      const original = originalProduct;
      if (original) {
        console.log("[useEffect] original.hasVariants:", original.hasVariants); // ← agrega
        console.log("[useEffect] formData.hasVariants:", formData.hasVariants); // ← agrega

        const hasChanges =
          JSON.stringify(formData) !== JSON.stringify(original);
        setIsDirty(hasChanges);
      }
    } else {
      const hasData =
        formData.name ||
        formData.sku ||
        (formData.images && formData.images.length > 0);
      setIsDirty(Boolean(hasData));
    }
  }, [formData, isEdit, originalProduct]);

  const handleChange = (field: keyof Product, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Al cambiar variantes, quitar sus errores viejos (se vuelven a revisar al guardar)
    if (field === "variants" && Object.keys(errors).some((k) => k.startsWith("variant-"))) {
      setErrors((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith("variant-"))),
      );
    }
    // Clear error for this field
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleVariantImagesChange = (
    variantId: string,
    images: ProductImage[],
  ) => {
    const updatedVariants = (formData.variants || []).map((variant) =>
      variant.id === variantId ? { ...variant, images } : variant,
    );
    setFormData((prev) => ({ ...prev, variants: updatedVariants }));
    setIsDirty(true);
  };

  // Revisa el producto para un estado. Las fotos elegidas del equipo cuentan
  // aunque todavía no estén subidas: se suben justo después de validar.
  const checkProduct = (targetStatus: ProductStatus) => {
    const productToValidate = { ...formData, status: targetStatus };
    const validation =
      targetStatus === "DRAFT"
        ? validateProductDraft(productToValidate, products, id)
        : validateProductActive(productToValidate, products, id);
    return {
      errors: validation.errors.filter(
        (err) => !(err.field === "images" && selectedImagesTotal > 0),
      ),
      warnings: validation.warnings,
    };
  };

  // ── Recuadro "Falta para guardar" ──────────────────────────────────────────
  // Aparece después del primer intento fallido y se actualiza mientras llenas.
  const [attemptedStatus, setAttemptedStatus] = useState<ProductStatus | null>(null);
  const missing = useMemo(() => {
    if (!attemptedStatus) return null;
    const forDraft = checkProduct("DRAFT").errors;
    if (attemptedStatus === "DRAFT") return { target: attemptedStatus, forDraft, forActiveOnly: [] as typeof forDraft };
    const draftKeys = new Set(forDraft.map((e) => `${e.field}|${e.message}`));
    const forActiveOnly = checkProduct(attemptedStatus).errors.filter(
      (e) => !draftKeys.has(`${e.field}|${e.message}`),
    );
    return { target: attemptedStatus, forDraft, forActiveOnly };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptedStatus, formData, products, id, selectedImagesTotal]);

  // Lleva la pantalla al campo del error (fotos y variantes → sección Variantes)
  const scrollToField = (field: string) => {
    const target =
      field === "images" || field === "variants" || field.startsWith("variant-")
        ? "field-variants"
        : `field-${field}`;
    const el = Array.from(document.querySelectorAll<HTMLElement>(`[id="${target}"]`)).find(
      (e) => e.offsetParent !== null,
    );
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      el.focus({ preventScroll: true });
    }
  };

  const validateForm = (targetStatus: ProductStatus): { field: string; message: string }[] => {
    const validation = checkProduct(targetStatus);
    const validationErrors = validation.errors;

    // Convert validation errors to record
    const errorRecord: Record<string, string> = {};
    validationErrors.forEach((err) => {
      errorRecord[err.field] = err.message;
    });

    const warningRecord: Record<string, string> = {};
    validation.warnings.forEach((warn) => {
      warningRecord[warn.field] = warn.message;
    });

    setErrors(errorRecord);
    setWarnings(warningRecord);

    console.log("[validateForm] formData.hasVariants:", formData.hasVariants); // ← agrega
    console.log("[validateForm] errors:", errorRecord); // ← agrega

    return validationErrors;
  };

  const handleSubmit = async (saveAsDraft: boolean = false) => {
    const targetStatus = saveAsDraft ? "DRAFT" : formData.status || "ACTIVE";

    if (
      targetStatus === "ACTIVE" &&
      !canPublish &&
      originalProduct?.status !== "ACTIVE"
    ) {
      showToast("error", "No tienes permiso para publicar productos");
      return;
    }

    const validationErrors = validateForm(targetStatus);
    if (validationErrors.length > 0) {
      // Mostrar el motivo real, la lista completa junto a los botones y llevar al primer campo
      setAttemptedStatus(targetStatus);
      showToast(
        "error",
        validationErrors.length === 1
          ? validationErrors[0].message
          : `${validationErrors[0].message} (y ${validationErrors.length - 1} más: revisa la lista junto a los botones)`,
      );
      setTimeout(() => scrollToField(validationErrors[0].field), 50);
      return;
    }

    setIsLoading(true);
    setLoadingMessage("Preparando imágenes...");

    // ─── Candado: detectar cambios ────────────────────────────────────────────
    let uploadedImages: Awaited<
      ReturnType<
        typeof uploadRef.current extends null
          ? never
          : NonNullable<typeof uploadRef.current>
      >
    > | null = null;
    const updatedVariants = [...(formData.variants || [])];

    try {
      uploadedImages = uploadRef.current ? await uploadRef.current() : null;

      for (let i = 0; i < updatedVariants.length; i++) {
        const variant = updatedVariants[i];
        const variantUpload = variantUploadRefs.current.get(variant.id);
        if (variantUpload) {
          const variantImages = await variantUpload();
          console.log("[variantImages] resultado:", variant.sku, variantImages);
          if (variantImages !== null) {
            updatedVariants[i] = { ...variant, images: variantImages };
          }
        }
      }
    } catch (uploadError) {
      console.error("[handleSubmit] Error en uploads:", uploadError);
      showToast("error", "Error al subir las imágenes. Intenta de nuevo.");
      setIsLoading(false);
      setLoadingMessage("");
      return;
    }

    const hasImageChanges = uploadedImages !== null;

    setLoadingMessage(
      isEdit ? "Actualizando producto..." : "Creando producto...",
    );

    console.log(
      "[variantImages] updatedVariants FINAL:", // ← mueve aquí
      updatedVariants.map((v) => ({
        id: v.id,
        sku: v.sku,
        images: (v.images || []).map((i) => ({ id: i.id, key: i.key })),
      })),
    );

    const hasFieldChanges =
      isEdit && originalProduct
        ? formData.name !== originalProduct.name ||
          formData.sku !== originalProduct.sku ||
          formData.price !== originalProduct.price ||
          formData.stock !== originalProduct.stock ||
          (formData.readyStock ?? 0) !== (originalProduct.readyStock ?? 0) ||
          formData.categoryId !== originalProduct.categoryId ||
          formData.description !== originalProduct.description ||
          formData.cost !== originalProduct.cost ||
          formData.status !== originalProduct.status ||
          formData.trackCost !== originalProduct.trackCost ||
          formData.hasVariants !== originalProduct.hasVariants ||
          formData.colorHex !== originalProduct.colorHex
        : true; // Si es creación, siempre hay "cambios"
    console.log("[handleSubmit] isEdit:", isEdit);
    console.log("[handleSubmit] hasImageChanges:", hasImageChanges);
    console.log("[handleSubmit] uploadedImages:", uploadedImages);
    console.log("[handleSubmit] hasFieldChanges:", hasFieldChanges);
    console.log("[handleSubmit] formData:", formData);
    console.log("[handleSubmit] originalProduct:", originalProduct);
    console.log("[handleSubmit] diff:", {
      name: formData.name !== originalProduct?.name,
      sku: formData.sku !== originalProduct?.sku,
      price: formData.price !== originalProduct?.price,
      stock: formData.stock !== originalProduct?.stock,
      categoryId: formData.categoryId !== originalProduct?.categoryId,
      description: formData.description !== originalProduct?.description,
      cost: formData.cost !== originalProduct?.cost,
      status: formData.status !== originalProduct?.status,
      trackCost: formData.trackCost !== originalProduct?.trackCost,
      hasVariants: formData.hasVariants !== originalProduct?.hasVariants,
    });
    const hasVariantChanges = haveVariantsChanged(
      originalProduct?.variants,
      formData.variants,
    );

    const hasVariantImageChanges = updatedVariants.some((v, i) => {
      const orig = originalProduct?.variants?.[i];
      return (
        JSON.stringify(v.images ?? []) !== JSON.stringify(orig?.images ?? [])
      );
    });

    if (
      isEdit &&
      !hasFieldChanges &&
      !hasImageChanges &&
      !hasVariantChanges &&
      !hasVariantImageChanges
    ) {
      showToast("info", "No hay cambios que guardar");
      setIsLoading(false);
      return;
    }

    try {
      // ─── parentImages, enrichedColorGroups y enrichedVariants ────────────────
      const parentImages = uploadedImages ?? formData.images ?? [];

      // ─── enrichedColorGroups: asignar imágenes subidas por variante al colorGroup ─
      const enrichedColorGroups: ColorGroup[] = (
        formData.colorGroups || []
      ).map((g) => {
        const variantDeEsteColor = updatedVariants.find(
          (v) => v.colorId === g.colorId && (v.images ?? []).length > 0,
        );

        if (variantDeEsteColor) {
          return { ...g, images: variantDeEsteColor.images! };
        }

        if ((g.images?.length ?? 0) > 0) {
          return g;
        }

        if (
          (formData.colorGroups || []).length === 1 &&
          parentImages.length > 0
        ) {
          return { ...g, images: [...parentImages] };
        }

        return g;
      });
      // Precio/costo por talla: si la talla tenía el mismo precio que el producto (lo heredaba),
      // sigue al precio nuevo. Solo se respeta el que se puso distinto a propósito.
      const oldBasePrice = isEdit ? originalProduct?.price : undefined;
      const oldBaseCost = isEdit ? originalProduct?.cost : undefined;
      const hasOwn = (val: number | null | undefined, oldBase: number | null | undefined) =>
        val !== undefined && val !== null && val > 0 && !(oldBase !== undefined && oldBase !== null && val === oldBase);

      const enrichedVariants = updatedVariants.map((v) => {
        const inheritedPrice = hasOwn(v.price, oldBasePrice) ? v.price! : formData.price || 0;

        const inheritedCost = formData.trackCost
          ? hasOwn(v.cost, oldBaseCost) ? v.cost! : formData.cost || 0
          : 0;

        return {
          ...v,
          price: inheritedPrice,
          cost: inheritedCost,
          stock: v.stock ?? 0, // una talla en 0 se queda en 0: no hereda el stock general
          images: v.images ?? [],
        };
      });
      // Al backend solo va lo que guarda de cada variante. Las fotos viven en colorGroups;
      // mandarlas repetidas en cada talla hacía que una bota de 70 variantes pasara de 100 KB.
      const variantsPayload = enrichedVariants.map((v) => ({
        id: v.id, sku: v.sku, size: v.size, color: v.color, colorId: v.colorId,
        price: v.price, cost: v.cost, stock: v.stock, readyStock: v.readyStock ?? 0,
      }));
      console.log(
        "[handleSubmit] basePayload preview — colorGroups:",
        enrichedColorGroups,
      );

      const basePayload = {
        name: formData.name!,
        sku: formData.sku!,
        price: formData.price || 0,
        stock: formData.stock || 0,
        readyStock: Math.min(formData.readyStock || 0, formData.stock || 0),
        status: targetStatus,
        categoryId: formData.categoryId!,
        description: formData.description,
        // Con variantes las fotos viven en colorGroups. Sin variantes van aquí: mandar [] las borraba de R2.
        images: formData.hasVariants ? [] : parentImages,
        colorGroups: enrichedColorGroups, // ← nuevo
        updatedAt: new Date().toISOString(),
        isArchived: originalProduct?.isArchived || false,
        hasVariants: formData.hasVariants || false,
        variants: variantsPayload,
        cost: formData.cost,
        colorHex: formData.colorHex || undefined,
        trackCost: formData.trackCost !== undefined ? formData.trackCost : true,
        supplierId: formData.supplierId ?? null,
        // Solo filas con valor elegido
        attributes: (formData.attributes ?? [])
          .filter((a) => a.catalogId && a.itemId)
          .map(({ catalogId, itemId }) => ({ catalogId, itemId })),
      };

      if (isEdit) {
        await updateProduct(id!, basePayload);
        showToast("success", "Producto actualizado correctamente");
      } else {
        await createProduct(basePayload);
        showToast("success", "Producto creado correctamente");
      }

      setIsDirty(false);
      navigate("/products");
    } catch (error) {
      console.error("[handleSubmit] Error:", error);
      const apiErr = error as { status?: number; message?: string };
      // Otro producto se quedó con este SKU mientras llenabas: proponer el siguiente
      if (!isEdit && apiErr?.status === 409 && /sku/i.test(apiErr.message ?? "") && !/repetid/i.test(apiErr.message ?? "")) {
        const taken = formData.sku;
        const next = await fetchNextSku();
        if (next && next !== taken) {
          skuTouched.current = false;
          setFormData((prev) => ({ ...prev, sku: next }));
          showToast("error", `El SKU ${taken} ya lo tiene otro producto. Te puse ${next}; dale Crear otra vez.`);
        } else {
          showToast("error", `El SKU ${taken} ya lo tiene otro producto. Escribe otro.`);
        }
      } else {
        showToast("error", `Error al guardar el producto${apiErr?.message ? `: ${apiErr.message}` : ""}`);
      }
    } finally {
      setIsLoading(false);
      setLoadingMessage("");
    }
  };

  // Submit para modo stock-only
  const handleStockOnlySubmit = async () => {
    if (!originalProduct) return;

    // Validar que el stock sea válido
    if (formData.stock === undefined || formData.stock < 0) {
      setErrors({ stock: "El stock debe ser mayor o igual a 0" });
      showToast("error", "Por favor ingresa un stock válido");
      return;
    }

    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 500));

    try {
      const productData: Product = {
        ...originalProduct,
        stock: formData.stock,
        updatedAt: new Date().toISOString(),
      };

      updateProduct(productData);

      // Registrar audit log específico de ajuste de stock
      auditLog({
        action: "STOCK_ADJUSTED",
        entity: {
          type: "product",
          id: productData.id,
          label: productData.name,
        },
        changes: [
          {
            field: "stock",
            oldValue: originalProduct.stock.toString(),
            newValue: formData.stock.toString(),
          },
        ],
      });

      showToast("success", "Stock actualizado correctamente");
      setIsDirty(false);
      navigate("/products");
    } catch (error) {
      showToast("error", "Error al actualizar el stock");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (isDirty) {
      setShowDiscardDialog(true);
    } else {
      navigate("/products");
    }
  };

  const handleConfirmDiscard = () => {
    setShowDiscardDialog(false);
    setIsDirty(false);
    navigate("/products");
  };

  const firstColorGroupWithImages =
    (formData.colorGroups ?? []).find(
      (group) => (group.images?.length ?? 0) > 0,
    ) ?? null;

  const hasColorGroupImages = (formData.colorGroups ?? []).some(
    (group) => (group.images?.length ?? 0) > 0,
  );

  const hasLegacyImages =
    (formData.images ?? []).length > 0 ||
    (formData.variants ?? []).some((v) => (v.images?.length ?? 0) > 0);

  const hasAnyImages = hasColorGroupImages || hasLegacyImages;
  const skuLocked = isEdit && hasAnyImages;

  const displayImages =
    (formData.images?.length ?? 0) > 0
      ? (formData.images ?? [])
      : (firstColorGroupWithImages?.images ?? []);

  // MODO STOCK-ONLY (para usuarios OPS)
  if (isStockOnlyMode && isEdit && originalProduct) {
    return (
      <div className="space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Link to="/products" className="hover:text-gray-900">
            Productos
          </Link>
          <span>/</span>
          <span className="text-gray-900">Ajustar stock</span>
        </div>

        {/* Header */}
        <div className="flex items-center gap-4">
          <button
            onClick={handleCancel}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              Ajustar Stock
            </h1>
            <p className="text-sm text-gray-600 mt-1">{formData.name}</p>
          </div>
        </div>

        {/* Info notice */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-800">
            <p className="font-medium">Modo limitado de edición</p>
            <p className="mt-1">
              Tu rol solo te permite ajustar el stock de productos. Para
              modificar otros campos, contacta a un administrador.
            </p>
          </div>
        </div>

        {/* Stock Only Form */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-6">
          {/* Read-only fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6 border-b border-gray-200">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">
                Nombre
              </label>
              <p className="text-gray-900">{originalProduct.name}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">
                SKU
              </label>
              <p className="text-gray-900">{originalProduct.sku}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">
                Precio
              </label>
              <p className="text-gray-900">
                ${originalProduct.price.toFixed(2)}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">
                Categoría
              </label>
              <p className="text-gray-900">
                {(originalProduct.categoryId &&
                  getCategoryById(originalProduct.categoryId)?.name) ||
                  "Sin categoría"}
              </p>
            </div>
          </div>

          {/* Editable stock field */}
          <div className="max-w-xs">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Stock <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min="0"
              value={formData.stock || 0}
              onChange={(e) =>
                handleChange("stock", parseInt(e.target.value) || 0)
              }
              id="field-stock"
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none ${
                errors.stock
                  ? "border-red-300 focus:ring-red-500"
                  : "border-gray-300"
              }`}
              placeholder="0"
            />
            {errors.stock && (
              <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                {errors.stock}
              </p>
            )}
            <p className="mt-1 text-xs text-gray-500">
              Stock anterior: {originalProduct.stock}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-4">
          <button
            onClick={handleCancel}
            disabled={isLoading}
            className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 text-sm"
          >
            Cancelar
          </button>

          <button
            onClick={handleStockOnlySubmit}
            disabled={isLoading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 text-sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Guardando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Guardar stock
              </>
            )}
          </button>
        </div>

        {/* Discard Dialog */}
        <ConfirmDialog
          isOpen={showDiscardDialog}
          title="¿Descartar cambios?"
          message="Tienes cambios sin guardar. ¿Estás seguro de que deseas salir? Los cambios se perderán."
          confirmLabel="Descartar"
          cancelLabel="Continuar editando"
          onConfirm={handleConfirmDiscard}
          onCancel={() => setShowDiscardDialog(false)}
        />
      </div>
    );
  }

  // MODO NORMAL (para usuarios con permisos completos)
  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <Link to="/products" className="hover:text-gray-900">
          Productos
        </Link>
        <span>/</span>
        <span className="text-gray-900">{isEdit ? "Editar" : "Nuevo"}</span>
      </div>

      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={handleCancel}
          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {isEdit ? "Editar Producto" : "Nuevo Producto"}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            {isEdit
              ? `Editando: ${formData.name || "Sin nombre"}`
              : "Completa la información del producto"}
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="grid grid-cols-1 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Basic Information */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-gray-900">
              Información básica
            </h3>

            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nombre <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name || ""}
                onChange={(e) => handleChange("name", e.target.value)}
                id="field-name"
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none ${
                  errors.name
                    ? "border-red-300 focus:ring-red-500"
                    : "border-gray-300"
                }`}
                placeholder="Ej: Botas Vaqueras Premium"
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.name}
                </p>
              )}
            </div>
            {/* SKU */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                SKU <span className="text-red-500">*</span>
              </label>
              {(() => {
                const hasColorGroupImages = (formData.colorGroups ?? []).some(
                  (group) => (group.images?.length ?? 0) > 0,
                );

                // Fallback temporal MVP por si todavía hay imágenes pendientes en variantes
                const hasLegacyImages =
                  (formData.images ?? []).length > 0 ||
                  (formData.variants ?? []).some(
                    (v) => (v.images ?? []).length > 0,
                  );

                const hasAnyImages = hasColorGroupImages || hasLegacyImages;
                const skuLocked = isEdit && hasAnyImages;

                return skuLocked ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={formData.sku || ""}
                      disabled
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500 cursor-not-allowed"
                    />
                    <span className="text-xs text-gray-400 whitespace-nowrap">
                      No editable
                    </span>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={formData.sku || ""}
                    onChange={(e) => {
                      const val = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9-]/g, "");
                      skuTouched.current = true;
                      handleChange("sku", val);
                    }}
                    id="field-sku"
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none ${
                      errors.sku
                        ? "border-red-300 focus:ring-red-500"
                        : "border-gray-300"
                    }`}
                    placeholder={buildSkuPlaceholder()}
                    maxLength={22}
                  />
                );
              })()}
              {errors.sku && (
                <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.sku}
                </p>
              )}
              {isEdit &&
                !(
                  (formData.colorGroups ?? []).some(
                    (group) => (group.images?.length ?? 0) > 0,
                  ) ||
                  (formData.images ?? []).length > 0 ||
                  (formData.variants ?? []).some(
                    (v) => (v.images ?? []).length > 0,
                  )
                ) && (
                  <p className="mt-1 text-xs text-amber-600">
                    Sin imágenes — puedes editar el SKU. Se bloqueará al agregar
                    imágenes.
                  </p>
                )}
              {!isEdit && (
                <p className="mt-1 text-xs text-gray-500">
                  {skuLoading
                    ? "Calculando el siguiente SKU libre…"
                    : <>Formato: {buildSkuPlaceholder()} — no podrás cambiarlo una vez tengas imágenes</>}
                </p>
              )}
            </div>
            {/* Talla inicial — auto-genera primera variante */}
            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Categoría <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.categoryId || ""}
                onChange={(e) =>
                  handleChange("categoryId", e.target.value || null)
                }
                id="field-categoryId"
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none ${
                  errors.categoryId
                    ? "border-red-300 focus:ring-red-500"
                    : "border-gray-300"
                }`}
              >
                <option value="">
                  {categories.length === 0 && categoriesStatus !== "success"
                    ? categoriesStatus === "error" ? "— No se pudieron cargar las categorías —" : "Cargando categorías…"
                    : "— Selecciona una subcategoría —"}
                </option>
                {subcategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.path || cat.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && categoriesStatus === "error" && (
                <button type="button" onClick={() => void refreshCategories()} className="mt-1 text-sm text-red-700 underline">
                  Reintentar cargar categorías
                </button>
              )}
              {errors.categoryId && (
                <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.categoryId}
                </p>
              )}
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Estado
              </label>
              <select
                value={formData.status || "DRAFT"}
                onChange={(e) => handleChange("status", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="DRAFT">Borrador</option>
                <option
                  value="ACTIVE"
                  disabled={!canPublish && originalProduct?.status !== "ACTIVE"}
                >
                  Activo{" "}
                  {!canPublish &&
                    originalProduct?.status !== "ACTIVE" &&
                    "(requiere permiso)"}
                </option>
                <option value="PAUSED">Pausado</option>
                <option value="OUT_OF_STOCK">Agotado</option>
              </select>
              {!canPublish && (
                <p className="mt-1 text-xs text-gray-500">
                  ℹ️ Necesitas permiso de publicación para cambiar el estado a
                  "Activo"
                </p>
              )}
              {canPublish && (
                <p className="mt-1 text-xs text-gray-500">
                  💡 Recomendamos comenzar como "Borrador" hasta completar toda
                  la información
                </p>
              )}
            </div>

            {/* Descripción corta */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descripción corta
              </label>
              <textarea
                value={formData.description || ""}
                onChange={(e) => handleChange("description", e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                placeholder="Descripción breve del producto (opcional)"
              />
              <p className="mt-1 text-xs text-gray-500">
                {(formData.description || "").length} caracteres
              </p>
            </div>
          </div>

          {/* Proveedor y características (catálogos) */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-gray-900">Proveedor y características</h3>
            <ProductCatalogFields
              categoryId={formData.categoryId}
              supplierId={formData.supplierId}
              attributes={formData.attributes}
              disabled={isLoading}
              onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
            />
          </div>

          {/* Price and Inventory */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-gray-900">
              Precio e inventario
            </h3>

            <div className="grid grid-cols-2 gap-4">
              {/* Price */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Precio{" "}
                  {formData.status === "ACTIVE" && (
                    <span className="text-red-500">*</span>
                  )}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                    $
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price || ""}
                    onChange={(e) =>
                      handleChange("price", parseFloat(e.target.value) || 0)
                    }
                    id="field-price"
                className={`w-full pl-7 pr-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none ${
                      errors.price
                        ? "border-red-300 focus:ring-red-500"
                        : "border-gray-300"
                    }`}
                    placeholder="0.00"
                  />
                </div>
                {errors.price && (
                  <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.price}
                  </p>
                )}
                {warnings.price && !errors.price && (
                  <p className="mt-1 text-sm text-yellow-600 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {warnings.price}
                  </p>
                )}
              </div>

              {/* Stock */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stock
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.hasVariants ? getTotalStock(formData as Product) : formData.stock || 0}
                  onChange={(e) =>
                    handleChange("stock", parseInt(e.target.value) || 0)
                  }
                  id="field-stock"
                  disabled={formData.hasVariants}
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-gray-50 disabled:text-gray-600 ${
                    errors.stock
                      ? "border-red-300 focus:ring-red-500"
                      : "border-gray-300"
                  }`}
                  placeholder="0"
                />
                {formData.hasVariants && (
                  <p className="mt-1 text-xs text-gray-500">Es la suma de las tallas. Se cambia abajo, en Variantes.</p>
                )}
                {errors.stock && (
                  <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.stock}
                  </p>
                )}
              </div>

              {/* Listos para entrega: con variantes se pone en cada talla */}
              {!formData.hasVariants && (
                <div>
                  <label htmlFor="field-readyStock" className="block text-sm font-medium text-gray-700 mb-1">
                    Listos para entrega
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={formData.stock || 0}
                    value={Math.min(formData.readyStock || 0, formData.stock || 0)}
                    onChange={(e) =>
                      handleChange("readyStock", Math.min(formData.stock || 0, Math.max(0, parseInt(e.target.value) || 0)))
                    }
                    id="field-readyStock"
                    disabled={!formData.stock}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-gray-50"
                  />
                  <p className="mt-1 text-xs text-gray-500">Del stock, los que ya tienes contigo.</p>
                </div>
              )}
            </div>
          </div>

          {/* Costs and Margins - Only visible with cost:update permission */}
          <RequirePermission permission="cost:update">
            <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-gray-700" />
                <h3 className="text-base font-semibold text-gray-900">
                  Costos y márgenes
                </h3>
              </div>

              {/* Track Cost Toggle */}
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor="trackCost"
                    className="text-sm font-medium text-gray-700 cursor-pointer"
                  >
                    Rastrear costo de este producto
                  </Label>
                  <button
                    type="button"
                    className="text-gray-400 hover:text-gray-600"
                    title="Si está desactivado, no se calcularán ganancias ni márgenes para este producto"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
                <Switch
                  id="trackCost"
                  checked={formData.trackCost !== false}
                  onCheckedChange={(checked) =>
                    handleChange("trackCost", checked)
                  }
                />
              </div>

              {/* Cost Input - only if trackCost is enabled */}
              {formData.trackCost !== false && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Costo unitario (COGS)
                    </label>
                    <div className="relative max-w-xs">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                        $
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.cost || ""}
                        onChange={(e) =>
                          handleChange("cost", parseFloat(e.target.value) || 0)
                        }
                        className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="0.00"
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      Costo de adquisición o producción por unidad
                    </p>
                  </div>

                  {/* Margin Preview - Only if we have both price and cost */}
                  {formData.price && formData.cost && (
                    <div className="p-4 bg-green-50 border border-green-200 rounded-lg space-y-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-green-900">
                        <TrendingUp className="w-4 h-4" />
                        <span>Preview de ganancia</span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Precio</p>
                          <p className="font-semibold text-gray-900">
                            {formatCurrency(formData.price)}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-600">Costo</p>
                          <p className="font-semibold text-gray-900">
                            {formatCurrency(formData.cost)}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-600">Ganancia</p>
                          <p className="font-semibold text-green-700">
                            {formatCurrency(
                              calculateUnitProfit(
                                formData.price,
                                formData.cost,
                              ),
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-green-300">
                        <p className="text-xs text-gray-600">Margen</p>
                        <p className="text-lg font-bold text-green-700">
                          {formatPercent(
                            calculateMarginPercent(
                              calculateUnitProfit(
                                formData.price,
                                formData.cost,
                              ),
                              formData.price,
                            ),
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Info about trackCost=false */}
              {formData.trackCost === false && (
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600">
                  <p>
                    El rastreo de costos está desactivado. No se calcularán
                    ganancias ni márgenes para este producto.
                  </p>
                </div>
              )}
            </div>
          </RequirePermission>

          {/* Variants */}
          <div id="field-variants" className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-gray-900">Variantes</h3>

            <VariantEditor
              variants={formData.variants || []}
              colorGroups={formData.colorGroups || []} // ← agregar esta línea
              // DESPUÉS — sincroniza imágenes desde el primer variant de cada color
              onChange={(variants) => {
                handleChange("variants", variants);
                // Reconstruir colorGroups desde variants — toma imágenes del primer variant de cada color
                const colorMap = new Map<string, any>();
                for (const v of variants) {
                  if (!v.colorId) continue;
                  if (!colorMap.has(v.colorId)) {
                    const found = colors.find((c) => c.id === v.colorId);
                    colorMap.set(v.colorId, {
                      colorId: v.colorId,
                      colorName: v.color || found?.name || "",
                      colorHex: v.colorHex || found?.hex || "",
                      images: v.images || [],
                    });
                  }
                }
                handleChange("colorGroups", Array.from(colorMap.values()));
              }}
              productSku={formData.sku}
              productPrice={formData.price || 0}
              productCost={formData.cost}
              productId={id}
              categoryId={formData.categoryId ?? undefined}
              productImages={displayImages}
              onVariantUploadRef={handleVariantUploadRef}
              onImageCountChange={handleImageCountChange}
              hasVariants={formData.hasVariants || false}
              onToggleVariants={(enabled) =>
                handleChange("hasVariants", enabled)
              }
              error={errors.variants ?? errors.images}
              variantErrors={errors} // ← agrega esto
            />
          </div>
        </div>
      </div>

      {/* Falta para guardar */}
      {missing && (missing.forDraft.length > 0 || missing.forActiveOnly.length > 0) && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3 text-sm" role="alert">
          <p className="font-semibold text-red-800">Falta para guardar</p>
          {missing.forDraft.length > 0 && (
            <div>
              <p className="text-red-700 mb-1">
                {missing.target === "DRAFT" ? "Para guardarlo como borrador falta:" : "Falta (en cualquier estado):"}
              </p>
              <ul className="space-y-1">
                {missing.forDraft.map((e) => (
                  <li key={`${e.field}|${e.message}`}>
                    <button type="button" onClick={() => scrollToField(e.field)} className="text-left text-red-700 underline-offset-2 hover:underline">
                      • {e.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {missing.forActiveOnly.length > 0 && (
            <div>
              <p className="text-red-700 mb-1">
                {missing.forDraft.length > 0 ? "Para publicarlo como Activo, además falta:" : "Para publicarlo como Activo falta:"}
              </p>
              <ul className="space-y-1">
                {missing.forActiveOnly.map((e) => (
                  <li key={`${e.field}|${e.message}`}>
                    <button type="button" onClick={() => scrollToField(e.field)} className="text-left text-red-700 underline-offset-2 hover:underline">
                      • {e.message}
                    </button>
                  </li>
                ))}
              </ul>
              {missing.forDraft.length === 0 && !isEdit && (
                <p className="text-gray-600 mt-2">Mientras, ya puedes guardarlo como borrador.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-4">
        <button
          onClick={handleCancel}
          disabled={isLoading}
          className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 text-sm"
        >
          Cancelar
        </button>

        <div className="flex items-center gap-3">
          {!isEdit && (
            <button
              onClick={() => handleSubmit(true)}
              disabled={isLoading}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 text-sm"
            >
              Guardar como borrador
            </button>
          )}

          <button
            onClick={() => handleSubmit(false)}
            disabled={isLoading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 text-sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Guardando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {isEdit ? "Guardar cambios" : "Guardar producto"}
              </>
            )}
          </button>
        </div>
      </div>
      {/* Loading Modal */}
      {isLoading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl p-8 flex flex-col items-center gap-4 min-w-[260px]">
            <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
            <p className="text-sm font-medium text-gray-700">
              {loadingMessage || "Guardando..."}
            </p>
          </div>
        </div>
      )}
      {/* Discard Dialog */}
      <ConfirmDialog
        isOpen={showDiscardDialog}
        title="¿Descartar cambios?"
        message="Tienes cambios sin guardar. ¿Estás seguro de que deseas salir? Los cambios se perderán."
        confirmLabel="Descartar"
        cancelLabel="Continuar editando"
        onConfirm={handleConfirmDiscard}
        onCancel={() => setShowDiscardDialog(false)}
      />
    </div>
  );
}
