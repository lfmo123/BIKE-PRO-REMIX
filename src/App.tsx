import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Plus, Menu, ArrowLeft, QrCode, UserCheck, Sun, Moon, WifiOff, RefreshCw, X, CheckCircle, AlertTriangle, Info, BookOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { ActiveParking } from './components/ActiveParking';
import { StoredVehicles } from './components/StoredVehicles';
import { CashBook } from './components/CashBook';
import { FinanceManager } from './components/FinanceManager';
import { CreatePayablePayload, PayPayablePayload } from './components/FinancePayablesTab';
import { UpdateCategoryPayload } from './components/FinanceCategoriesTab';
import { CheckOut } from './components/CheckOut';
import { Conference } from './components/Conference';
import { CustomerCards } from './components/CustomerCards';
import { ShiftControl } from './components/ShiftControl';
import { History } from './components/History';
import { Reports } from './components/Reports';
import { Settings } from './components/Settings';
import { SpotsGrid } from './components/SpotsGrid';
import { Store } from './components/Store';
import { Audit } from './components/Audit';
import { SpotRentals } from './components/SpotRentals';
import { HelpGuide } from './components/HelpGuide';
import { CheckInModal } from './components/CheckInModal';
import { CheckOutModal } from './components/CheckOutModal';
import { ResetAppModal } from './components/ResetAppModal';
import { QrScannerModal } from './components/QrScannerModal';
import { OperatorLoginModal } from './components/OperatorLoginModal';
import {
  ParkedVehicle,
  Pricing,
  LostCard,
  Transaction,
  Product,
  Sale,
  CustomerCard,
  Shift,
  Operator,
  SpotRental,
  VehicleType,
  FinancialAccount,
  FinancialOwner,
  FinancialEntry,
  FinancialPayable,
  FinancialCategory,
  FinancialCategoryScope,
  FinancialCategoryType
} from './types';
import { getLocalDateString } from './lib/dateUtils';
import { parseResponseJson, safeFetchJson } from './lib/apiUtils';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { getDeviceModules, DeviceModulesConfig } from './lib/deviceModules';
import { getOfflineQueue, enqueueOfflineMutation, flushOfflineQueue } from './lib/offlineQueue';
import { getRentalValidity } from './lib/rentalUtils';
import { resolveEffectiveCategories } from './lib/financeUtils';
import { GUIDE_MODULES, GuideLiveContext, GuideModuleId } from './lib/guideCatalog';

const defaultPricing: Pricing = {
  bicycle: 5,
  ebike: 8,
  motorcycle: 12,
  totalSpots: 300,
};

