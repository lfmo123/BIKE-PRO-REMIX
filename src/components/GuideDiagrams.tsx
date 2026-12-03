import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  User,
  ArrowRight,
  Landmark,
  CalendarClock,
  Tag,
  Bike,
  Wallet,
  CreditCard,
  Store,
  Settings
} from 'lucide-react';
import financeImg from '../assets/images/guide_finance_overview_1796322702639.jpg';
import patioImg from '../assets/images/guide_patio_operations_1796322703726.jpg';
import cashShiftsImg from '../assets/images/guide_cash_shifts_1796322706250.jpg';
import subscriptionsImg from '../assets/images/guide_subscriptions_rentals_1796322706264.jpg';
import storeReportsImg from '../assets/images/guide_store_reports_1796322709119.jpg';
import settingsImg from '../assets/images/guide_settings_modules_1796322708992.jpg';
import { GuideIllustrationKey, GuideLiveContext, GuideModuleId } from '../lib/guideCatalog';

const ILLUSTRATION_MAP: Record<GuideIllustrationKey, string> = {
  finance: financeImg,
  patio: patioImg,
  cash_shifts: cashShiftsImg,
  subscriptions: subscriptionsImg,
  store_reports: storeReportsImg,
  settings: settingsImg
};

interface GuideHeroIllustrationProps {
  illustrationKey: GuideIllustrationKey;
  title: string;
  caption: string;
}

