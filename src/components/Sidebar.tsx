import React from 'react';
import { LayoutDashboard, Bike, History, Settings, BarChart3, LogOut, LogOutIcon, Grid, PackageOpen, Wallet, StoreIcon, CreditCard, LockIcon, ShieldCheck, ClipboardCheck, CalendarRange, Landmark, BookOpen } from 'lucide-react';

import { DeviceModulesConfig } from '../lib/deviceModules';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  user: any;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  modules?: DeviceModulesConfig;
}

export function Sidebar({ activeTab, setActiveTab, onLogout, user, isOpen, setIsOpen, modules }: SidebarProps) {
  const allNavItems = [
    { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
    { id: 'active', label: 'Vagas Ativas', icon: Bike },
    { id: 'conference', label: 'Conferência', icon: ClipboardCheck },
    { id: 'stored', label: 'Em Depósito', icon: PackageOpen },
    { id: 'spots', label: 'Grade de Vagas', icon: Grid },
    { id: 'cards', label: 'Cartões', icon: CreditCard },
    { id: 'rentals', label: 'Vagas Alugadas', icon: CalendarRange },
    { id: 'shifts', label: 'Fechamento de Caixa', icon: LockIcon },
    { id: 'cashbook', label: 'Livro Caixa', icon: Wallet },
    { id: 'finance', label: 'Financeiro', icon: Landmark },
    { id: 'store', label: 'Loja', icon: StoreIcon },
    { id: 'history', label: 'Histórico', icon: History },
    { id: 'reports', label: 'Relatórios', icon: BarChart3 },
    { id: 'audit', label: 'Auditoria', icon: ShieldCheck },
    { id: 'help', label: 'Guia e Ajuda', icon: BookOpen },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  const navItems = allNavItems.filter((item) => {
    if (item.id === 'rentals') {
      return modules?.enableSpotRentals === true;
    }
    if (item.id === 'finance') {
      return modules?.enableFinanceModule === true;
    }
    if (!modules) return true;
    if (item.id === 'settings' || item.id === 'help') return true; // Configurações e Guia sempre visíveis
    return (modules as any)[item.id] !== false;
  });

  return (
    <>
      {/* Mobile Overlay */}
      <div 
        className={`fixed inset-0 bg-slate-900/50 z-40 lg:hidden transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsOpen(false)}
      />
      
      {/* Sidebar */}
      <div className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 dark:bg-slate-950 dark:border-r dark:border-slate-800 text-white flex flex-col h-full transform transition-transform duration-300 ease-in-out print:hidden ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        <div className="p-6 flex items-center space-x-3">
        <div className="bg-emerald-500 p-2 rounded-lg">
          <Bike className="w-6 h-6 text-white" />
        </div>
        <span className="text-xl font-bold tracking-tight">BikePark Pro</span>
      </div>
      
      <nav className="flex-1 min-h-0 px-4 space-y-1 mt-4 overflow-y-auto custom-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setIsOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-4 py-2.5 rounded-xl transition-colors border ${
                isActive 
                  ? 'bg-emerald-500/10 text-emerald-400' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              } ${item.id === 'checkout' ? 'border-[#e83d0c]' : 'border-transparent'}`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
      
      <div className="p-6 border-t border-slate-800">
        <div className="flex items-center space-x-3 mb-4">
          {user.photoURL ? (
            <img src={user.photoURL} alt={user.displayName || 'User'} className="w-10 h-10 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center">
              <span className="text-sm font-medium">{user.displayName?.charAt(0) || 'U'}</span>
            </div>
          )}
          <div className="overflow-hidden">
            <p className="text-sm font-medium truncate">{user.displayName || 'Usuário'}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
        </div>
        <button 
          onClick={onLogout}
          className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-colors text-sm font-medium"
        >
          <LogOutIcon className="w-4 h-4" />
          <span>Sair</span>
        </button>
      </div>
      </div>
    </>
  );
}
