import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { Plus, Download, Archive, ChevronDown } from 'lucide-react';
import { useProductsStore } from '../store/ProductsContext';
import { useCategories } from '../store/CategoryContext';
import { useAuth } from '../store/AuthContext';
import { useAudit } from '../store/AuditContext';
import { useProductsQueryParams } from '../hooks/useProductsQueryParams';
import { useDebounce } from '../hooks/useDebounce';
import { FilterBar } from '../components/FilterBar';
import { DataTable } from '../components/DataTable';
import { PaginationControls } from '../components/PaginationControls';
import { SkeletonTable } from '../components/SkeletonLoader';
import { BulkActionsBar } from '../components/BulkActionsBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { VariantsModal } from '../components/VariantsModal';
import { 
  filterProducts, 
  sortProducts, 
  paginate
} from '../utils/productHelpers';
import { getCoverImage, getReadyStock, getTotalStock, isOutOfStockDerived } from '../utils/stockHelpers';
import { exportToCSV, formatDateForCSV, formatMoneyForCSV } from '../utils/csvExport';
import { useEnsureLoaded } from '../hooks/useEnsureLoaded';
import { RefreshButton } from '../components/RefreshButton';
import { usePromotions } from '../store/PromotionsContext';
import { getPublishedProducts } from '../../api/marketplaces';

// "Publicado en": la red es un filtro del catálogo, no otra pantalla
type PubFilter = 'all' | 'store' | 'meta' | 'off_social';
const PUB_FILTERS: { id: PubFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'store', label: 'En tienda' },
  { id: 'meta', label: 'En FB e IG' },
  { id: 'off_social', label: 'Fuera de redes' },
];

