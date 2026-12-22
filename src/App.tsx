import { useRef, useState } from 'react';
import {
  Camera,
  CheckCheck,
  ClipboardList,
  History,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import type { PendingItem } from '@/types';
import { VENEZUELA_GROCERY_SUGGESTIONS } from '@/data/venezuelaProducts';
import { useMercadoStore } from '@/state/useMercadoStore';
import { HeaderRateCard } from '@/components/HeaderRateCard';
import { BudgetBar } from '@/components/BudgetBar';
import { ProductRowCard } from '@/components/ProductRowCard';
import { PendingListPanel } from '@/components/PendingListPanel';
import { MoveToCartModal } from '@/components/MoveToCartModal';
import { SummaryBar } from '@/components/SummaryBar';
import { CalculatorModal } from '@/components/CalculatorModal';
import { ReceiptModal } from '@/components/ReceiptModal';
import { HistoryModal } from '@/components/HistoryModal';
import { UpgradeDeluxeModal } from '@/components/UpgradeDeluxeModal';
import { ConfirmModal } from '@/components/ConfirmModal';
import { AdBannerSlot } from '@/components/AdBannerSlot';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { UpdateBanner } from '@/components/UpdateBanner';
import { ToastContainer } from '@/components/ToastContainer';
import { showVideoInterstitialGate } from '@/services/admob';

type ActiveTab = 'cart' | 'pending';

export function App() {
  const {
    state,
    activeRate,
    currencySymbol,
    totals,
    isSyncingRate,
    isOnline,
    toasts,
    lastAddedId,
    pushToast,
    dismissToast,
    refreshBcvRates,
    addProduct,
    updateProduct,
    removeProduct,
    removeCompletedProducts,
    clearAllProducts,
    addPending,
    removePending,
    movePendingToCart,
    selectRateSource,
    setRateValue,
    updateBudget,
    toggleGlobalIva,
    setTheme,
    cycleTheme,
    saveCurrentToHistory,
    loadFromHistory,
    deleteHistoryEntry,
    exportHistoryBackup,
    importHistoryBackup,
    handleBuyDeluxe,
    handleRestoreDeluxe,
    toggleWebDevDeluxePreview,
  } = useMercadoStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('cart');
  const [calcOpen, setCalcOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deluxeOpen, setDeluxeOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingForCart, setPendingForCart] = useState<PendingItem | null>(null);
  const adGateBusyRef = useRef(false);

  const showAdSpacer = !state.entitlement.isDeluxe;

  const handleOpenCalculator = async () => {
    if (adGateBusyRef.current) return;
    adGateBusyRef.current = true;
    try {
      await showVideoInterstitialGate(state.entitlement.isDeluxe);
      setCalcOpen(true);
    } finally {
      adGateBusyRef.current = false;
    }
  };

  const handleOpenHistory = async () => {
    if (adGateBusyRef.current) return;
    adGateBusyRef.current = true;
    try {
      await showVideoInterstitialGate(state.entitlement.isDeluxe);
      setHistoryOpen(true);
    } finally {
      adGateBusyRef.current = false;
    }
  };

  return (
    <div
      className={`min-h-dvh bg-depth text-ink transition-colors duration-200 ${
        showAdSpacer
          ? 'pb-[calc(152px+var(--ad-banner-height)+env(safe-area-inset-bottom))]'
          : 'pb-36'
      }`}
    >
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Autocompletado offline de productos frecuentes en Venezuela */}
      <datalist id="ve-products-datalist">
        {VENEZUELA_GROCERY_SUGGESTIONS.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>

      <main className="mx-auto max-w-xl space-y-3 px-3 pt-3 safe-top">
        <UpdateBanner />
        <PwaInstallBanner />

        <HeaderRateCard
          rates={state.rates}
          isSyncingRate={isSyncingRate}
          isOnline={isOnline}
          theme={state.theme}
          isDeluxe={state.entitlement.isDeluxe}
          onSelectSource={selectRateSource}
          onChangeRateValue={setRateValue}
          onRefreshRates={() => void refreshBcvRates(false)}
          onCycleTheme={cycleTheme}
          onOpenCalculator={() => void handleOpenCalculator()}
          onOpenDeluxe={() => setDeluxeOpen(true)}
        />

        <BudgetBar
          budget={state.budget}
          totals={totals}
          exchangeRate={activeRate}
          currencySymbol={currencySymbol}
          onUpdateBudget={updateBudget}
        />

        {/* Navegación principal: Carrito vs Pendientes */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-card p-1">
          <button
            type="button"
            onClick={() => setActiveTab('cart')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition ${
              activeTab === 'cart'
                ? 'bg-brand text-white shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ShoppingBasket className="h-4 w-4" />
            <span>Carrito</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                activeTab === 'cart'
                  ? 'bg-white/20 text-white'
                  : 'bg-field text-ink-muted'
              }`}
            >
              {state.products.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition ${
              activeTab === 'pending'
                ? 'bg-brand text-white shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>Pendientes</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                activeTab === 'pending'
                  ? 'bg-white/20 text-white'
                  : 'bg-field text-ink-muted'
              }`}
            >
              {state.pending.length}
            </span>
          </button>
        </div>

        {/* Barra de acciones rápidas del Carrito */}
        {activeTab === 'cart' && (
          <>
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => addProduct()}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-brand py-2.5 text-[11px] font-extrabold text-white shadow-md shadow-brand/25 transition active:scale-95"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>Añadir</span>
              </button>

              <button
                type="button"
                onClick={() => setReceiptOpen(true)}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-brand/50 bg-card py-2.5 text-[11px] font-extrabold text-brand transition hover:bg-brand-soft active:scale-95"
              >
                <Camera className="h-4 w-4" />
                <span>Recibo</span>
              </button>

              <button
                type="button"
                onClick={() => void handleOpenHistory()}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-line bg-card py-2.5 text-[11px] font-extrabold text-ink transition hover:border-brand/50 active:scale-95"
              >
                <History className="h-4 w-4 text-accent-cyan" />
                <span>Historial</span>
              </button>

              <button
                type="button"
                disabled={state.products.length === 0}
                onClick={() => setConfirmClearOpen(true)}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-rose-500/35 bg-rose-500/10 py-2.5 text-[11px] font-extrabold text-rose-400 transition active:scale-95 disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
                <span>Vaciar</span>
              </button>
            </div>

            {totals.inCartCount > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-card/60 px-3 py-1.5 text-[11px]">
                <span className="font-semibold text-ink-muted">
                  Tienes <strong className="text-emerald-400">{totals.inCartCount}</strong>{' '}
                  {totals.inCartCount === 1 ? 'producto marcado' : 'productos marcados'}
                </span>
                <button
                  type="button"
                  onClick={removeCompletedProducts}
                  className="inline-flex items-center gap-1 font-extrabold text-rose-400 hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Borrar marcados</span>
                </button>
              </div>
            )}

            {/* Lista de productos del carrito */}
            {state.products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-card/50 px-6 py-12 text-center">
                <ShoppingBasket className="mx-auto mb-3 h-10 w-10 text-brand/70" />
                <p className="text-sm font-extrabold text-ink">Tu carrito está vacío</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Toca <strong>Añadir</strong> para empezar a sumar precios en dólares o bolívares
                  con la tasa BCV al instante.
                </p>
                <button
                  type="button"
                  onClick={() => addProduct()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-brand/25"
                >
                  <Plus className="h-4 w-4" />
                  <span>Agregar primer producto</span>
                </button>
              </div>
            ) : (
              <section aria-label="Lista de compras" className="space-y-2.5">
                {state.products.map((product) => (
                  <ProductRowCard
                    key={product.id}
                    product={product}
                    exchangeRate={activeRate}
                    currencySymbol={currencySymbol}
                    includeIvaGlobal={state.includeIvaGlobal}
                    autoFocusName={product.id === lastAddedId}
                    onUpdate={updateProduct}
                    onRemove={removeProduct}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => addProduct()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-brand/50 bg-card/40 py-3 text-xs font-extrabold text-brand transition hover:bg-brand-soft active:scale-[0.99]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Añadir otro producto</span>
                </button>
              </section>
            )}
          </>
        )}

        {/* Pestaña Pendientes */}
        {activeTab === 'pending' && (
          <PendingListPanel
            pending={state.pending}
            onAddPending={addPending}
            onRemovePending={removePending}
            onSelectForCart={(item) => setPendingForCart(item)}
          />
        )}
      </main>

      {/* Resumen fijo inferior */}
      <SummaryBar
        totals={totals}
        currencySymbol={currencySymbol}
        includeIvaGlobal={state.includeIvaGlobal}
        showAdSpacer={showAdSpacer}
        onToggleGlobalIva={toggleGlobalIva}
      />

      {/* Espacio de Banner AdMob (se elimina por completo al activar Deluxe $0,99) */}
      <AdBannerSlot
        isDeluxe={state.entitlement.isDeluxe}
        onOpenDeluxe={() => setDeluxeOpen(true)}
      />

      {/* Modales */}
      <CalculatorModal
        open={calcOpen}
        exchangeRate={activeRate}
        currencySymbol={currencySymbol}
        cartTotalForeign={totals.totalForeign}
        onClose={() => setCalcOpen(false)}
      />

      <ReceiptModal
        open={receiptOpen}
        items={state.products}
        exchangeRate={activeRate}
        rateSource={state.rates.activeSource}
        includeIvaGlobal={state.includeIvaGlobal}
        theme={state.theme}
        isDeluxe={state.entitlement.isDeluxe}
        onClose={() => setReceiptOpen(false)}
        onNotify={(msg, type) => pushToast(msg, type)}
        onOpenDeluxe={() => setDeluxeOpen(true)}
      />

      <HistoryModal
        open={historyOpen}
        history={state.history}
        hasCurrentItems={state.products.length > 0}
        onClose={() => setHistoryOpen(false)}
        onSaveCurrent={saveCurrentToHistory}
        onLoadEntry={(entry) => {
          loadFromHistory(entry);
          setActiveTab('cart');
        }}
        onDeleteEntry={deleteHistoryEntry}
        onExportBackup={exportHistoryBackup}
        onImportBackup={importHistoryBackup}
      />

      <UpgradeDeluxeModal
        open={deluxeOpen}
        entitlement={state.entitlement}
        theme={state.theme}
        onClose={() => setDeluxeOpen(false)}
        onBuyDeluxe={handleBuyDeluxe}
        onRestorePurchases={handleRestoreDeluxe}
        onSelectTheme={setTheme}
        onToggleDevPreview={toggleWebDevDeluxePreview}
      />

      <MoveToCartModal
        item={pendingForCart}
        exchangeRate={activeRate}
        currencySymbol={currencySymbol}
        onClose={() => setPendingForCart(null)}
        onConfirm={(payload) => {
          movePendingToCart(payload);
          setActiveTab('cart');
        }}
      />

      <ConfirmModal
        open={confirmClearOpen}
        title="¿Vaciar toda la lista?"
        description={`Se eliminarán ${state.products.length} productos del carrito actual. Podrás deshacer esta acción durante unos segundos si cambias de opinión.`}
        confirmLabel="Sí, vaciar todo"
        onConfirm={clearAllProducts}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}

export default App;