export function GuideHeroIllustration({
  illustrationKey,
  title,
  caption
}: GuideHeroIllustrationProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = ILLUSTRATION_MAP[illustrationKey];

  const FallbackIcon =
    illustrationKey === 'finance'
      ? Landmark
      : illustrationKey === 'patio'
        ? Bike
        : illustrationKey === 'cash_shifts'
          ? Wallet
          : illustrationKey === 'subscriptions'
            ? CreditCard
            : illustrationKey === 'store_reports'
              ? Store
              : Settings;

  return (
    <figure className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
      <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-900 relative">
        {!imgFailed && src ? (
          <img
            src={src}
            alt={`Ilustração didática: ${title}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-100 via-emerald-50/40 to-indigo-50/40 dark:from-slate-900 dark:via-emerald-950/30 dark:to-indigo-950/30 p-6 text-center">
            <FallbackIcon className="w-12 h-12 text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p>
          </div>
        )}
      </div>
      <figcaption className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800">
        {caption}
      </figcaption>
    </figure>
  );
}

interface GuideInteractiveDiagramProps {
  moduleId: GuideModuleId;
  liveContext: GuideLiveContext;
}

export function GuideInteractiveDiagram({ moduleId, liveContext }: GuideInteractiveDiagramProps) {
  const [financeScene, setFinanceScene] = useState<'separation' | 'payables' | 'categories'>('separation');

  if (moduleId === 'finance') {
    const ownerLabels =
      liveContext.financialOwners.length > 0
        ? liveContext.financialOwners.slice(0, 3).map(o => o.name)
        : ['Dono', 'Esposa'];
    const companyAccountsCount = liveContext.financialAccounts.filter(a => a.scope === 'company').length;
    const personalAccountsCount = liveContext.financialAccounts.filter(a => a.scope === 'personal').length;

    return (
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Mapa visual de funcionamento
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Alterne entre os fluxos para entender como o dinheiro circula dentro do módulo Financeiro
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start print:hidden">
            {[
              { id: 'separation', label: 'Empresa × Particular' },
              { id: 'payables', label: 'Contas a Pagar' },
              { id: 'categories', label: 'Categorias' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFinanceScene(tab.id as typeof financeScene)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  financeScene === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {financeScene === 'separation' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-stretch">
              {/* Empresa Column */}
              <div className="md:col-span-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>Escopo Empresa</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {companyAccountsCount} conta(s)
                  </span>
                </div>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">+</span>
                    <span>Receitas do estacionamento e da loja entram automaticamente</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">−</span>
                    <span>Custos do pátio: aluguel, energia, internet, manutenção, equipe</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">⇄</span>
                    <span>Depósitos do Cofre físico para o Banco PJ sem distorcer o lucro</span>
                  </li>
                </ul>
              </div>

              {/* Bridge Center */}
              <div className="md:col-span-1 flex md:flex-col items-center justify-center gap-2 py-1 text-slate-400 dark:text-slate-500">
                <div className="h-px w-8 md:w-px md:h-8 bg-slate-200 dark:bg-slate-700" />
                <div className="text-[11px] font-semibold text-center text-slate-600 dark:text-slate-300 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 whitespace-nowrap">
                  Filtro no topo
                </div>
                <div className="h-px w-8 md:w-px md:h-8 bg-slate-200 dark:bg-slate-700" />
              </div>

              {/* Particular Column */}
              <div className="md:col-span-5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-900/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-300 font-bold text-sm">
                    <User className="w-4 h-4 shrink-0" />
                    <span>Escopo Particular</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                    {personalAccountsCount} conta(s)
                  </span>
                </div>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">•</span>
                    <span>
                      Identificação por titular:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {ownerLabels.join(' · ')}
                      </strong>
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">−</span>
                    <span>Despesas pessoais e da casa: mercado, farmácia, escola, cartão</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">⇄</span>
                    <span>Recebe retiradas (pró-labore) da Empresa de forma rastreável</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Resultado: o lucro real do estacionamento nunca fica misturado com contas pessoais.
              </span>
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                Tudo = Empresa + Particular
              </span>
            </div>
          </div>
        )}

        {financeScene === 'payables' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {[
                {
                  step: '01',
                  title: 'Cadastre a conta',
                  desc: 'Informe vencimento, valor, categoria, Empresa/Particular e se repete todo mês.'
                },
                {
                  step: '02',
                  title: 'Acompanhe alertas',
                  desc: 'Contas vencidas e próximas do vencimento aparecem destacadas automaticamente.'
                },
                {
                  step: '03',
                  title: 'Clique em Pagar',
                  desc: 'Escolha de qual conta/banco saiu o dinheiro e confirme o pagamento.'
                },
                {
                  step: '04',
                  title: 'Baixa + Próximo mês',
                  desc: 'Debita o saldo da conta, cria o lançamento e gera o próximo vencimento se for mensal.'
                }
              ].map((item, idx) => (
                <div
                  key={item.step}
                  className="relative rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {item.step}
                    </span>
                    {idx < 3 && (
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                    )}
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {financeScene === 'categories' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Tag className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>1. Crie sob medida</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Escolha se a nova categoria é de <strong>Despesa</strong> ou <strong>Receita</strong> e onde aparece: Empresa, Particular ou Ambos.
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <CalendarClock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>2. Edite sem bagunçar</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Ao renomear uma categoria já usada, você pode atualizar automaticamente todos os lançamentos e contas vinculados a ela.
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <BookOpen className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  <span>3. Apague ou restaure</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Remova categorias que não usa (inclusive padrão) sem perder o histórico. Se precisar depois, clique em <strong>Restaurar padrões</strong>.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No seu sistema agora:{' '}
              <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                {liveContext.effectiveCategoriesCount}
              </strong>{' '}
              categorias ativas disponíveis nos formulários de Lançamentos e Contas a Pagar.
            </p>
          </div>
        )}
      </section>
    );
  }

  // Concise visual flow diagrams tailored to the remaining module families
  const flowSteps =
    moduleId === 'dashboard' ||
    moduleId === 'active' ||
    moduleId === 'spots' ||
    moduleId === 'conference' ||
    moduleId === 'stored'
      ? [
          { n: '01', title: 'Entrada / Check-in', desc: 'Registra cartão/vaga, tipo de veículo e imprime ticket/QR.' },
          { n: '02', title: 'Pátio & Grade Visual', desc: 'Acompanha ocupação ao vivo e confere posições físicas.' },
          { n: '03', title: 'Saída / Cobrança', desc: 'Calcula valor automático, recebe em Dinheiro, PIX, Cartão ou Fiado.' },
          { n: '04', title: 'Histórico & Caixa', desc: 'Salva atendimento no histórico e soma no Livro Caixa e Financeiro.' }
        ]
      : moduleId === 'cashbook' || moduleId === 'shifts'
        ? [
            { n: '01', title: 'Abertura do Turno', desc: 'Operador registra o fundo de troco inicial na gaveta.' },
            { n: '02', title: 'Recebimentos do Dia', desc: 'Saídas, recargas, aluguéis e vendas entram no Livro Caixa.' },
            { n: '03', title: 'Fiado & Gaveta', desc: 'Acompanha clientes em aberto e separa dinheiro físico de PIX/Cartão.' },
            { n: '04', title: 'Fechamento de Turno', desc: 'Confere os valores finais e encerra o turno com histórico salvo.' }
          ]
        : moduleId === 'cards' || moduleId === 'rentals'
          ? [
              { n: '01', title: 'Cadastro do Cliente', desc: 'Cria cartão (pré/pós-pago) ou contrato de vaga fixa/rotativa.' },
              { n: '02', title: 'Recarga ou Pagamento', desc: 'Valor já entra no caixa e define saldo ou data de validade.' },
              { n: '03', title: 'Uso no Pátio', desc: 'Check-in rápido e saída debitada no cartão ou liberada pelo contrato.' },
              { n: '04', title: 'Alertas & Renovação', desc: 'Sistema avisa antes de vencer e renova com um clique.' }
            ]
          : [
              { n: '01', title: 'Operação Registrada', desc: 'Vendas da loja, saídas do pátio e lançamentos ficam salvos na nuvem.' },
              { n: '02', title: 'Consulta & Auditoria', desc: 'Histórico e Auditoria permitem rastrear e corrigir qualquer divergência.' },
              { n: '03', title: 'Relatórios & Exportação', desc: 'Gráficos de faturamento, horários de pico e download em CSV/PDF.' },
              { n: '04', title: 'Ajustes por Aparelho', desc: 'Configurações define tarifas, PIN de segurança, módulos e backup.' }
            ];

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Como este módulo se conecta ao resto do app
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Visão rápida do fluxo operacional de ponta a ponta
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {flowSteps.map((step, idx) => (
            <div
              key={step.n}
              className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {step.n}
                </span>
                {idx < flowSteps.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden lg:block" />
                )}
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{step.title}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