export function Products() {
  const { products, bulkUpdateStatus, deleteProduct: archiveProduct } = useProductsStore();
const { categories } = useCategories();
  // Carga por sección: solo lo que usa esta pantalla, y solo la primera vez
  const { ensureLoaded: ensureProducts, status: productsStatus, lastFetch: productsLastFetch, refresh: refreshProducts } = useProductsStore();
  const { ensureLoaded: ensureCategories } = useCategories();
  const { ensureLoaded: ensurePromotions } = usePromotions();
  useEnsureLoaded(ensureProducts, ensureCategories, ensurePromotions);
  const { hasPermission, user } = useAuth();
  const { auditLog } = useAudit();
  const {
    queryState,
    setSearch,
    setStatus,
    setCategory,
    setSort,
    setPage,
    setPageSize,
    setIncludeArchived,
    setShowOutOfStock,
    setShowReady,
    resetFilters
  } = useProductsQueryParams();

  // Publicado en Meta (catálogo compartido de FB e IG). undefined = sin permiso: no se muestra.
  const canSeeMeta = hasPermission('meta:read');
  const [metaIds, setMetaIds] = useState<Set<string> | null>(null);
  const [pubFilter, setPubFilter] = useState<PubFilter>('all');
  useEffect(() => {
    if (!canSeeMeta) return;
    let alive = true;
    getPublishedProducts().then((list) => {
      if (alive) setMetaIds(new Set(list.map((p) => p._id)));
    });
    return () => {
      alive = false;
    };
  }, [canSeeMeta]);

  // Loading state (simulated)
  const [isLoading, setIsLoading] = useState(false);
  
  // Selection state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Variantes modal state
  const [variantsModal, setVariantsModal] = useState<{
    isOpen: boolean;
    product: any | null;
  }>({
    isOpen: false,
    product: null
  });
  
  // Export menu state
  const [showExportMenu, setShowExportMenu] = useState(false);
  
  // Bulk action confirm dialog
  const [bulkConfirmDialog, setBulkConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });
  
  // Debounce search query (300ms)
  const debouncedQuery = useDebounce(queryState.q, 300);
  
  // Check if user is typing in search
  const isSearching = queryState.q !== debouncedQuery;

  // Simulate loading when filters or pagination change
  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [debouncedQuery, queryState.status, queryState.category, queryState.sort, queryState.page, queryState.pageSize, queryState.includeArchived]);

  // Get available categories (only active ones for filters)
  const availableCategories = useMemo(() => {
const activeCategories = (categories ?? []).filter(c => c.status === 'ACTIVE');
    return [
      { value: 'Todas', label: 'Todas' },
      ...activeCategories.map(cat => ({
        value: cat.id,
        label: cat.name
      }))
    ];
  }, [categories]);

  // Apply filters, sort, and pagination
  const processedData = useMemo(() => {
    // Use debounced query for filtering
    const queryWithDebouncedSearch = { ...queryState, q: debouncedQuery };
    
    // Filter products
    const byChannel = (products ?? []).filter((p) => {
      if (pubFilter === 'all') return true;
      const inStore = p.status === 'ACTIVE' && !p.isArchived;
      const inMeta = !!metaIds?.has(p.id);
      if (pubFilter === 'store') return inStore;
      if (pubFilter === 'meta') return inMeta;
      return !inMeta;
    });
    const filtered = filterProducts(byChannel, queryWithDebouncedSearch);
    
    // Sort products
    const sorted = sortProducts(filtered, queryState.sort);
    
    // Paginate results
    const paginated = paginate(sorted, queryState.page, queryState.pageSize);
    
    return { ...paginated, allFiltered: sorted };
  }, [products, pubFilter, metaIds, debouncedQuery, queryState.status, queryState.category, queryState.sort, queryState.page, queryState.pageSize, queryState.includeArchived, queryState.showOutOfStock, queryState.showReady]);

  // Calcular total de productos agotados (sin filtros)
  const outOfStockCount = useMemo(() => {
    return (products ?? []).filter(p => isOutOfStockDerived(p)).length;
  }, [products]);

  const readyCount = useMemo(() => (products ?? []).filter((p) => !p.isArchived && getReadyStock(p) > 0).length, [products]);

  // Check if user can create products
  const canCreateProducts = hasPermission('product:create');
  const canPublish = hasPermission('product:publish');
  const canDelete = hasPermission('product:delete');

  // Clear selection when changing filters
  useEffect(() => {
    setSelectedIds([]);
  }, [queryState.status, queryState.category, queryState.page, debouncedQuery, queryState.includeArchived]);

  // Bulk actions handlers
  const handleBulkPause = () => {
    const count = selectedIds.length;
    bulkUpdateStatus(selectedIds, 'PAUSED');
    auditLog({
      action: 'BULK_STATUS_CHANGED',
      entity: {
        type: 'products',
        id: 'bulk',
        label: `${count} productos`
      },
      metadata: {
        productIds: selectedIds,
        newStatus: 'PAUSED',
        count
      }
    });
    setSelectedIds([]);
  };

  const handleBulkActivate = () => {
    // Validar que todos los productos tengan imágenes y precio válido
    const productsToActivate = (products ?? []).filter(p => selectedIds.includes(p.id));
    const invalidProducts = productsToActivate.filter(p => !getCoverImage(p) || p.price <= 0);

    if (invalidProducts.length > 0) {
      const invalidNames = invalidProducts.map(p => p.name).join(', ');
      setBulkConfirmDialog({
        isOpen: true,
        title: 'No se pueden activar algunos productos',
        message: `Los siguientes productos no tienen imágenes o precio válido: ${invalidNames}`,
        onConfirm: () => {
          setBulkConfirmDialog({ ...bulkConfirmDialog, isOpen: false });
        },
      });
      return;
    }

    const count = selectedIds.length;
    bulkUpdateStatus(selectedIds, 'ACTIVE');
    auditLog({
      action: 'BULK_STATUS_CHANGED',
      entity: {
        type: 'products',
        id: 'bulk',
        label: `${count} productos`
      },
      metadata: {
        productIds: selectedIds,
        newStatus: 'ACTIVE',
        count
      }
    });
    setSelectedIds([]);
  };

  const handleBulkArchive = () => {
    const count = selectedIds.length;
    setBulkConfirmDialog({
      isOpen: true,
      title: 'Archivar productos',
      message: `¿Estás seguro de que deseas archivar ${count} ${count === 1 ? 'producto' : 'productos'}? Se ocultarán del listado pero podrás restaurarlos después.`,
      onConfirm: () => {
        selectedIds.forEach(id => archiveProduct(id));
        auditLog({
          action: 'BULK_ARCHIVED',
          entity: {
            type: 'products',
            id: 'bulk',
            label: `${count} productos`
          },
          metadata: {
            productIds: selectedIds,
            count
          }
        });
        setSelectedIds([]);
        setBulkConfirmDialog({ ...bulkConfirmDialog, isOpen: false });
      },
    });
  };

  // Export CSV handler
  const handleExportCSV = () => {
    const canViewCosts = hasPermission('cost:read');
const allCategories = categories;
    
    // Preparar datos para exportación
    const exportData = processedData.allFiltered.map(product => {
const category = allCategories.find(c => c.id === product.categoryId);
      
      const row: any = {
        sku: product.sku,
        name: product.name,
        price: formatMoneyForCSV(product.price),
        stock: getTotalStock(product).toString(),
        readyStock: getReadyStock(product).toString(),
        status: product.status,
        category: category ? category.name : '',
        hasVariants: product.hasVariants ? 'Sí' : 'No',
        updatedAt: formatDateForCSV(product.updatedAt),
        isArchived: product.isArchived ? 'Sí' : 'No',
      };
      
      if (canViewCosts && product.cost !== undefined) {
        row.cost = formatMoneyForCSV(product.cost);
      }
      
      return row;
    });
    
    exportToCSV(exportData, 'productos');
    
    auditLog({
      action: 'CSV_EXPORTED',
      entity: {
        type: 'products',
        id: 'export',
        label: `${processedData.allFiltered.length} productos`
      },
      metadata: {
        filters: {
          q: queryState.q,
          status: queryState.status,
          category: queryState.category,
          includeArchived: queryState.includeArchived,
        },
        count: processedData.allFiltered.length
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Productos</h1>
          <p className="text-sm text-gray-600 mt-1">
            Gestiona tu catálogo de productos
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton status={productsStatus} lastFetch={productsLastFetch} onRefresh={refreshProducts} />
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>
          {canCreateProducts && (
            <Link
              to="/products/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nuevo producto
            </Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <FilterBar
        searchQuery={queryState.q}
        onSearchChange={setSearch}
        selectedStatus={queryState.status}
        onStatusChange={setStatus}
        selectedCategory={queryState.category}
        onCategoryChange={setCategory}
        categories={availableCategories}
        sortBy={queryState.sort}
        onSortChange={setSort}
        onClearFilters={resetFilters}
        isSearching={isSearching}
      />

      {/* Publicado en */}
      {canSeeMeta && (
        <div role="group" aria-label="Publicado en" className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-600 mr-1">Publicado en:</span>
          {PUB_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={pubFilter === f.id}
              onClick={() => {
                setPubFilter(f.id);
                setPage(1);
              }}
              className={`min-h-[36px] px-3 rounded-full text-sm font-medium border ${
                pubFilter === f.id ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Toggles: Archived & Out of Stock */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="includeArchived"
            checked={queryState.includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="includeArchived" className="text-sm text-gray-700 cursor-pointer">
            Incluir archivados
          </label>
        </div>
        
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="showOutOfStock"
            checked={queryState.showOutOfStock}
            onChange={(e) => setShowOutOfStock(e.target.checked)}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="showOutOfStock" className="text-sm text-gray-700 cursor-pointer">
            Solo agotados
            {outOfStockCount > 0 && (
              <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-red-100 text-red-700">
                {outOfStockCount}
              </span>
            )}
          </label>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="showReady"
            checked={!!queryState.showReady}
            onChange={(e) => setShowReady(e.target.checked)}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="showReady" className="text-sm text-gray-700 cursor-pointer">
            Listos para entrega
            {readyCount > 0 && (
              <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-100 text-emerald-800">
                {readyCount}
              </span>
            )}
          </label>
        </div>
      </div>

      {/* Results Info & Page Size */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          {processedData.totalItems === 0 ? (
            'No hay productos'
          ) : (
            <>
              {processedData.totalItems} {processedData.totalItems === 1 ? 'producto' : 'productos'}
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600">Mostrar:</span>
          <select
            value={queryState.pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="px-2 py-1 text-sm text-gray-700 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <BulkActionsBar
          selectedCount={selectedIds.length}
          onClear={() => setSelectedIds([])}
          onPause={handleBulkPause}
          onActivate={handleBulkActivate}
          onArchive={handleBulkArchive}
        />
      )}

      {/* Table or Skeleton */}
      {isLoading ? (
        <SkeletonTable rows={queryState.pageSize} />
      ) : (
        <DataTable 
          products={processedData.items} 
          onClearFilters={resetFilters}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          publishedOnMeta={canSeeMeta ? metaIds : undefined}
        />
      )}

      {/* Pagination */}
      {!isLoading && processedData.totalItems > 0 && (
        <PaginationControls
          currentPage={processedData.currentPage}
          totalPages={processedData.totalPages}
          onPageChange={setPage}
          startIndex={processedData.startIndex}
          endIndex={processedData.endIndex}
          totalItems={processedData.totalItems}
        />
      )}

      {/* Bulk Confirm Dialog */}
      <ConfirmDialog
        isOpen={bulkConfirmDialog.isOpen}
        title={bulkConfirmDialog.title}
        message={bulkConfirmDialog.message}
        confirmLabel="Confirmar"
        onConfirm={bulkConfirmDialog.onConfirm}
        onCancel={() => setBulkConfirmDialog({ ...bulkConfirmDialog, isOpen: false })}
      />
    </div>
  );
}