export default function App() {
  const [user, setUser] = useState<{ email: string; displayName: string } | null>({ email: 'admin@admin.com', displayName: 'Administrador' });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [helpModuleId, setHelpModuleId] = useState<GuideModuleId>('finance');
  const [vehicles, setVehicles] = useState<ParkedVehicle[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [customerCards, setCustomerCards] = useState<CustomerCard[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [spotRentals, setSpotRentals] = useState<SpotRental[]>([]);
  const [financialAccounts, setFinancialAccounts] = useState<FinancialAccount[]>([]);
  const [financialOwners, setFinancialOwners] = useState<FinancialOwner[]>([]);
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>([]);
  const [financialPayables, setFinancialPayables] = useState<FinancialPayable[]>([]);
  const [financialCategories, setFinancialCategories] = useState<FinancialCategory[]>([]);
  const activeShift = shifts.find(s => s.status === 'open');
  const [pricing, setPricing] = useState<Pricing>(defaultPricing);
  const [lostCards, setLostCards] = useState<LostCard[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'info' | 'warning' | 'error'; text: string } | null>(null);

  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [isResetAppOpen, setIsResetAppOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isOperatorModalOpen, setIsOperatorModalOpen] = useState(false);
  const [initialCheckInSpot, setInitialCheckInSpot] = useState<string>('');
  const [initialCheckInMeta, setInitialCheckInMeta] = useState<{
    ownerName?: string;
    vehicleType?: VehicleType;
    rentalId?: string;
    identifier?: string;
  }>({});
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [vehicleToCheckOut, setVehicleToCheckOut] = useState<ParkedVehicle | null>(null);
  const [deviceModules, setDeviceModules] = useState<DeviceModulesConfig>(getDeviceModules());

  const [activeOperator, setActiveOperator] = useState<string>(() => {
    try {
      return localStorage.getItem('bikepark_active_operator') || 'Administrador';
    } catch {
      return 'Administrador';
    }
  });

  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bikepark_dark_theme') === 'true';
    } catch {
      return false;
    }
  });

  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(() => getOfflineQueue().length);
  const isSyncingRef = useRef(false);

  const showToast = useCallback((type: 'success' | 'info' | 'warning' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Listen to device module changes
  useEffect(() => {
    const handleModulesChanged = () => {
      setDeviceModules(getDeviceModules());
    };
    window.addEventListener('bikepark_modules_changed', handleModulesChanged);
    return () => {
      window.removeEventListener('bikepark_modules_changed', handleModulesChanged);
    };
  }, []);

  // Strict Dark Mode control: only active when BOTH deviceModules.enableDarkMode AND isDarkTheme are true
  useEffect(() => {
    if (deviceModules.enableDarkMode && isDarkTheme) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [deviceModules.enableDarkMode, isDarkTheme]);

  const toggleDarkTheme = () => {
    const next = !isDarkTheme;
    setIsDarkTheme(next);
    try {
      localStorage.setItem('bikepark_dark_theme', next ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  };

  const handleSelectOperator = (opName: string) => {
    setActiveOperator(opName);
    try {
      localStorage.setItem('bikepark_active_operator', opName);
    } catch {
      // ignore
    }
    showToast('info', `Operador ativo: ${opName}`);
  };

  const warmupRetryRef = useRef<number>(0);

  const fetchOperators = async () => {
    const res = await safeFetchJson<Operator[]>('/api/operators');
    if (res.ok && Array.isArray(res.data)) {
      setOperators(res.data);
    } else if (!res.isHtml) {
      console.warn('Operators fetch:', res.error);
    }
    return res;
  };

  const handleAddOperator = async (name: string, pin?: string) => {
    try {
      const res = await fetch('/api/operators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Date.now().toString(), name, ...(pin ? { pin } : {}) })
      });
      if (res.ok) fetchOperators();
    } catch (e) { console.error('Failed to add operator', e); }
  };

  const handleDeleteOperator = async (id: string) => {
    try {
      const res = await fetch(`/api/operators/${id}`, { method: 'DELETE' });
      if (res.ok) fetchOperators();
    } catch (e) { console.error('Failed to delete operator', e); }
  };

  const fetchTransactions = async () => {
    const res = await safeFetchJson<Transaction[]>('/api/transactions');
    if (res.ok && Array.isArray(res.data)) {
      setTransactions(res.data);
    } else if (!res.isHtml) {
      console.warn('Transactions fetch:', res.error);
    }
    return res;
  };

  const fetchCustomerCards = async () => {
    const res = await safeFetchJson<CustomerCard[]>('/api/customer-cards');
    if (res.ok && Array.isArray(res.data)) {
      setCustomerCards(res.data);
    } else if (!res.isHtml) {
      console.warn('Customer cards fetch:', res.error);
    }
    return res;
  };

  const fetchShifts = async () => {
    const res = await safeFetchJson<Shift[]>('/api/shifts');
    if (res.ok && Array.isArray(res.data)) {
      setShifts(res.data);
    } else if (!res.isHtml) {
      console.warn('Shifts fetch:', res.error);
    }
    return res;
  };

  const fetchLostCards = async () => {
    const res = await safeFetchJson<LostCard[]>('/api/lost-cards');
    if (res.ok && Array.isArray(res.data)) {
      setLostCards(res.data);
    } else if (!res.isHtml) {
      console.warn('Lost cards fetch:', res.error);
    }
    return res;
  };

  const hasLoadedFullVehiclesRef = useRef(false);

  const fetchVehicles = async () => {
    const res = await safeFetchJson<ParkedVehicle[]>('/api/vehicles');
    if (res.ok && Array.isArray(res.data)) {
      hasLoadedFullVehiclesRef.current = true;
      setVehicles(res.data);
      setErrorMsg(null);
    } else if (!res.isHtml && navigator.onLine) {
      setErrorMsg(res.error || 'Erro ao carregar veículos.');
    }
    return res;
  };

  const fetchVehiclesSync = async () => {
    if (!hasLoadedFullVehiclesRef.current) {
      return fetchVehicles();
    }
    const res = await safeFetchJson<ParkedVehicle[]>('/api/vehicles?scope=sync');
    if (res.ok && Array.isArray(res.data)) {
      const syncList = res.data;
      const syncMap = new Map(syncList.map(v => [v.id, v]));
      setVehicles(prev => {
        const merged = prev.filter(
          v => !syncMap.has(v.id) && (v.status === 'completed' || v.id.startsWith('offline_'))
        );
        return [...syncList, ...merged].sort((a, b) => b.checkInTime - a.checkInTime);
      });
      setErrorMsg(null);
    }
    return res;
  };

  const fetchPricing = async () => {
    const res = await safeFetchJson<Pricing>('/api/pricing');
    if (res.ok && res.data) {
      setPricing(res.data);
    } else if (!res.isHtml) {
      console.warn('Pricing fetch:', res.error);
    }
    return res;
  };

  const fetchProducts = async () => {
    const res = await safeFetchJson<Product[]>('/api/products');
    if (res.ok && Array.isArray(res.data)) {
      setProducts(res.data);
    }
    return res;
  };

  const fetchSales = async () => {
    const res = await safeFetchJson<Sale[]>('/api/sales');
    if (res.ok && Array.isArray(res.data)) {
      setSales(res.data);
    }
    return res;
  };

  const fetchSpotRentals = async () => {
    const res = await safeFetchJson<SpotRental[]>('/api/spot-rentals');
    if (res.ok && Array.isArray(res.data)) {
      setSpotRentals(res.data);
    } else if (!res.isHtml) {
      console.warn('Spot rentals fetch:', res.error);
    }
    return res;
  };

  const fetchFinanceBootstrap = async () => {
    const res = await safeFetchJson<{
      accounts: FinancialAccount[];
      owners: FinancialOwner[];
      entries: FinancialEntry[];
      payables: FinancialPayable[];
      categories?: FinancialCategory[];
    }>('/api/finance/bootstrap');
    if (res.ok && res.data) {
      if (Array.isArray(res.data.accounts)) setFinancialAccounts(res.data.accounts);
      if (Array.isArray(res.data.owners)) setFinancialOwners(res.data.owners);
      if (Array.isArray(res.data.entries)) setFinancialEntries(res.data.entries);
      if (Array.isArray(res.data.payables)) setFinancialPayables(res.data.payables);
      if (Array.isArray(res.data.categories)) setFinancialCategories(res.data.categories);
    } else if (!res.isHtml) {
      console.warn('Finance bootstrap fetch:', res.error);
    }
    return res;
  };

  const deviceModulesRef = useRef(deviceModules);
  useEffect(() => {
    deviceModulesRef.current = deviceModules;
  }, [deviceModules]);

  const lastSyncVersionsRef = useRef<Record<string, number> | null>(null);
  const lastVersionCheckAtRef = useRef<number>(0);

  const handleRefreshAll = useCallback(async () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    try {
      const mods = deviceModulesRef.current;
      const tasks: Promise<any>[] = [
        fetchVehicles(),
        fetchPricing(),
        fetchLostCards(),
        fetchTransactions(),
        fetchCustomerCards(),
        fetchShifts(),
        fetchOperators(),
        safeFetchJson<{ versions?: Record<string, number> }>('/api/sync/versions').then(r => {
          if (r.ok && r.data?.versions) {
            lastSyncVersionsRef.current = r.data.versions;
          }
          return r;
        })
      ];

      if (mods.store !== false) {
        tasks.push(fetchProducts(), fetchSales());
      }
      if (mods.enableSpotRentals) {
        tasks.push(fetchSpotRentals());
      }
      if (mods.enableFinanceModule) {
        tasks.push(fetchFinanceBootstrap());
      }

      const results = await Promise.allSettled(tasks);

      const anyHtml = results.some(
        (r) => r.status === 'fulfilled' && (r.value as any)?.isHtml === true
      );

      if (anyHtml) {
        if (warmupRetryRef.current < 4) {
          warmupRetryRef.current += 1;
          setTimeout(() => {
            handleRefreshAll();
          }, 2500);
        } else {
          setErrorMsg('Servidor inicializando ou indisponível no momento. Recarregue em instantes.');
        }
      } else {
        warmupRetryRef.current = 0;
      }
    } catch (e) {
      console.warn('Failed to refresh data', e);
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  // Auto-load optional module data on demand ONLY when toggled on after initial mount
  const prevModuleFlagsRef = useRef({
    finance: deviceModules.enableFinanceModule,
    rentals: deviceModules.enableSpotRentals,
    store: deviceModules.store
  });

  useEffect(() => {
    const prev = prevModuleFlagsRef.current;
    if (!prev.finance && deviceModules.enableFinanceModule) {
      fetchFinanceBootstrap();
    }
    if (!prev.rentals && deviceModules.enableSpotRentals) {
      fetchSpotRentals();
    }
    if (prev.store === false && deviceModules.store !== false) {
      fetchProducts();
      fetchSales();
    }
    prevModuleFlagsRef.current = {
      finance: deviceModules.enableFinanceModule,
      rentals: deviceModules.enableSpotRentals,
      store: deviceModules.store
    };
  }, [deviceModules.enableFinanceModule, deviceModules.enableSpotRentals, deviceModules.store]);

  // Zero-read version-gated background sync:
  // Checks /api/sync/versions (0 Firestore reads) and ONLY fetches collections whose version changed!
  const silentSync = useCallback(async (forceCheck = false) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (isSyncingRef.current) return;

    const now = Date.now();
    if (!forceCheck && now - lastVersionCheckAtRef.current < 10000) return;
    lastVersionCheckAtRef.current = now;

    isSyncingRef.current = true;
    try {
      const verRes = await safeFetchJson<{ versions?: Record<string, number> }>('/api/sync/versions');
      if (!verRes.ok || !verRes.data?.versions) return;

      const remote = verRes.data.versions;
      const prev = lastSyncVersionsRef.current;
      if (!prev) {
        lastSyncVersionsRef.current = remote;
        return;
      }

      const mods = deviceModulesRef.current;
      const tasks: Promise<any>[] = [];

      if (remote.vehicles !== prev.vehicles) tasks.push(fetchVehiclesSync());
      if (remote.pricing !== prev.pricing) tasks.push(fetchPricing());
      if (remote.lostCards !== prev.lostCards) tasks.push(fetchLostCards());
      if (remote.customerCards !== prev.customerCards) tasks.push(fetchCustomerCards());
      if (remote.shifts !== prev.shifts) tasks.push(fetchShifts());
      if (remote.operators !== prev.operators) tasks.push(fetchOperators());
      if (remote.transactions !== prev.transactions) tasks.push(fetchTransactions());
      if (mods.store !== false && remote.products !== prev.products) tasks.push(fetchProducts());
      if (mods.store !== false && remote.sales !== prev.sales) tasks.push(fetchSales());
      if (mods.enableSpotRentals && remote.spotRentals !== prev.spotRentals) tasks.push(fetchSpotRentals());
      if (mods.enableFinanceModule && remote.finance !== prev.finance) tasks.push(fetchFinanceBootstrap());

      lastSyncVersionsRef.current = remote;

      if (tasks.length > 0) {
        await Promise.allSettled(tasks);
      }
    } catch (e) {
      console.warn('Background sync error:', e);
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  const runOfflineFlush = useCallback(async () => {
    if (!deviceModules.enableOfflineQueue) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (getOfflineQueue().length === 0) return;

    const result = await flushOfflineQueue();
    setOfflineQueueCount(getOfflineQueue().length);
    if (result.synced > 0) {
      showToast('success', `${result.synced} lançamento(s) offline sincronizado(s) com o servidor.`);
      await handleRefreshAll();
    }
    if (result.conflicts.length > 0) {
      showToast('warning', `Conflito na sincronização: ${result.conflicts[0]}`);
      await handleRefreshAll();
    }
  }, [deviceModules.enableOfflineQueue, handleRefreshAll, showToast]);

  // Initial load + Auto Backup + Version-Gated Multi-Device Sync (0 Firestore reads when idle)
  useEffect(() => {
    handleRefreshAll();

    const syncInterval = setInterval(() => {
      silentSync(true);
    }, 30000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        silentSync(false);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    // Auto backup local check
    let interactionBackupDone = false;

    const performAutoBackup = async (reason = 'timer') => {
      let isEnabled = localStorage.getItem('autoBackupEnabled');
      if (isEnabled === null) {
        isEnabled = Capacitor.isNativePlatform() ? 'true' : 'false';
        localStorage.setItem('autoBackupEnabled', isEnabled);
      }
      if (isEnabled !== 'true') return;

      const lastBackupTime = parseInt(localStorage.getItem('lastAutoBackupTimestamp') || '0', 10);
      const now = Date.now();
      const TWELVE_HOURS = 12 * 60 * 60 * 1000;
      const shouldBackup = (now - lastBackupTime >= TWELVE_HOURS);

      if (shouldBackup) {
        try {
          console.log(`Executando backup automático local (${reason})...`);
          const res = await fetch('/api/backup/export');
          const parsed = await parseResponseJson(res, 'Erro ao exportar backup');
          if (parsed.ok && parsed.data) {
            const backupData = parsed.data;
            const dateStr = getLocalDateString();
            const timeStr = new Date().toLocaleTimeString('pt-BR').replace(/:/g, '-');
            const fileName = `bikepark_backup_auto_${dateStr}_${timeStr}.json`;
            const jsonString = JSON.stringify(backupData, null, 2);

            if (Capacitor.isNativePlatform()) {
              try {
                const permissions = await Filesystem.checkPermissions();
                if (permissions.publicStorage !== 'granted') {
                  await Filesystem.requestPermissions();
                }
                await Filesystem.writeFile({
                  path: fileName,
                  data: jsonString,
                  directory: Directory.Documents,
                  encoding: Encoding.UTF8
                });
              } catch (err) {
                console.error('Erro ao salvar no capacitor', err);
              }
            } else {
              const blob = new Blob([jsonString], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const downloadAnchorNode = document.createElement('a');
              downloadAnchorNode.style.display = 'none';
              downloadAnchorNode.setAttribute('href', url);
              downloadAnchorNode.setAttribute('download', fileName);
              document.body.appendChild(downloadAnchorNode);
              downloadAnchorNode.click();
              setTimeout(() => {
                document.body.removeChild(downloadAnchorNode);
                URL.revokeObjectURL(url);
              }, 100);
            }
            localStorage.setItem('lastAutoBackupTimestamp', now.toString());
          }
        } catch (e) { console.warn('Auto backup skipped:', e); }
      }
    };

    setTimeout(() => {
      if (!interactionBackupDone) {
        interactionBackupDone = true;
        performAutoBackup('startup');
      }
    }, 1500);

    const onFirstInteraction = () => {
      if (!interactionBackupDone) {
        interactionBackupDone = true;
        document.removeEventListener('click', onFirstInteraction);
        document.removeEventListener('touchstart', onFirstInteraction);
        if (!Capacitor.isNativePlatform()) {
          performAutoBackup('startup');
        }
      }
    };

    document.addEventListener('click', onFirstInteraction);
    document.addEventListener('touchstart', onFirstInteraction);

    const backupTimer = setInterval(() => performAutoBackup('timer'), 60 * 1000);

    return () => {
      clearInterval(syncInterval);
      clearInterval(backupTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      document.removeEventListener('click', onFirstInteraction);
      document.removeEventListener('touchstart', onFirstInteraction);
    };
  }, [handleRefreshAll, silentSync]);

  // Online / Offline listeners & offline queue flushing
  useEffect(() => {
    const updateQueueCount = () => setOfflineQueueCount(getOfflineQueue().length);
    const handleOnline = () => {
      setIsOnline(true);
      setErrorMsg(null);
      runOfflineFlush();
      silentSync();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('bikepark_offline_queue_changed', updateQueueCount);

    // Flush if queue already has pending items on startup/enable
    runOfflineFlush();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('bikepark_offline_queue_changed', updateQueueCount);
    };
  }, [runOfflineFlush, silentSync]);

  // Global keyboard shortcuts when enableKeyboardShortcuts is active
  useEffect(() => {
    if (!deviceModules.enableKeyboardShortcuts) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        if (deviceModules.canCheckIn !== false) {
          e.preventDefault();
          setIsCheckInOpen(true);
        }
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (deviceModules.enableQrTicketScanner) {
          setIsScannerOpen(true);
        } else {
          setActiveTab('active');
        }
      } else if (e.key === 'Escape') {
        if (vehicleToCheckOut) setVehicleToCheckOut(null);
        else if (isCheckInOpen) setIsCheckInOpen(false);
        else if (isScannerOpen) setIsScannerOpen(false);
        else if (isOperatorModalOpen) setIsOperatorModalOpen(false);
        else if (isResetAppOpen) setIsResetAppOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    deviceModules.enableKeyboardShortcuts,
    deviceModules.canCheckIn,
    deviceModules.enableQrTicketScanner,
    vehicleToCheckOut,
    isCheckInOpen,
    isScannerOpen,
    isOperatorModalOpen,
    isResetAppOpen,
  ]);

  const handleResetApp = async () => {
    try {
      const res = await fetch('/api/system/reset', { method: 'DELETE' });
      const parsed = await parseResponseJson(res, 'Erro ao zerar aplicativo.');
      if (parsed.ok) {
        setVehicles([]);
        setTransactions([]);
        setLostCards([]);
        setIsResetAppOpen(false);
        setErrorMsg(null);
        showToast('success', 'Aplicativo zerado com sucesso.');
      } else {
        setErrorMsg(parsed.error || 'Erro ao zerar aplicativo.');
      }
    } catch (e) {
      console.error('Failed to reset app', e);
      setErrorMsg('Falha ao zerar aplicativo.');
    }
  };

  const handleAddTransaction = async (transaction: Omit<Transaction, 'id'>) => {
    const payload: Omit<Transaction, 'id'> = {
      ...transaction,
      operator: transaction.operator || (deviceModules.enableOperatorLogin ? activeOperator : activeShift?.operatorName)
    };

    if (deviceModules.enableOfflineQueue && !navigator.onLine) {
      enqueueOfflineMutation({
        method: 'POST',
        url: '/api/transactions',
        body: payload,
        description: `Lançamento (${payload.description})`,
      });
      const localTx: Transaction = { ...payload, id: `offline_${Date.now()}` };
      setTransactions(prev => [localTx, ...prev].sort((a, b) => b.date - a.date));
      showToast('info', 'Sem internet: lançamento salvo na fila offline.');
      return;
    }

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<Transaction>(res, 'Erro ao salvar lançamento');
      if (parsed.ok && parsed.data?.id) {
        setTransactions(prev => [parsed.data!, ...prev].sort((a, b) => b.date - a.date));
      }
    } catch (e) {
      console.error('Failed to add transaction', e);
      if (deviceModules.enableOfflineQueue) {
        enqueueOfflineMutation({
          method: 'POST',
          url: '/api/transactions',
          body: payload,
          description: `Lançamento (${payload.description})`,
        });
        const localTx: Transaction = { ...payload, id: `offline_${Date.now()}` };
        setTransactions(prev => [localTx, ...prev].sort((a, b) => b.date - a.date));
        showToast('info', 'Falha de rede: lançamento salvo na fila offline.');
      }
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setTransactions(prev => prev.filter(t => t.id !== id));
        showToast('success', 'Lançamento excluído.');
      } else {
        showToast('error', 'Erro ao excluir lançamento.');
      }
    } catch (e) {
      console.error('Failed to delete transaction', e);
      showToast('error', 'Falha de comunicação ao excluir lançamento.');
    }
  };

  const handleUpdateTransaction = async (id: string, data: Partial<Transaction>) => {
    const editor = deviceModules.enableOperatorLogin ? activeOperator : activeShift?.operatorName || 'Admin';
    const payload: Partial<Transaction> = {
      ...data,
      editedAt: Date.now(),
      editedBy: editor
    };
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<Transaction>(res, 'Erro ao atualizar lançamento');
      if (parsed.ok && parsed.data) {
        setTransactions(prev =>
          prev.map(t => (t.id === id ? { ...t, ...parsed.data } : t)).sort((a, b) => b.date - a.date)
        );
        showToast('success', 'Lançamento atualizado com sucesso!');
      } else {
        showToast('error', parsed.error || 'Erro ao atualizar lançamento.');
      }
    } catch (e) {
      console.error('Failed to update transaction', e);
      showToast('error', 'Falha de comunicação ao atualizar lançamento.');
    }
  };

  const handlePayFiado = async (vehicleId: string, paymentMethod: string, amount: number, observation?: string, discount?: number) => {
    try {
      const operator = deviceModules.enableOperatorLogin ? activeOperator : activeShift?.operatorName;
      const res = await fetch(`/api/vehicles/${vehicleId}/pay-fiado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod, amount, discount: discount || 0, observation, operator })
      });
      if (res.ok) {
        fetchVehiclesSync();
        fetchTransactions();
        showToast('success', 'Baixa de fiado registrada com sucesso!');
      } else {
        showToast('error', 'Erro ao realizar baixa do fiado.');
      }
    } catch (error) {
      console.error('Error paying fiado', error);
      showToast('error', 'Falha de comunicação ao registrar baixa de fiado.');
    }
  };

  const handlePayFiadoTransaction = async (transactionId: string, paymentMethod: string, amount: number, observation?: string, discount?: number) => {
    try {
      const operator = deviceModules.enableOperatorLogin ? activeOperator : activeShift?.operatorName;
      const res = await fetch(`/api/transactions/${transactionId}/pay-fiado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod, amount, discount: discount || 0, observation, operator })
      });
      if (res.ok) {
        await Promise.all([fetchTransactions(), fetchCustomerCards()]);
        showToast('success', 'Baixa de fiado do cartão registrada com sucesso!');
      } else {
        showToast('error', 'Erro ao realizar baixa do fiado do cartão.');
      }
    } catch (error) {
      console.error('Error paying card fiado', error);
      showToast('error', 'Falha de comunicação ao registrar baixa de fiado.');
    }
  };

  const handleAddCard = async (card: Omit<CustomerCard, 'id'>) => {
    try {
      const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
      const res = await fetch('/api/customer-cards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...card, id }) });
      if (res.ok) fetchCustomerCards();
    } catch (error) { console.error(error); }
  };

  const handleUpdateCard = async (id: string, card: Partial<CustomerCard>) => {
    try {
      const res = await fetch(`/api/customer-cards/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(card) });
      if (res.ok) fetchCustomerCards();
    } catch (error) { console.error(error); }
  };

  const handleDeleteCard = async (id: string) => {
    try {
      const res = await fetch(`/api/customer-cards/${id}`, { method: 'DELETE' });
      if (res.ok) fetchCustomerCards();
    } catch (error) { console.error(error); }
  };

  const handleAddSpotRental = async (rental: Omit<SpotRental, 'id' | 'createdAt' | 'status'>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/spot-rentals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rental),
      });
      const parsed = await parseResponseJson(res, 'Erro ao criar aluguel de vaga.');
      if (parsed.ok) {
        await Promise.all([fetchSpotRentals(), fetchTransactions()]);
        showToast('success', 'Aluguel de vaga registrado com sucesso!');
        return { ok: true };
      }
      return { ok: false, error: parsed.error || 'Erro ao criar aluguel.' };
    } catch (error) {
      console.error('Failed to add spot rental', error);
      return { ok: false, error: 'Falha de conexão com o servidor.' };
    }
  };

  const handleUpdateSpotRental = async (id: string, updates: Partial<SpotRental>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/spot-rentals/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const parsed = await parseResponseJson(res, 'Erro ao atualizar aluguel.');
      if (parsed.ok) {
        await fetchSpotRentals();
        showToast('success', 'Contrato atualizado com sucesso!');
        return { ok: true };
      }
      return { ok: false, error: parsed.error || 'Erro ao atualizar contrato.' };
    } catch (error) {
      console.error('Failed to update spot rental', error);
      return { ok: false, error: 'Falha de conexão com o servidor.' };
    }
  };

  const handleRenewSpotRental = async (
    id: string,
    payload: {
      startDate: string;
      endDate: string;
      price: number;
      paymentMethod: 'cash' | 'machine' | 'pix' | 'fiado';
      operatorName?: string;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/spot-rentals/${id}/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const parsed = await parseResponseJson(res, 'Erro ao renovar aluguel.');
      if (parsed.ok) {
        await Promise.all([fetchSpotRentals(), fetchTransactions()]);
        showToast('success', 'Aluguel renovado e contabilizado no caixa!');
        return { ok: true };
      }
      return { ok: false, error: parsed.error || 'Erro ao renovar aluguel.' };
    } catch (error) {
      console.error('Failed to renew spot rental', error);
      return { ok: false, error: 'Falha de conexão com o servidor.' };
    }
  };

  const handleDeleteSpotRental = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/spot-rentals/${id}`, { method: 'DELETE' });
      const parsed = await parseResponseJson(res, 'Erro ao excluir contrato.');
      if (parsed.ok) {
        await fetchSpotRentals();
        showToast('success', 'Contrato excluído.');
        return { ok: true };
      }
      return { ok: false, error: parsed.error || 'Erro ao excluir contrato.' };
    } catch (error) {
      console.error('Failed to delete spot rental', error);
      return { ok: false, error: 'Falha de conexão com o servidor.' };
    }
  };

  // --- Financial Management Handlers ---
  const handleAddFinancialAccount = async (payload: Omit<FinancialAccount, 'id' | 'createdAt'>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/finance/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialAccount>(res, 'Erro ao criar conta.');
      if (parsed.ok && parsed.data) {
        setFinancialAccounts(prev => [...prev, parsed.data!]);
        showToast('success', 'Conta cadastrada com sucesso!');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao criar conta.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao criar conta.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleUpdateFinancialAccount = async (id: string, payload: Partial<FinancialAccount>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/accounts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialAccount>(res, 'Erro ao atualizar conta.');
      if (parsed.ok && parsed.data) {
        setFinancialAccounts(prev => prev.map(a => (a.id === id ? { ...a, ...parsed.data } : a)));
        showToast('success', 'Conta atualizada.');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao atualizar conta.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao atualizar conta.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleDeleteFinancialAccount = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/accounts/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setFinancialAccounts(prev => prev.filter(a => a.id !== id));
        showToast('success', 'Conta excluída.');
        return { ok: true };
      }
      showToast('error', 'Erro ao excluir conta.');
      return { ok: false, error: 'Erro ao excluir conta.' };
    } catch {
      showToast('error', 'Falha de conexão ao excluir conta.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleAddFinancialOwner = async (payload: Omit<FinancialOwner, 'id' | 'createdAt'>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/finance/owners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialOwner>(res, 'Erro ao cadastrar titular.');
      if (parsed.ok && parsed.data) {
        setFinancialOwners(prev => [...prev, parsed.data!]);
        showToast('success', 'Titular cadastrado!');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao cadastrar titular.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao cadastrar titular.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleUpdateFinancialOwner = async (id: string, payload: Partial<FinancialOwner>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/owners/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialOwner>(res, 'Erro ao atualizar titular.');
      if (parsed.ok && parsed.data) {
        setFinancialOwners(prev => prev.map(o => (o.id === id ? { ...o, ...parsed.data } : o)));
        showToast('success', 'Titular atualizado.');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao atualizar titular.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao atualizar titular.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleDeleteFinancialOwner = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/owners/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setFinancialOwners(prev => prev.filter(o => o.id !== id));
        showToast('success', 'Titular excluído.');
        return { ok: true };
      }
      showToast('error', 'Erro ao excluir titular.');
      return { ok: false, error: 'Erro ao excluir titular.' };
    } catch {
      showToast('error', 'Falha de conexão ao excluir titular.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleAddFinancialEntry = async (payload: Omit<FinancialEntry, 'id'>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/finance/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialEntry>(res, 'Erro ao salvar lançamento.');
      if (parsed.ok && parsed.data) {
        setFinancialEntries(prev => [parsed.data!, ...prev].sort((a, b) => b.date - a.date));
        showToast('success', 'Lançamento financeiro registrado!');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao salvar lançamento.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao salvar lançamento.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleUpdateFinancialEntry = async (id: string, payload: Partial<FinancialEntry>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/entries/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialEntry>(res, 'Erro ao atualizar lançamento.');
      if (parsed.ok && parsed.data) {
        setFinancialEntries(prev =>
          prev.map(e => (e.id === id ? { ...e, ...parsed.data } : e)).sort((a, b) => b.date - a.date)
        );
        showToast('success', 'Lançamento atualizado.');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao atualizar lançamento.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao atualizar lançamento.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleDeleteFinancialEntry = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/entries/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setFinancialEntries(prev => prev.filter(e => e.id !== id));
        showToast('success', 'Lançamento excluído.');
        return { ok: true };
      }
      showToast('error', 'Erro ao excluir lançamento.');
      return { ok: false, error: 'Erro ao excluir lançamento.' };
    } catch {
      showToast('error', 'Falha de conexão ao excluir lançamento.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleAddFinancialPayable = async (payload: CreatePayablePayload): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/finance/payables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<{ created: FinancialPayable[] }>(res, 'Erro ao cadastrar conta a pagar.');
      if (parsed.ok && parsed.data?.created) {
        setFinancialPayables(prev =>
          [...prev, ...parsed.data!.created].sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
        );
        const count = parsed.data.created.length;
        showToast('success', count > 1 ? `${count} parcelas agendadas com sucesso!` : 'Conta a pagar agendada!');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao agendar conta.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao agendar conta.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleUpdateFinancialPayable = async (id: string, payload: Partial<FinancialPayable>): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/payables/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialPayable>(res, 'Erro ao atualizar conta.');
      if (parsed.ok && parsed.data) {
        setFinancialPayables(prev =>
          prev
            .map(p => (p.id === id ? { ...p, ...parsed.data } : p))
            .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
        );
        showToast('success', 'Conta atualizada.');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao atualizar conta.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao atualizar conta.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handlePayFinancialPayable = async (id: string, payload: PayPayablePayload): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/payables/${id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<{
        payable: FinancialPayable;
        entry: FinancialEntry;
        nextRecurringPayable: FinancialPayable | null;
      }>(res, 'Erro ao dar baixa na conta.');
      if (parsed.ok && parsed.data) {
        const { payable, entry, nextRecurringPayable } = parsed.data;
        setFinancialPayables(prev => {
          const updated = prev.map(p => (p.id === id ? { ...p, ...payable } : p));
          if (nextRecurringPayable) updated.push(nextRecurringPayable);
          return updated.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
        });
        if (entry) {
          setFinancialEntries(prev => [entry, ...prev].sort((a, b) => b.date - a.date));
        }
        showToast(
          'success',
          nextRecurringPayable
            ? 'Conta paga! Próximo vencimento mensal gerado automaticamente.'
            : 'Pagamento registrado e debitado da conta!'
        );
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao dar baixa na conta.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao registrar pagamento.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleDeleteFinancialPayable = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/payables/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setFinancialPayables(prev => prev.filter(p => p.id !== id));
        showToast('success', 'Conta excluída.');
        return { ok: true };
      }
      showToast('error', 'Erro ao excluir conta.');
      return { ok: false, error: 'Erro ao excluir conta.' };
    } catch {
      showToast('error', 'Falha de conexão ao excluir conta.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleAddFinancialCategory = async (payload: {
    name: string;
    type: FinancialCategoryType;
    scope: FinancialCategoryScope;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/finance/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<FinancialCategory>(res, 'Erro ao criar categoria.');
      if (parsed.ok && parsed.data) {
        const created = parsed.data;
        setFinancialCategories(prev => [...prev.filter(c => c.id !== created.id), created]);
        showToast('success', 'Categoria cadastrada com sucesso!');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao criar categoria.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao criar categoria.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleUpdateFinancialCategory = async (
    id: string,
    payload: UpdateCategoryPayload
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/categories/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson<{
        category: FinancialCategory;
        renamedEntriesCount?: number;
        renamedPayablesCount?: number;
      }>(res, 'Erro ao atualizar categoria.');
      if (parsed.ok && parsed.data?.category) {
        const updated = parsed.data.category;
        const renamedTotal =
          (parsed.data.renamedEntriesCount || 0) + (parsed.data.renamedPayablesCount || 0);
        setFinancialCategories(prev => {
          const exists = prev.some(c => c.id === updated.id);
          return exists
            ? prev.map(c => (c.id === updated.id ? { ...c, ...updated } : c))
            : [...prev, updated];
        });
        if (renamedTotal > 0) {
          await fetchFinanceBootstrap();
          showToast(
            'success',
            `Categoria atualizada (${renamedTotal} ${renamedTotal === 1 ? 'registro atualizado' : 'registros atualizados'}).`
          );
        } else {
          showToast('success', 'Categoria atualizada!');
        }
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao atualizar categoria.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao atualizar categoria.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleDeleteFinancialCategory = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/finance/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const parsed = await parseResponseJson<{
        success: boolean;
        tombstone?: FinancialCategory;
      }>(res, 'Erro ao excluir categoria.');
      if (parsed.ok) {
        const tombstone = parsed.data?.tombstone;
        if (tombstone) {
          setFinancialCategories(prev => {
            const exists = prev.some(c => c.id === tombstone.id);
            return exists
              ? prev.map(c => (c.id === tombstone.id ? tombstone : c))
              : [...prev, tombstone];
          });
        } else {
          setFinancialCategories(prev => prev.filter(c => c.id !== id));
        }
        showToast('success', 'Categoria apagada.');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao excluir categoria.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao excluir categoria.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleRestoreDefaultFinancialCategories = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/finance/categories/restore-defaults', {
        method: 'POST'
      });
      const parsed = await parseResponseJson<{
        success: boolean;
        categories: FinancialCategory[];
      }>(res, 'Erro ao restaurar categorias padrão.');
      if (parsed.ok && Array.isArray(parsed.data?.categories)) {
        setFinancialCategories(parsed.data.categories);
        showToast('success', 'Categorias padrão restauradas!');
        return { ok: true };
      }
      showToast('error', parsed.error || 'Erro ao restaurar categorias padrão.');
      return { ok: false, error: parsed.error };
    } catch {
      showToast('error', 'Falha de conexão ao restaurar categorias padrão.');
      return { ok: false, error: 'Falha de conexão.' };
    }
  };

  const handleOpenShift = async (operatorName: string, initialChange: number, startTime?: number) => {
    try {
      const newShift: Omit<Shift, 'id'> = { operatorName, initialChange, startTime: startTime || Date.now(), status: 'open' };
      const res = await fetch('/api/shifts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...newShift, id: Date.now().toString() }) });
      if (res.ok) fetchShifts();
    } catch (error) { console.error(error); }
  };

  const handleCloseShift = async (shift: Shift) => {
    try {
      const res = await fetch(`/api/shifts/${shift.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(shift) });
      if (res.ok) fetchShifts();
    } catch (error) { console.error(error); }
  };

  const handleAddProduct = async (product: Omit<Product, 'id'>) => {
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product)
    });
    if (res.ok) fetchProducts();
  };

  const handleUpdateProduct = async (product: Product) => {
    const res = await fetch(`/api/products/${product.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product)
    });
    if (res.ok) fetchProducts();
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    if (res.ok) fetchProducts();
  };

  const handleAddSale = async (sale: Omit<Sale, 'id'>) => {
    const payload = {
      ...sale,
      operatorName: sale.operatorName || (deviceModules.enableOperatorLogin ? activeOperator : undefined),
    };
    const res = await fetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      fetchProducts();
      fetchSales();
      fetchTransactions();
      showToast('success', 'Venda realizada com sucesso!');
    } else {
      showToast('error', 'Erro ao registrar venda.');
    }
  };

  const handleCheckIn = async (newVehicle: Omit<ParkedVehicle, 'id' | 'status'>) => {
    const payload: Omit<ParkedVehicle, 'id' | 'status'> = {
      ...newVehicle,
      operatorName: newVehicle.operatorName || (deviceModules.enableOperatorLogin ? activeOperator : undefined),
    };

    if (deviceModules.enableOfflineQueue && !navigator.onLine) {
      enqueueOfflineMutation({
        method: 'POST',
        url: '/api/vehicles',
        body: payload,
        description: `Entrada Cartão ${payload.cardNumber}`,
      });
      const optimistic: ParkedVehicle = { ...payload, id: `offline_${Date.now()}`, status: 'active' };
      setVehicles(prev => [optimistic, ...prev]);
      setIsCheckInOpen(false);
      showToast('info', `Sem internet: entrada do cartão ${payload.cardNumber} salva na fila offline.`);
      return { success: true, vehicle: optimistic };
    }

    try {
      const res = await fetch('/api/vehicles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson(res, 'Erro ao registrar entrada');
      if (parsed.ok) {
        fetchVehiclesSync();
        fetchLostCards();
        setIsCheckInOpen(false);
        return { success: true, vehicle: parsed.data };
      } else {
        return { success: false, error: parsed.error || 'Erro ao registrar entrada' };
      }
    } catch (error) {
      console.error('Error during checkin', error);
      if (deviceModules.enableOfflineQueue) {
        enqueueOfflineMutation({
          method: 'POST',
          url: '/api/vehicles',
          body: payload,
          description: `Entrada Cartão ${payload.cardNumber}`,
        });
        const optimistic: ParkedVehicle = { ...payload, id: `offline_${Date.now()}`, status: 'active' };
        setVehicles(prev => [optimistic, ...prev]);
        setIsCheckInOpen(false);
        showToast('info', `Falha de rede: entrada do cartão ${payload.cardNumber} salva na fila offline.`);
        return { success: true, vehicle: optimistic };
      }
      return { success: false, error: 'Erro de conexão com o servidor' };
    }
  };

  const handleCheckInBulk = async (newVehicles: Omit<ParkedVehicle, 'id' | 'status'>[]) => {
    try {
      let successCount = 0;
      for (const vehicle of newVehicles) {
        const payload = {
          ...vehicle,
          operatorName: vehicle.operatorName || (deviceModules.enableOperatorLogin ? activeOperator : undefined),
        };
        const res = await fetch('/api/vehicles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) successCount++;
      }
      fetchVehiclesSync();
      fetchLostCards();
      setIsCheckInOpen(false);
      return { success: true, count: successCount };
    } catch (error) {
      console.error('Error during bulk checkin', error);
      return { success: false, error: 'Erro de conexão com o servidor' };
    }
  };

  const handleCheckOut = async (
    vehicleId: string,
    price: number,
    paymentMethod: 'card' | 'cash' | 'postpaid_card' | 'fiado' | 'machine' | 'pix' | 'rental',
    customerCardId?: string,
    checkInTime?: number,
    checkOutTime?: number,
    rentalId?: string
  ) => {
    const payload = {
      price,
      paymentMethod,
      customerCardId,
      checkInTime,
      checkOutTime,
      checkOutOperatorName: deviceModules.enableOperatorLogin ? activeOperator : undefined,
      ...(rentalId ? { rentalId } : {}),
    };

    if (deviceModules.enableOfflineQueue && !navigator.onLine) {
      enqueueOfflineMutation({
        method: 'PUT',
        url: `/api/vehicles/${vehicleId}/checkout`,
        body: payload,
        description: `Saída Veículo #${vehicleId.slice(-4)}`,
      });
      setVehicles(prev =>
        prev.map(v =>
          v.id === vehicleId
            ? { ...v, status: 'completed', price, paymentMethod, checkOutTime: checkOutTime || Date.now(), ...(rentalId ? { rentalId } : {}) }
            : v
        )
      );
      setVehicleToCheckOut(null);
      showToast('info', 'Sem internet: saída salva na fila offline para sincronizar.');
      return;
    }

    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/checkout`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const parsed = await parseResponseJson(res, 'Erro ao registrar checkout');
      if (parsed.ok) {
        fetchVehiclesSync();
        fetchLostCards();
        fetchCustomerCards();
        setVehicleToCheckOut(null);
        showToast('success', 'Saída finalizada com sucesso!');
      } else {
        showToast('error', `Erro ao registrar saída: ${parsed.error}`);
        fetchVehiclesSync();
      }
    } catch (error) {
      console.error('Error during checkout', error);
      if (deviceModules.enableOfflineQueue) {
        enqueueOfflineMutation({
          method: 'PUT',
          url: `/api/vehicles/${vehicleId}/checkout`,
          body: payload,
          description: `Saída Veículo #${vehicleId.slice(-4)}`,
        });
        setVehicles(prev =>
          prev.map(v =>
            v.id === vehicleId
              ? { ...v, status: 'completed', price, paymentMethod, checkOutTime: checkOutTime || Date.now(), ...(rentalId ? { rentalId } : {}) }
              : v
          )
        );
        setVehicleToCheckOut(null);
        showToast('info', 'Falha de rede: saída salva na fila offline.');
      } else {
        showToast('error', 'Erro ao registrar checkout');
      }
    }
  };

  const handleRevertCheckout = async (vehicleId: string) => {
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/revert-checkout`, { method: 'PUT' });
      if (res.ok) {
        fetchVehiclesSync();
        showToast('success', 'Saída revertida com sucesso.');
      } else {
        showToast('error', 'Erro ao estornar saída.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRevertCheckin = async (vehicleId: string) => {
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/revert-checkin`, { method: 'DELETE' });
      if (res.ok) {
        fetchVehiclesSync();
        showToast('success', 'Entrada cancelada com sucesso.');
      } else {
        showToast('error', 'Erro ao estornar entrada.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleReportLostCard = async (vehicleId: string, lostCardName: string, lostCardPhone: string) => {
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/lost`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lostCardName, lostCardPhone })
      });
      const parsed = await parseResponseJson(res, 'Erro ao registrar cartão perdido');
      if (parsed.ok) {
        fetchVehiclesSync();
        fetchLostCards();
        showToast('success', 'Cartão perdido registrado.');
      } else {
        showToast('error', 'Erro ao registrar cartão perdido: ' + parsed.error);
      }
    } catch (error) {
      console.error('Failed to report lost card', error);
      showToast('error', 'Erro inesperado ao registrar cartão perdido.');
    }
  };

  const handleSavePricing = async (newPricing: Pricing) => {
    try {
      const res = await fetch('/api/pricing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPricing)
      });
      if (res.ok) {
        fetchPricing();
      }
    } catch (error) {
      console.error('Error updating pricing', error);
    }
  };

  const handleLogout = () => {
    setUser(null);
  };

  const openHelpForTab = useCallback((tabId?: string) => {
    const candidate = tabId || activeTab;
    const mapped = candidate === 'checkout' ? 'active' : candidate;
    const matched = GUIDE_MODULES.find(m => m.id === mapped);
    setHelpModuleId(matched ? matched.id : 'finance');
    setActiveTab('help');
  }, [activeTab]);

  const guideLiveContext: GuideLiveContext = useMemo(() => {
    const todayStr = getLocalDateString();
    const effectiveCats = resolveEffectiveCategories(financialCategories);
    const customCatNames = effectiveCats.filter(c => !c.id.startsWith('def_')).map(c => c.name);
    const pendingPayables = financialPayables.filter(p => p.status !== 'paid');
    const overduePayables = pendingPayables.filter(p => String(p.dueDate || '') < todayStr);
    const activeRentals = spotRentals.filter(r => r.status === 'active');
    const lowStockProducts = products.filter(p => (p.stock ?? 0) <= 5);

    return {
      deviceConfig: deviceModules,
      pricing,
      activeVehiclesCount: vehicles.filter(v => v.status === 'active').length,
      storedVehiclesCount: vehicles.filter(v => v.status === 'stored').length,
      completedVehiclesCount: vehicles.filter(v => v.status === 'completed').length,
      customerCardsCount: customerCards.length,
      activeRentalsCount: activeRentals.length,
      productsCount: products.length,
      lowStockProductsCount: lowStockProducts.length,
      openShiftOperator: activeShift?.operatorName,
      shiftsCount: shifts.length,
      transactionsCount: transactions.length,
      operatorsCount: operators.length,
      financialAccounts: financialAccounts.map(a => ({
        id: a.id,
        name: a.name,
        scope: a.scope,
        type: a.type
      })),
      financialOwners: financialOwners.map(o => ({
        id: o.id,
        name: o.name,
        relation: o.relation
      })),
      financialEntriesCount: financialEntries.length,
      financialPayablesCount: financialPayables.length,
      pendingPayablesCount: pendingPayables.length,
      overduePayablesCount: overduePayables.length,
      effectiveCategoriesCount: effectiveCats.length,
      customCategoriesNames: customCatNames
    };
  }, [
    deviceModules,
    pricing,
    vehicles,
    customerCards,
    spotRentals,
    products,
    activeShift,
    shifts,
    transactions,
    operators,
    financialAccounts,
    financialOwners,
    financialEntries,
    financialPayables,
    financialCategories
  ]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <button
          className="px-4 py-2 bg-emerald-500 rounded text-white font-bold"
          onClick={() => setUser({ email: 'admin@admin.com', displayName: 'Admin' })}
        >
          Entrar Localmente
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-900 font-sans text-slate-900 dark:text-slate-100 overflow-hidden transition-colors">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
        user={user as any}
        isOpen={isMobileMenuOpen}
        setIsOpen={setIsMobileMenuOpen}
        modules={deviceModules}
      />

      <main className="flex-1 flex flex-col relative overflow-hidden w-full">
        {/* Top Header */}
        <header className="h-20 bg-white dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between px-4 lg:px-8 shrink-0 print:hidden">
          <div className="flex items-center">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="p-2 mr-2 -ml-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg lg:hidden"
            >
              <Menu className="w-6 h-6" />
            </button>

            {activeTab !== 'dashboard' && (
              <button
                onClick={() => setActiveTab('dashboard')}
                className="p-2 mr-3 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center transition-colors border border-slate-200 dark:border-slate-700 lg:-ml-2 bg-white dark:bg-slate-900 shadow-sm"
                title="Voltar ao Início"
              >
                <ArrowLeft className="w-5 h-5 sm:mr-1" />
                <span className="font-medium hidden sm:inline text-sm">Voltar</span>
              </button>
            )}

            <div className="flex items-center text-sm text-slate-500 dark:text-slate-400 font-medium hidden sm:flex">
              <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded-md mr-2 font-bold">PRO</span>
              Sistema de Gestão
            </div>
            <div className="flex items-center text-sm text-slate-500 font-medium sm:hidden">
              <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded-md font-bold">PRO</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {deviceModules.enableOfflineQueue && (!isOnline || offlineQueueCount > 0) && (
              <button
                onClick={() => runOfflineFlush()}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  !isOnline
                    ? 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-300'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-300'
                }`}
                title={!isOnline ? 'Operando offline' : 'Clique para sincronizar fila pendente'}
              >
                {!isOnline ? <WifiOff className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{!isOnline ? 'Offline' : 'Sincronizar'} ({offlineQueueCount})</span>
              </button>
            )}

            {deviceModules.enableQrTicketScanner && (
              <button
                onClick={() => setIsScannerOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors"
                title={deviceModules.enableKeyboardShortcuts ? 'Ler QR Code do Ticket (F4)' : 'Ler QR Code do Ticket'}
              >
                <QrCode className="w-4 h-4 text-emerald-600" />
                <span className="hidden md:inline">Ler Ticket</span>
              </button>
            )}

            {deviceModules.enableOperatorLogin && (
              <button
                onClick={() => setIsOperatorModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition-colors"
                title="Trocar operador ativo"
              >
                <UserCheck className="w-4 h-4" />
                <span className="hidden sm:inline max-w-[110px] truncate">{activeOperator}</span>
              </button>
            )}

            {deviceModules.enableDarkMode && (
              <button
                onClick={toggleDarkTheme}
                className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-400 rounded-xl transition-colors"
                title={isDarkTheme ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
              >
                {isDarkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => openHelpForTab(activeTab === 'help' ? helpModuleId : activeTab)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                activeTab === 'help'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
              title="Abrir guia ilustrado deste módulo"
            >
              <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden md:inline">Guia</span>
            </button>

            {deviceModules.canCheckIn !== false && (
              <button
                onClick={() => setIsCheckInOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm shadow-emerald-500/20 transition-colors"
                title={deviceModules.enableKeyboardShortcuts ? 'Nova Entrada (F2)' : 'Nova Entrada'}
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Nova Entrada</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-8 relative">
          <div className="max-w-6xl mx-auto">
            {toast && (
              <div
                className={`mb-4 px-4 py-3 rounded-xl border flex items-center justify-between text-sm font-semibold shadow-sm ${
                  toast.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-200'
                    : toast.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-200'
                    : toast.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/60 dark:border-red-800 dark:text-red-200'
                    : 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {toast.type === 'success' ? (
                    <CheckCircle className="w-4 h-4 shrink-0" />
                  ) : toast.type === 'info' ? (
                    <Info className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{toast.text}</span>
                </div>
                <button onClick={() => setToast(null)} className="p-1 opacity-70 hover:opacity-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-xl mb-4" role="alert">
                <strong className="font-bold">Aviso: </strong>
                <span className="block sm:inline">{errorMsg}</span>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'dashboard' && (
                  <Dashboard
                    vehicles={vehicles}
                    pricing={pricing}
                    lostCards={lostCards}
                    products={products}
                    customerCards={customerCards}
                    spotRentals={spotRentals}
                    deviceConfig={deviceModules}
                    activeOperator={deviceModules.enableOperatorLogin ? activeOperator : undefined}
                    onAddSale={handleAddSale}
                    onNavigate={setActiveTab}
                    onSpotClick={(spotNum, occupiedVehicle) => {
                      if (occupiedVehicle) {
                        if (deviceModules.canCheckOut !== false) {
                          setVehicleToCheckOut(occupiedVehicle);
                        }
                      } else if (deviceModules.canCheckIn !== false) {
                        setInitialCheckInSpot(spotNum.toString());
                        setInitialCheckInMeta({});
                        setIsCheckInOpen(true);
                      }
                    }}
                    onRentedSpotClick={(spotNum, rental, occupiedVehicle) => {
                      if (occupiedVehicle) {
                        if (deviceModules.canCheckOut !== false) {
                          setVehicleToCheckOut(occupiedVehicle);
                        }
                      } else if (deviceModules.canCheckIn !== false) {
                        const validity = getRentalValidity(rental);
                        if (!validity.isValidToday) {
                          showToast('warning', `Aluguel da vaga ${spotNum} (${rental.ownerName}) está vencido.`);
                        }
                        setInitialCheckInSpot(spotNum);
                        setInitialCheckInMeta({
                          ownerName: rental.ownerName,
                          vehicleType: rental.vehicleType,
                          rentalId: rental.id,
                          identifier: rental.vehicleIdentifier,
                        });
                        setIsCheckInOpen(true);
                      }
                    }}
                  />
                )}
                {activeTab === 'active' && (
                  <ActiveParking
                    vehicles={vehicles}
                    pricing={pricing}
                    spotRentals={spotRentals}
                    deviceConfig={deviceModules}
                    onCheckOut={setVehicleToCheckOut}
                    onRevertCheckin={handleRevertCheckin}
                    onOpenScanner={() => setIsScannerOpen(true)}
                    onOpenRentals={() => setActiveTab('rentals')}
                  />
                )}
                {activeTab === 'conference' && <Conference vehicles={vehicles} shifts={shifts} />}
                {activeTab === 'stored' && (
                  <StoredVehicles
                    vehicles={vehicles}
                    pricing={pricing}
                    deviceConfig={deviceModules}
                    onCheckOut={setVehicleToCheckOut}
                  />
                )}
                {activeTab === 'spots' && (
                  <SpotsGrid
                    vehicles={vehicles}
                    pricing={pricing}
                    lostCards={lostCards}
                    spotRentals={spotRentals}
                    deviceConfig={deviceModules}
                    onSpotClick={(spotNum, occupiedVehicle) => {
                      if (occupiedVehicle) {
                        if (deviceModules.canCheckOut !== false) {
                          setVehicleToCheckOut(occupiedVehicle);
                        }
                      } else if (deviceModules.canCheckIn !== false) {
                        setInitialCheckInSpot(spotNum.toString());
                        setInitialCheckInMeta({});
                        setIsCheckInOpen(true);
                      }
                    }}
                    onRentedSpotClick={(spotNum, rental, occupiedVehicle) => {
                      if (occupiedVehicle) {
                        if (deviceModules.canCheckOut !== false) {
                          setVehicleToCheckOut(occupiedVehicle);
                        }
                      } else if (deviceModules.canCheckIn !== false) {
                        const validity = getRentalValidity(rental);
                        if (!validity.isValidToday) {
                          showToast('warning', `Aluguel da vaga ${spotNum} (${rental.ownerName}) está vencido.`);
                        }
                        setInitialCheckInSpot(spotNum);
                        setInitialCheckInMeta({
                          ownerName: rental.ownerName,
                          vehicleType: rental.vehicleType,
                          rentalId: rental.id,
                          identifier: rental.vehicleIdentifier,
                        });
                        setIsCheckInOpen(true);
                      }
                    }}
                  />
                )}
                {activeTab === 'rentals' && deviceModules.enableSpotRentals && (
                  <SpotRentals
                    rentals={spotRentals}
                    vehicles={vehicles}
                    deviceConfig={deviceModules}
                    activeOperator={deviceModules.enableOperatorLogin ? activeOperator : undefined}
                    onAddRental={handleAddSpotRental}
                    onUpdateRental={handleUpdateSpotRental}
                    onRenewRental={handleRenewSpotRental}
                    onDeleteRental={handleDeleteSpotRental}
                    onQuickCheckIn={(rental) => {
                      setInitialCheckInSpot(rental.mode === 'fixed' && rental.spotNumber ? rental.spotNumber : '');
                      setInitialCheckInMeta({
                        ownerName: rental.ownerName,
                        vehicleType: rental.vehicleType,
                        rentalId: rental.id,
                        identifier: rental.vehicleIdentifier,
                      });
                      setIsCheckInOpen(true);
                    }}
                  />
                )}
                {activeTab === 'checkout' && (
                  <CheckOut
                    vehicles={vehicles}
                    pricing={pricing}
                    customerCards={customerCards}
                    spotRentals={spotRentals}
                    deviceConfig={deviceModules}
                    onCheckOut={handleCheckOut}
                    onOpenRentals={() => setActiveTab('rentals')}
                  />
                )}
                {activeTab === 'cashbook' && (
                  <CashBook
                    transactions={transactions}
                    vehicles={vehicles}
                    shifts={shifts}
                    customerCards={customerCards}
                    spotRentals={spotRentals}
                    activeOperator={deviceModules.enableOperatorLogin ? activeOperator : activeShift?.operatorName}
                    deviceConfig={deviceModules}
                    onAddTransaction={handleAddTransaction}
                    onUpdateTransaction={handleUpdateTransaction}
                    onDeleteTransaction={handleDeleteTransaction}
                    onPayFiado={handlePayFiado}
                    onPayFiadoTransaction={handlePayFiadoTransaction}
                    onOpenFinance={() => setActiveTab('finance')}
                  />
                )}
                {activeTab === 'finance' && deviceModules.enableFinanceModule && (
                  <FinanceManager
                    accounts={financialAccounts}
                    owners={financialOwners}
                    entries={financialEntries}
                    payables={financialPayables}
                    storedCategories={financialCategories}
                    transactions={transactions}
                    vehicles={vehicles}
                    activeOperator={deviceModules.enableOperatorLogin ? activeOperator : activeShift?.operatorName}
                    deviceConfig={deviceModules}
                    onAddAccount={handleAddFinancialAccount}
                    onUpdateAccount={handleUpdateFinancialAccount}
                    onDeleteAccount={handleDeleteFinancialAccount}
                    onAddOwner={handleAddFinancialOwner}
                    onUpdateOwner={handleUpdateFinancialOwner}
                    onDeleteOwner={handleDeleteFinancialOwner}
                    onAddEntry={handleAddFinancialEntry}
                    onUpdateEntry={handleUpdateFinancialEntry}
                    onDeleteEntry={handleDeleteFinancialEntry}
                    onAddPayable={handleAddFinancialPayable}
                    onUpdatePayable={handleUpdateFinancialPayable}
                    onPayPayable={handlePayFinancialPayable}
                    onDeletePayable={handleDeleteFinancialPayable}
                    onAddCategory={handleAddFinancialCategory}
                    onUpdateCategory={handleUpdateFinancialCategory}
                    onDeleteCategory={handleDeleteFinancialCategory}
                    onRestoreDefaultCategories={handleRestoreDefaultFinancialCategories}
                    onOpenGuide={() => openHelpForTab('finance')}
                  />
                )}
                {activeTab === 'shifts' && (
                  <ShiftControl
                    operators={operators}
                    shifts={shifts}
                    transactions={transactions}
                    vehicles={vehicles}
                    sales={sales}
                    activeShift={activeShift}
                    user={user as any}
                    deviceConfig={deviceModules}
                    activeOperator={deviceModules.enableOperatorLogin ? activeOperator : undefined}
                    onOpenShift={handleOpenShift}
                    onCloseShift={handleCloseShift}
                  />
                )}
                {activeTab === 'cards' && (
                  <CustomerCards
                    cards={customerCards}
                    vehicles={vehicles}
                    transactions={transactions}
                    activeOperator={deviceModules.enableOperatorLogin ? activeOperator : activeShift?.operatorName}
                    deviceConfig={deviceModules}
                    onAddCard={handleAddCard}
                    onUpdateCard={handleUpdateCard}
                    onDeleteCard={handleDeleteCard}
                    onAddTransaction={handleAddTransaction}
                  />
                )}
                {activeTab === 'store' && (
                  <Store
                    products={products}
                    pricing={pricing}
                    deviceConfig={deviceModules}
                    activeOperator={deviceModules.enableOperatorLogin ? activeOperator : undefined}
                    onAddProduct={handleAddProduct}
                    onUpdateProduct={handleUpdateProduct}
                    onDeleteProduct={handleDeleteProduct}
                    onAddSale={handleAddSale}
                  />
                )}
                {activeTab === 'audit' && (
                  <Audit
                    vehicles={vehicles}
                    sales={sales}
                    transactions={transactions}
                    products={products}
                    onRefreshAll={handleRefreshAll}
                  />
                )}
                {activeTab === 'history' && (
                  <History
                    vehicles={vehicles}
                    deviceConfig={deviceModules}
                    onRevertCheckout={handleRevertCheckout}
                  />
                )}
                {activeTab === 'reports' && (
                  <Reports
                    vehicles={vehicles}
                    sales={sales}
                    transactions={transactions}
                    deviceConfig={deviceModules}
                  />
                )}
                {activeTab === 'help' && (
                  <HelpGuide
                    initialModuleId={helpModuleId}
                    liveContext={guideLiveContext}
                    onNavigateToModule={(tabId) => setActiveTab(tabId)}
                  />
                )}
                {activeTab === 'settings' && (
                  <Settings
                    operators={operators}
                    onAddOperator={handleAddOperator}
                    onDeleteOperator={handleDeleteOperator}
                    pricing={pricing}
                    vehicles={vehicles}
                    onSavePricing={handleSavePricing}
                    lostCards={lostCards}
                    onLostCardsChange={() => { fetchLostCards(); fetchVehicles(); }}
                    onResetApp={() => setIsResetAppOpen(true)}
                    onRefreshAll={handleRefreshAll}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Modals */}
      <CheckInModal
        isOpen={isCheckInOpen}
        onClose={() => {
          setIsCheckInOpen(false);
          setInitialCheckInSpot('');
          setInitialCheckInMeta({});
        }}
        onCheckIn={handleCheckIn}
        onCheckInBulk={handleCheckInBulk}
        initialCardNumber={initialCheckInSpot}
        initialOwnerName={initialCheckInMeta.ownerName}
        initialVehicleType={initialCheckInMeta.vehicleType}
        initialRentalId={initialCheckInMeta.rentalId}
        initialIdentifier={initialCheckInMeta.identifier}
        vehicles={vehicles}
        lostCards={lostCards}
        spotRentals={spotRentals}
        deviceConfig={deviceModules}
        activeOperator={deviceModules.enableOperatorLogin ? activeOperator : undefined}
        onOpenRentals={() => {
          setIsCheckInOpen(false);
          setInitialCheckInSpot('');
          setInitialCheckInMeta({});
          setActiveTab('rentals');
        }}
      />

      <CheckOutModal
        vehicle={vehicleToCheckOut}
        pricing={pricing}
        customerCards={customerCards}
        spotRentals={spotRentals}
        deviceConfig={deviceModules}
        onClose={() => setVehicleToCheckOut(null)}
        onConfirm={handleCheckOut}
        onReportLostCard={handleReportLostCard}
        onRevertCheckin={handleRevertCheckin}
        onOpenRentals={() => {
          setVehicleToCheckOut(null);
          setActiveTab('rentals');
        }}
      />

      <QrScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        vehicles={vehicles}
        onVehicleFound={(foundVehicle) => {
          setIsScannerOpen(false);
          if (deviceModules.canCheckOut !== false) {
            setVehicleToCheckOut(foundVehicle);
          } else {
            showToast('info', `Veículo localizado: Cartão #${foundVehicle.cardNumber}`);
            setActiveTab('active');
          }
        }}
      />

      <OperatorLoginModal
        isOpen={isOperatorModalOpen}
        onClose={() => setIsOperatorModalOpen(false)}
        operators={operators}
        currentOperatorName={activeOperator}
        onSelectOperator={handleSelectOperator}
      />

      <ResetAppModal
        isOpen={isResetAppOpen}
        onClose={() => setIsResetAppOpen(false)}
        onConfirm={handleResetApp}
      />
    </div>
  );
}
