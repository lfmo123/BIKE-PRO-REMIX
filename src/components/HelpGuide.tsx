import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  Printer,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Settings,
  X,
  Landmark,
  Wallet,
  Lock,
  LayoutDashboard,
  Bike,
  Grid,
  ClipboardCheck,
  PackageOpen,
  CreditCard,
  CalendarRange,
  Store,
  History,
  BarChart3,
  ShieldCheck,
  Lightbulb
} from 'lucide-react';
import {
  GUIDE_GROUPS,
  GUIDE_MODULES,
  GuideLiveContext,
  GuideModuleDef,
  GuideModuleId,
  getGuideModuleById,
  resolveGuideModuleLiveStatus,
  searchGuideModules
} from '../lib/guideCatalog';
import { GuideHeroIllustration, GuideInteractiveDiagram } from './GuideDiagrams';

interface HelpGuideProps {
  initialModuleId?: GuideModuleId;
  liveContext: GuideLiveContext;
  onNavigateToModule: (tabId: string) => void;
}

const MODULE_ICON_MAP: Record<GuideModuleId, React.ComponentType<{ className?: string }>> = {
  finance: Landmark,
  cashbook: Wallet,
  shifts: Lock,
  dashboard: LayoutDashboard,
  active: Bike,
  spots: Grid,
  conference: ClipboardCheck,
  stored: PackageOpen,
  cards: CreditCard,
  rentals: CalendarRange,
  store: Store,
  history: History,
  reports: BarChart3,
  audit: ShieldCheck,
  settings: Settings
};

