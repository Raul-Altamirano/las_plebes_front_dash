import { apiFetch } from "./api/http";

// imports
import { NotesProvider } from "./app/store/NotesContext";
import { Notes } from "./app/pages/Notes";
import { TermsAndConditions } from "./app/pages/TermsAndConditions";

import { useState, useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router";
import { ProductsProvider } from "./app/store/ProductsContext";
import { CategoriesProvider } from "./app/store/CategoryContext";
import { PromotionsProvider } from "./app/store/PromotionsContext";
import { CouponsProvider } from "./app/store/CouponsContext";
import { OrdersProvider } from "./app/store/OrdersContext";
import { CustomersProvider } from "./app/store/CustomersContext";
import { RMAProvider } from "./app/store/RMAContext";
import { UsersProvider } from "./app/store/UsersContext";
import { RolesProvider } from "./app/store/RolesContext";
import { CoverageProvider } from "./app/store/CoverageContext";
import { ToastProvider } from "./app/store/ToastContext";
import { AuthProvider } from "./app/store/AuthContext";
import { AuditProvider } from "./app/store/AuditContext";
import { SidebarNav } from "./app/components/SidebarNav";
import { MobileDrawerNav } from "./app/components/MobileDrawerNav";
import { TopHeader } from "./app/components/TopHeader";
import { PageContainer } from "./app/components/PageContainer";
import { RequirePermission } from "./app/components/RequirePermission";
import { RequireAuth } from "./app/components/RequireAuth";
import { PublicOnly } from "./app/components/PublicOnly";
import { ErrorBoundary } from "./app/components/ErrorBoundary";
import { Dashboard } from "./app/pages/Dashboard";
import { Products } from "./app/pages/Products";
import { ProductForm } from "./app/pages/ProductFormNew";
import { Categories } from "./app/pages/Categories";
import Promotions from "./app/pages/Promotions";
import Coupons from "./app/pages/Coupons";
import Orders from "./app/pages/Orders";
import OrderNew from "./app/pages/OrderNew";
import OrderDetail from "./app/pages/OrderDetail";
import { RMAList } from "./app/pages/RMAList";
import { RMANew } from "./app/pages/RMANew";
import { RMAPreview } from "./app/pages/RMAPreview";
import { RMADetail } from "./app/pages/RMADetail";
import { Customers } from "./app/pages/Customers";
import { CustomerForm } from "./app/pages/CustomerForm";
import { CustomerDetail } from "./app/pages/CustomerDetail";
import { Coverage } from "./app/pages/Coverage";
import { UsersAndRoles } from "./app/pages/UsersAndRoles";
import { Audit } from "./app/pages/Audit";
import Login from "./app/pages/Login";
import ActivateAccount from "./app/pages/ActivateAccount";
import { SearchResults } from "./app/pages/SearchResults";

import { MarketplacesProvider } from "./app/store/MarketplacesContext";

import { InboxProvider } from "./app/store/InboxContext";
import { Inbox } from "./app/pages/Inbox";

import { AppProvider } from "./app/store/AppContext";
import { PaymentsProvider } from "./app/store/PaymentsContext";
import { Payments } from "./app/pages/Payments";

import { ColorsProvider } from "./app/store/ColorsContext";
import { Toaster as SonnerToaster } from "./app/components/ui/sonner";
import { CatalogsProvider } from "./app/store/CatalogsContext";
import { PlanningProvider } from "./app/store/PlanningContext";
import PlanningPage from "./app/pages/PlanningPage";
import PlanningRequestForm from "./app/pages/PlanningRequestForm";
import PlanningRequestDetail from "./app/pages/PlanningRequestDetail";
import RestockPage from "./app/pages/RestockPage";
import PurchaseOrderDetail from "./app/pages/PurchaseOrderDetail";
import CatalogsPage from "./app/pages/CatalogsPage";
import { StorefrontProvider } from "./app/store/StorefrontContext";
import { StoreSettingsProvider } from "./app/store/StoreSettingsContext";
import { MetaConnectionProvider } from "./app/store/MetaConnectionContext";
import { PublishedStoriesProvider } from "./app/store/PublishedStoriesContext";
import { PublishJobsProvider } from "./app/store/PublishJobsContext";
import StorefrontHomePage from "./app/pages/StorefrontHomePage";
import CatalogDetailPage from "./app/pages/CatalogDetailPage";
import ColorsPage from "./app/pages/ColorsPage";
import ChannelsPage from "./app/pages/ChannelsPage"; // MOCKUP
import CampaignsPage from "./app/pages/CampaignsPage"; // MOCKUP
import StudioPage from "./app/pages/StudioPage";
import DiscountsPage from "./app/pages/DiscountsPage";


/** La pantalla vieja de Marketplaces dejaba prender varias páginas a la vez; ya la reemplazan
 *  Canales (conexión) y Productos (Publicado en). Se redirige conservando los parámetros
 *  del regreso de Meta (?connected=…), que abren el asistente en Canales. */
function ToCanales() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  // tab=conexion mantiene abierto el asistente cuando éste limpia los parámetros del regreso
  if (params.has('connected') || params.has('error')) params.set('tab', 'conexion');
  else params.set('vista', 'meta');
  return <Navigate to={`/canales?${params.toString()}`} replace />;
}

function AppLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();


  const getPageTitle = (pathname: string) => {
    if (pathname === "/dashboard") return "Inicio";
    if (pathname === "/products") return "Productos";
    if (pathname === "/products/new") return "Nuevo Producto";
    if (pathname.includes("/products/") && pathname.includes("/edit"))
      return "Editar Producto";
    if (pathname === "/categories") return "Categorías";
    if (pathname === "/colors") return "Colores";
    if (pathname === "/storefront") return "Tienda en línea";
    if (pathname === "/promotions") return "Promociones";
    if (pathname === "/coupons") return "Cupones";
    if (pathname === "/orders") return "Pedidos";
    if (pathname === "/orders/new") return "Nuevo Pedido";
    if (pathname.includes("/orders/")) return "Detalle de Pedido";
    if (pathname === "/rma") return "Devoluciones";
    if (pathname === "/rma/new") return "Nueva Devolución/Cambio";
    if (pathname.includes("/rma/")) return "Detalle RMA";
    if (pathname === "/coverage") return "Envíos y cobertura";
    if (pathname === "/customers") return "Clientes";
    if (pathname === "/customers/new") return "Nuevo Cliente";
    if (pathname.includes("/customers/") && pathname.includes("/edit"))
      return "Editar Cliente";
    if (pathname.includes("/customers/")) return "Detalle de Cliente";
    if (pathname === "/users") return "Equipo y permisos";
    if (pathname === "/audit") return "Auditoría";
    if (pathname === "/search") return "Resultados de Búsqueda";
    if (pathname === "/canales") return "Redes sociales";
    if (pathname === "/campanas") return "Anuncios y difusión";
    if (pathname === "/estudio") return "Estudio";
    if (pathname === "/descuentos") return "Descuentos";
    if (pathname === "/inbox") return "Mensajes";
    if (pathname === "/payments") return "Pagos";
    if (pathname === "/planning" || pathname.startsWith("/planning/")) return "Inventario";
    if (pathname === "/catalogs" || pathname.startsWith("/catalogs/")) return "Colores, tallas y más";
    return "Dashboard";
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar - Desktop */}
      <SidebarNav />

      {/* Mobile Drawer */}
      <MobileDrawerNav
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        <TopHeader
          title={getPageTitle(location.pathname)}
          onMenuClick={() => setIsMobileMenuOpen(true)}
        />

        <main className="flex-1">
          <PageContainer>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/products" element={<Products />} />
              <Route
                path="/products/new"
                element={
                  <RequirePermission permission="product:create">
                    <ProductForm />
                  </RequirePermission>
                }
              />
              <Route
                path="/products/:id/edit"
                element={
                  <RequirePermission
                    anyOf={["product:update", "inventory:update"]}
                  >
                    <ProductForm />
                  </RequirePermission>
                }
              />
              <Route
                path="/categories"
                element={
                  <RequirePermission permission="category:read">
                    <Categories />
                  </RequirePermission>
                }
              />

              {/* ── PLANEACIÓN (encargos) ── */}
              <Route path="/planning" element={<RequirePermission permission="planning:read"><PlanningPage /></RequirePermission>} />
              <Route path="/planning/requests/new" element={<RequirePermission permission="planning:manage"><PlanningRequestForm /></RequirePermission>} />
              <Route path="/planning/requests/:id" element={<RequirePermission permission="planning:read"><PlanningRequestDetail /></RequirePermission>} />
              <Route path="/planning/restock" element={<RequirePermission permission="planning:read"><RestockPage /></RequirePermission>} />
              <Route path="/planning/purchase-orders/:id" element={<RequirePermission permission="planning:read"><PurchaseOrderDetail /></RequirePermission>} />
              <Route path="/planning/requests/:id/edit" element={<RequirePermission permission="planning:manage"><PlanningRequestForm /></RequirePermission>} />

              {/* ── TIENDA (home de la tienda) ── */}
              <Route path="/storefront" element={<RequirePermission permission="promo:read"><StorefrontHomePage /></RequirePermission>} />

              {/* ── CATÁLOGOS (tallas, proveedores, características) ── */}
              <Route
                path="/catalogs"
                element={
                  <RequirePermission permission="category:read">
                    <CatalogsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/catalogs/:id"
                element={
                  <RequirePermission permission="category:read">
                    <CatalogDetailPage />
                  </RequirePermission>
                }
              />

              {/* ── COLORES ── */}
              <Route
                path="/colors"
                element={
                  <RequirePermission permission="product:read">
                    <ColorsPage />
                  </RequirePermission>
                }
              />

              <Route
                path="/promotions"
                element={
                  <RequirePermission permission="promo:read">
                    <Promotions />
                  </RequirePermission>
                }
              />
              <Route
                path="/coupons"
                element={
                  <RequirePermission permission="coupon:read">
                    <Coupons />
                  </RequirePermission>
                }
              />
              <Route
                path="/orders"
                element={
                  <RequirePermission permission="order:read">
                    <Orders />
                  </RequirePermission>
                }
              />
              <Route
                path="/orders/new"
                element={
                  <RequirePermission permission="order:create">
                    <OrderNew />
                  </RequirePermission>
                }
              />
              <Route
                path="/orders/:id"
                element={
                  <RequirePermission permission="order:read">
                    <OrderDetail />
                  </RequirePermission>
                }
              />
              <Route
                path="/rma"
                element={
                  <RequirePermission permission="rma:read">
                    <RMAList />
                  </RequirePermission>
                }
              />
              <Route
                path="/rma/new"
                element={
                  <RequirePermission permission="rma:create">
                    <RMANew />
                  </RequirePermission>
                }
              />
              <Route
                path="/rma/preview"
                element={
                  <RequirePermission permission="rma:create">
                    <RMAPreview />
                  </RequirePermission>
                }
              />
              <Route
                path="/rma/:id"
                element={
                  <RequirePermission permission="rma:read">
                    <RMADetail />
                  </RequirePermission>
                }
              />
              <Route
                path="/coverage"
                element={
                  <RequirePermission permission="coverage:read">
                    <Coverage />
                  </RequirePermission>
                }
              />
              <Route
                path="/customers"
                element={
                  <RequirePermission permission="customer:read">
                    <Customers />
                  </RequirePermission>
                }
              />
              <Route
                path="/customers/new"
                element={
                  <RequirePermission permission="customer:create">
                    <CustomerForm />
                  </RequirePermission>
                }
              />
              <Route
                path="/customers/:id/edit"
                element={
                  <RequirePermission permission="customer:update">
                    <CustomerForm />
                  </RequirePermission>
                }
              />
              <Route
                path="/customers/:id"
                element={
                  <RequirePermission permission="customer:read">
                    <CustomerDetail />
                  </RequirePermission>
                }
              />
              <Route path="/users" element={<UsersAndRoles />} />
              <Route
                path="/audit"
                element={
                  <RequirePermission permission="audit:read">
                    <Audit />
                  </RequirePermission>
                }
              />
              <Route path="/search" element={<SearchResults />} />
              {/* ── MOCKUP: Canales y Campañas ── */}
              <Route path="/canales" element={<RequirePermission permission="meta:read"><ChannelsPage /></RequirePermission>} />
              <Route path="/campanas" element={<RequirePermission permission="meta:read"><CampaignsPage /></RequirePermission>} />
              <Route
                path="/descuentos"
                element={
                  <RequirePermission anyOf={["promo:read", "coupon:read"]}>
                    <DiscountsPage />
                  </RequirePermission>
                }
              />
              <Route path="/estudio" element={<RequirePermission permission="meta:read"><StudioPage /></RequirePermission>} />
              <Route
                path="/marketplaces"
                element={<ToCanales />}
              />
              <Route
                path="/marketplaces/:platform"
                element={<ToCanales />}
              />
              <Route
                path="/inbox"
                element={
                  <RequirePermission permission="order:read">
                    <Inbox />
                  </RequirePermission>
                }
              />
              <Route
                path="/notes"
                element={
                  <RequirePermission permission="notes:read">
                    <Notes />
                  </RequirePermission>
                }
              />
              <Route
                path="/payments"
                element={
                  <RequirePermission permission="settings:read">
                    <Payments />
                  </RequirePermission>
                }
              />
            </Routes>
          </PageContainer>
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      {/* Avisos de sonner (Roles, Usuarios, Auditoría, RMA los usan); antes no estaba montado y no se veían */}
      <SonnerToaster richColors position="top-right" closeButton />
      <AppProvider>
        <AuthProvider>
          <ToastProvider>
            <RolesProvider>
              <UsersProvider>
                <Routes>
                  <Route
                    path="/login"
                    element={
                      <PublicOnly>
                        <Login />
                      </PublicOnly>
                    }
                  />
                  <Route path="/activar" element={<ActivateAccount />} />
                  <Route path="/terms" element={<TermsAndConditions />} />

                  <Route
                    path="/*"
                    element={
                      <RequireAuth>
                        <AuditProvider>
                          <ProductsProvider>
                            <CategoriesProvider>
                              <ColorsProvider>
                              <CatalogsProvider>
                                <PromotionsProvider>
                                  <CouponsProvider>
                                    <CustomersProvider>
                                      <CoverageProvider>
                                        <OrdersProvider>
                                        <PlanningProvider>
                                          <RMAProvider>
                                            <MarketplacesProvider>
                                              <InboxProvider>
                                                <NotesProvider>
                                                  <PaymentsProvider>
                                                    <StorefrontProvider><StoreSettingsProvider><MetaConnectionProvider><PublishedStoriesProvider><PublishJobsProvider><AppLayout /></PublishJobsProvider></PublishedStoriesProvider></MetaConnectionProvider></StoreSettingsProvider></StorefrontProvider>
                                                  </PaymentsProvider>
                                                </NotesProvider>
                                              </InboxProvider>
                                            </MarketplacesProvider>
                                          </RMAProvider>
                                        </PlanningProvider>
                                        </OrdersProvider>
                                      </CoverageProvider>
                                    </CustomersProvider>
                                  </CouponsProvider>
                                </PromotionsProvider>
                              </CatalogsProvider>
                              </ColorsProvider>
                            </CategoriesProvider>
                          </ProductsProvider>
                        </AuditProvider>
                      </RequireAuth>
                    }
                  />
                </Routes>
              </UsersProvider>
            </RolesProvider>
          </ToastProvider>
        </AuthProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}

export function DevPing() {
  useEffect(() => {
    apiFetch("/health", { auth: false })
      .then((r) => console.log("health:", r))
      .catch((e) => console.error("health err:", e));
  }, []);
  return <div className="p-6">Ping...</div>;
}

export default App;