export function HelpGuide({
  initialModuleId = 'finance',
  liveContext,
  onNavigateToModule
}: HelpGuideProps) {
  const [selectedId, setSelectedId] = useState<GuideModuleId>(initialModuleId);
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    setSelectedId(initialModuleId);
    setOpenFaqIndex(0);
  }, [initialModuleId]);

  const filteredModules = useMemo(() => searchGuideModules(searchQuery), [searchQuery]);

  const activeModule: GuideModuleDef = useMemo(() => {
    const found = filteredModules.find(m => m.id === selectedId);
    if (found) return found;
    if (filteredModules.length > 0) return filteredModules[0];
    return getGuideModuleById(selectedId);
  }, [filteredModules, selectedId]);

  const liveStatus = useMemo(
    () => resolveGuideModuleLiveStatus(activeModule, liveContext),
    [activeModule, liveContext]
  );

  const activeGroupLabel = useMemo(
    () => GUIDE_GROUPS.find(g => g.id === activeModule.group)?.label || '',
    [activeModule.group]
  );

  const groupedFilteredModules = useMemo(() => {
    return GUIDE_GROUPS.map(group => ({
      ...group,
      modules: filteredModules.filter(m => m.group === group.id)
    })).filter(g => g.modules.length > 0);
  }, [filteredModules]);

  const completedChecklistCount = liveStatus.checklist.filter(item => item.done).length;
  const ActiveIcon = MODULE_ICON_MAP[activeModule.id];

  const handleSelectModule = (id: GuideModuleId) => {
    setSelectedId(id);
    setOpenFaqIndex(0);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Central de Ajuda</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{GUIDE_MODULES.length} módulos documentados</span>
            <span aria-hidden="true">·</span>
            <span>Conectado aos seus dados em tempo real</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Guia Ilustrado do Sistema</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Manual didático separado por módulo com ilustrações, passo a passo prático e checklist atualizado automaticamente conforme você configura o aplicativo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
          {liveStatus.isModuleEnabled ? (
            <button
              type="button"
              onClick={() => onNavigateToModule(activeModule.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <span>Abrir {activeModule.shortTitle}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateToModule('settings')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <Settings className="w-4 h-4" />
              <span>Ativar em Configurações</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {/* Global Search Bar & Mobile Module Selector */}
      <div className="flex flex-col sm:flex-row gap-3 print:hidden">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Busque por assunto, ex.: esposa, categoria, contas a pagar, PIX, fiado, turno, backup..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mobile Quick Module Picker */}
        <div className="lg:hidden">
          <select
            aria-label="Selecionar módulo do guia"
            value={activeModule.id}
            onChange={e => handleSelectModule(e.target.value as GuideModuleId)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {groupedFilteredModules.map(group => (
              <optgroup key={group.id} label={group.label}>
                {group.modules.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.shortTitle}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Rail (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-4 print:hidden">
          <nav
            aria-label="Módulos do guia"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-5"
          >
            {groupedFilteredModules.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Nenhum tópico encontrado
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tente outro termo como &ldquo;financeiro&rdquo;, &ldquo;fiado&rdquo; ou &ldquo;vagas&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  Mostrar todos os módulos
                </button>
              </div>
            ) : (
              groupedFilteredModules.map(group => (
                <div key={group.id} className="space-y-1.5">
                  <p className="px-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.modules.map(mod => {
                      const Icon = MODULE_ICON_MAP[mod.id];
                      const isActive = mod.id === activeModule.id;
                      const modStatus = resolveGuideModuleLiveStatus(mod, liveContext);

                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => handleSelectModule(mod.id)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors ${
                            isActive
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            />
                            <span className="text-sm truncate">{mod.shortTitle}</span>
                          </span>
                          {!modStatus.isModuleEnabled && (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                              Desativado
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </nav>
        </aside>

        {/* Right Article Canvas */}
        <article className="lg:col-span-9 space-y-8">
          {/* Module Overview & Hero Illustration */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{activeGroupLabel}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    liveStatus.isModuleEnabled
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      : 'text-amber-700 dark:text-amber-400 font-semibold'
                  }
                >
                  {liveStatus.statusLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeModule.steps.length} passos práticos</span>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5">
                  <ActiveIcon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
                    {activeModule.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {activeModule.tagline}
                  </p>
                </div>
              </div>
            </div>

            <GuideHeroIllustration
              illustrationKey={activeModule.illustrationKey}
              title={activeModule.title}
              caption={activeModule.illustrationCaption}
            />

            <div className="pt-1 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Para que serve este módulo
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeModule.overview}
              </p>
            </div>
          </div>

          {/* Interactive Visual Flow Diagram */}
          <GuideInteractiveDiagram moduleId={activeModule.id} liveContext={liveContext} />

          {/* Live Dynamic Reflection Panel */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Situação atual no seu sistema
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Estes indicadores se atualizam sozinhos conforme você usa e configura o aplicativo
                </p>
              </div>
              {liveStatus.checklist.length > 0 && (
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                  {completedChecklistCount}/{liveStatus.checklist.length} concluídos
                </div>
              )}
            </div>

            {/* Live Highlights Strip */}
            {liveStatus.liveHighlights.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                {liveStatus.liveHighlights.map(metric => (
                  <div key={metric.label} className="space-y-0.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums break-words">
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Dynamic Checklist */}
            {liveStatus.checklist.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Checklist de configuração e uso
                </p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {liveStatus.checklist.map(item => (
                    <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3">
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            item.done
                              ? 'text-slate-900 dark:text-slate-100'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {item.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Related Optional Features Live Status */}
            {liveStatus.optionalFeatures.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Recursos opcionais conectados a este módulo
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateToModule('settings')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline print:hidden"
                  >
                    <span>Gerenciar em Configurações</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {liveStatus.optionalFeatures.map(feat => (
                    <div
                      key={feat.key}
                      className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 px-3.5 py-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {feat.label}
                        </span>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            feat.enabled
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {feat.enabled ? 'Ligado' : 'Desligado'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {feat.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Step-by-Step Guide */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Passo a passo de uso
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Siga a ordem recomendada para aproveitar melhor o módulo {activeModule.shortTitle}
              </p>
            </div>

            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeModule.steps.map((step, index) => (
                <li key={step.title} className="py-5 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0 mt-0.5">
                      {String(index + 1).padStart(2, '0')}.
                    </span>
                    <div className="space-y-1.5 flex-1">
                      <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {step.title}
                      </h4>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {step.summary}
                      </p>

                      <ul className="pt-1.5 space-y-1.5">
                        {step.details.map(detail => (
                          <li
                            key={detail}
                            className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2"
                          >
                            <span
                              aria-hidden="true"
                              className="text-emerald-600 dark:text-emerald-400 font-bold select-none"
                            >
                              ·
                            </span>
                            <span>{detail}</span>
                          </li>
                        ))}
                      </ul>

                      {step.example && (
                        <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 px-4 py-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            Exemplo prático:{' '}
                          </span>
                          {step.example}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Practical Tips */}
          {activeModule.tips.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Dicas para o dia a dia</span>
              </div>
              <ul className="space-y-2">
                {activeModule.tips.map(tip => (
                  <li
                    key={tip}
                    className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2"
                  >
                    <span aria-hidden="true" className="text-amber-600 dark:text-amber-400 font-bold">
                      ·
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* FAQ Accordion */}
          {activeModule.faqs.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Dúvidas frequentes
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Respostas rápidas sobre o funcionamento do módulo {activeModule.shortTitle}
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeModule.faqs.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={faq.question} className="py-3 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between gap-3 text-left py-1"
                        aria-expanded={isOpen}
                      >
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {faq.question}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>
                      {isOpen && (
                        <p className="pt-2 pb-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Bottom Module Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 print:hidden">
            {(() => {
              const idx = GUIDE_MODULES.findIndex(m => m.id === activeModule.id);
              const prevMod = idx > 0 ? GUIDE_MODULES[idx - 1] : null;
              const nextMod = idx < GUIDE_MODULES.length - 1 ? GUIDE_MODULES[idx + 1] : null;
              return (
                <>
                  <div>
                    {prevMod && (
                      <button
                        type="button"
                        onClick={() => handleSelectModule(prevMod.id)}
                        className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                      >
                        ← Anterior: {prevMod.shortTitle}
                      </button>
                    )}
                  </div>
                  <div>
                    {nextMod && (
                      <button
                        type="button"
                        onClick={() => handleSelectModule(nextMod.id)}
                        className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 transition-colors"
                      >
                        Próximo: {nextMod.shortTitle} →
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </article>
      </div>
    </div>
  );
}
