// ---- CONFIGURAÇÕES BÁSICAS ----

const STORAGE_KEY = 'financeDataV1';
const STORAGE_CUSTOM_SUBCATS_KEY = 'financeCustomSubcatsV1';

let data = loadData();
let customSubcategories = loadCustomSubcategories();

// Estrutura base de blocos e subcategorias
const BASE_BLOCKS = {
  'Moradia': [
    'Aluguel', 'Telefone', 'Luz', 'Gás', 'Água e esgoto',
    'Internet', 'Coleta de lixo', 'Manutenção ou reparos',
    'Suprimentos', 'Outros'
  ],
  'Transporte': [
    'Uber', 'Passagem – Trabalho', 'IPVA',
    'Licenciamento', 'Combustível', 'Seguro', 'Outros'
  ],
  'Seguro': ['Residencial', 'Veículo', 'Vida', 'Outros'],
  'Comida': [
    'Comida e bebida (Compras)', 'Jantar/Almoçar fora', 'Outros'
  ],
  'Empréstimos': [
    'Banco do Brasil (Cartão)', 'Banco Itaú (Cartão)',
    'Banco Santander (Cartão)', 'Banco Nubank (Cartão)',
    'Banco Mercado Pago', 'Outros'
  ],
  'Impostos': ['INSS', 'IR', 'Desc. Vale Alimentação', 'Outros'],
  'Doações': ['Dízimo', 'Oferta', 'Outros'],
  'Poupanças ou Investimentos': ['CDB', 'Investimentos', 'Outros'],
  'Despesas Diversas': [
    'GPT', 'Academia – Célia', 'Pós-Graduação',
    'Terno', 'Óculos', 'Outros'
  ],
  // Bloco especial para receitas
  'Receitas': [
    'Salário principal', 'Outros salários / rendas',
    'Renda extra / bicos', 'Renda financeira', 'Outros'
  ]
};

// Copia profunda para poder acrescentar subcategorias customizadas
let BLOCKS = JSON.parse(JSON.stringify(BASE_BLOCKS));
applyCustomSubcategories();

// Estados auxiliares
let editingId = null;

// Chart.js instances
let chartExpensesByBlock = null;
let chartExpensesDistribution = null;
let chartExpensesByCategory = null;
let chartYearEvolution = null;
let chartAnnualBlocks = null;

// ---- CARREGAMENTO INICIAL ----

document.addEventListener('DOMContentLoaded', () => {
  initYearMonthSelectors();
  initBlockSelector();
  initMenuNavigation();
  initEntryPageEvents();
  initDashboardEvents();
  initAnnualEvents();

  refreshEntryTable();
  updateDashboard();
  updateAnnualReport();
});

// ---- UTILIDADES DE ARMAZENAMENTO ----

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.error('Erro ao carregar dados:', e);
    return {};
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function loadCustomSubcategories() {
  const raw = localStorage.getItem(STORAGE_CUSTOM_SUBCATS_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.error('Erro ao carregar subcategorias personalizadas:', e);
    return {};
  }
}

function saveCustomSubcategories() {
  localStorage.setItem(STORAGE_CUSTOM_SUBCATS_KEY, JSON.stringify(customSubcategories));
}

function applyCustomSubcategories() {
  for (const block in customSubcategories) {
    if (!BLOCKS[block]) BLOCKS[block] = [];
    customSubcategories[block].forEach(sc => {
      if (!BLOCKS[block].includes(sc)) BLOCKS[block].push(sc);
    });
  }
}

// Util para obter lista de lançamentos de um ano/mês
function getMonthEntries(year, month) {
  if (!data[year] || !data[year][month]) return [];
  return data[year][month];
}

// Garantir estrutura
function ensureMonth(year, month) {
  if (!data[year]) data[year] = {};
  if (!data[year][month]) data[year][month] = [];
}

// ---- INICIALIZAÇÃO DE SELECTS ----

function initYearMonthSelectors() {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let y = currentYear - 2; y <= currentYear + 3; y++) {
    years.push(y);
  }

  const yearSelectIds = ['entryYear', 'dashYear', 'annualYear'];
  yearSelectIds.forEach(id => {
    const sel = document.getElementById(id);
    years.forEach(y => {
      const opt = document.createElement('option');
      opt.value = y;
      opt.textContent = y;
      if (y === currentYear) opt.selected = true;
      sel.appendChild(opt);
    });
  });

  const monthNames = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
  ];
  const monthSelectIds = ['entryMonth', 'dashMonth'];
  monthSelectIds.forEach(id => {
    const sel = document.getElementById(id);
    monthNames.forEach((name, index) => {
      const opt = document.createElement('option');
      opt.value = index + 1;
      opt.textContent = name;
      if (index === new Date().getMonth()) opt.selected = true;
      sel.appendChild(opt);
    });
  });
}

function initBlockSelector() {
  const blockSelect = document.getElementById('entryBlock');

  // Inclui todos os blocos (inclusive Receitas)
  for (const block of Object.keys(BLOCKS)) {
    const opt = document.createElement('option');
    opt.value = block;
    opt.textContent = block;
    blockSelect.appendChild(opt);
  }

  document.getElementById('entryBlock').addEventListener('change', updateSubcategoryOptions);
  document.getElementById('entryType').addEventListener('change', onTypeChange);
}

function onTypeChange() {
  const type = document.getElementById('entryType').value;
  const blockSelect = document.getElementById('entryBlock');

  if (type === 'receita') {
    blockSelect.value = 'Receitas';
    blockSelect.disabled = true;
  } else {
    blockSelect.disabled = false;
    if (blockSelect.value === 'Receitas') blockSelect.value = '';
  }
  updateSubcategoryOptions();
}

function updateSubcategoryOptions() {
  const block = document.getElementById('entryBlock').value;
  const subSel = document.getElementById('entrySubcategory');
  subSel.innerHTML = '<option value="">Selecione</option>';

  if (!block || !BLOCKS[block]) return;
  BLOCKS[block].forEach(sc => {
    const opt = document.createElement('option');
    opt.value = sc;
    opt.textContent = sc;
    subSel.appendChild(opt);
  });
}

// ---- NAVEGAÇÃO ENTRE PÁGINAS ----

function initMenuNavigation() {
  const buttons = document.querySelectorAll('.menu-item');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const pageId = btn.dataset.page;
      document.querySelectorAll('.page').forEach(pg => {
        pg.classList.toggle('active', pg.id === pageId);
      });
    });
  });
}

// ---- PÁGINA 1 – ENTRADA DE DADOS ----

function initEntryPageEvents() {
  document.getElementById('btnAddEntry').addEventListener('click', handleAddOrUpdateEntry);
  document.getElementById('btnCancelEdit').addEventListener('click', cancelEditEntry);
  document.getElementById('btnClearMonth').addEventListener('click', clearMonthEntries);
  document.getElementById('btnExport').addEventListener('click', exportJson);
  document.getElementById('fileImport').addEventListener('change', importJson);

  document.getElementById('entryYear').addEventListener('change', () => {
    refreshEntryTable();
    syncDashboardAndAnnualSelectors();
  });
  document.getElementById('entryMonth').addEventListener('change', () => {
    refreshEntryTable();
    syncDashboardAndAnnualSelectors();
  });

  document.getElementById('btnAddSubcategory').addEventListener('click', addCustomSubcategory);

  // Máscara de moeda no campo de valor
  const valueInput = document.getElementById('entryActual');
  valueInput.addEventListener('input', maskCurrencyInput);
  valueInput.addEventListener('blur', maskCurrencyInput);

  // Botão "Repetir mês anterior"
  document.getElementById('btnCopyPrevious').addEventListener('click', copyPreviousMonthEntries);
}

function showEntryMessage(text, isError = true) {
  const el = document.getElementById('entryMessage');
  el.textContent = text;
  el.classList.toggle('success', !isError);
  if (text) {
    setTimeout(() => {
      el.textContent = '';
      el.classList.remove('success');
    }, 4000);
  }
}

function handleAddOrUpdateEntry() {
  const year = document.getElementById('entryYear').value;
  const month = document.getElementById('entryMonth').value;
  const type = document.getElementById('entryType').value;
  const block = document.getElementById('entryBlock').value;
  const category = document.getElementById('entryCategory').value;
  const subcat = document.getElementById('entrySubcategory').value;
  const actual = parseCurrencyInput(document.getElementById('entryActual').value);

  if (!year || !month || !type || !block || !subcat) {
    showEntryMessage('Preencha Ano, Mês, Tipo, Bloco e Subcategoria.');
    return;
  }

  // Categoria obrigatória apenas para despesas
  if (type === 'despesa' && !category) {
    showEntryMessage('Selecione a Categoria (Custos Fixos ou Variáveis) para despesas.');
    return;
  }

  if (isNaN(actual)) {
    showEntryMessage('Valor inválido. Use o formato 11650,00 ou 11.650,00.');
    return;
  }

  if (actual < 0) {
    showEntryMessage('O valor não pode ser negativo.');
    return;
  }

  ensureMonth(year, month);
  if (editingId) {
    const entries = data[year][month];
    const idx = entries.findIndex(e => e.id === editingId);
    if (idx !== -1) {
      const oldPaid = !!entries[idx].paid;
      entries[idx] = {
        id: editingId,
        type,
        block,
        category: type === 'despesa' ? category : (entries[idx].category || ''),
        subcat,
        actual,
        paid: oldPaid
      };
      showEntryMessage('Lançamento atualizado com sucesso!', false);
    }
    editingId = null;
    document.getElementById('btnAddEntry').textContent = 'Adicionar lançamento';
    document.getElementById('btnCancelEdit').classList.add('hidden');
  } else {
    const entry = {
      id: Date.now(),
      type,
      block,
      category: type === 'despesa' ? category : '',
      subcat,
      actual,
      paid: false
    };
    data[year][month].push(entry);
    showEntryMessage('Lançamento adicionado!', false);
  }

  saveData();
  resetEntryForm();
  refreshEntryTable();
  updateDashboard();
  updateAnnualReport();
}

function resetEntryForm() {
  document.getElementById('entryType').value = '';
  document.getElementById('entryBlock').value = '';
  document.getElementById('entryBlock').disabled = false;
  document.getElementById('entryCategory').value = '';
  document.getElementById('entrySubcategory').innerHTML = '<option value="">Selecione</option>';
  document.getElementById('entryActual').value = '';
}

function cancelEditEntry() {
  editingId = null;
  document.getElementById('btnAddEntry').textContent = 'Adicionar lançamento';
  document.getElementById('btnCancelEdit').classList.add('hidden');
  resetEntryForm();
}

function refreshEntryTable() {
  const year = document.getElementById('entryYear').value;
  const month = document.getElementById('entryMonth').value;
  const tbody = document.querySelector('#entryTable tbody');
  tbody.innerHTML = '';
  const entries = getMonthEntries(year, month);

  let totalIncome = 0;
  let totalExpense = 0;

  entries.forEach(entry => {
    const tr = document.createElement('tr');
    const isPaid = !!entry.paid;
    const catLabel =
      entry.type === 'despesa'
        ? (entry.category === 'fixo'
            ? 'Custo Fixo'
            : entry.category === 'variavel'
              ? 'Custo Variável'
              : '—')
        : '—';

    tr.innerHTML = `
      <td>${entry.type === 'receita' ? 'Receita' : 'Despesa'}</td>
      <td>${entry.block}</td>
      <td>${catLabel}</td>
      <td>${entry.subcat}</td>
      <td>R$ ${entry.actual.toFixed(2).replace('.', ',')}</td>
      <td class="paid-cell">
        <input type="checkbox"
               class="paid-checkbox"
               data-id="${entry.id}"
               ${isPaid ? 'checked' : ''} />
      </td>
      <td>${isPaid ? 'Pago' : 'Em aberto'}</td>
      <td>
        <button class="btn-small btn-secondary" data-action="edit" data-id="${entry.id}">Editar</button>
        <button class="btn-small btn-danger" data-action="delete" data-id="${entry.id}">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);

    if (entry.type === 'receita') {
      totalIncome += entry.actual;
    } else {
      totalExpense += entry.actual;
    }
  });

  document.getElementById('totalIncome').textContent = formatCurrency(totalIncome);
  document.getElementById('totalExpense').textContent = formatCurrency(totalExpense);

  // Eventos Editar/Excluir
  tbody.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      if (btn.dataset.action === 'edit') {
        editEntry(id);
      } else if (btn.dataset.action === 'delete') {
        deleteEntry(id);
      }
    });
  });

  // Evento: marcar como pago/não pago
  tbody.querySelectorAll('.paid-checkbox').forEach(cb => {
    cb.addEventListener('change', () => {
      const id = Number(cb.dataset.id);
      togglePaidEntry(id, cb.checked);
      // Atualiza a coluna "Situação"
      const row = cb.closest('tr');
      const statusCell = row.querySelectorAll('td')[6]; // índice 6 após inserir Categoria
      if (statusCell) {
        statusCell.textContent = cb.checked ? 'Pago' : 'Em aberto';
      }
      updateDashboard();
    });
  });
}

function editEntry(id) {
  const year = document.getElementById('entryYear').value;
  const month = document.getElementById('entryMonth').value;
  const entries = getMonthEntries(year, month);
  const entry = entries.find(e => e.id === id);
  if (!entry) return;

  editingId = id;
  document.getElementById('entryType').value = entry.type;
  onTypeChange();

  document.getElementById('entryBlock').value = entry.block;
  updateSubcategoryOptions();
  document.getElementById('entrySubcategory').value = entry.subcat;

  if (entry.type === 'despesa') {
    document.getElementById('entryCategory').value = entry.category || '';
  } else {
    document.getElementById('entryCategory').value = '';
  }

  // mostra no campo já formatado como moeda
  document.getElementById('entryActual').value =
    entry.actual.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  document.getElementById('btnAddEntry').textContent = 'Atualizar lançamento';
  document.getElementById('btnCancelEdit').classList.remove('hidden');
}

function deleteEntry(id) {
  if (!confirm('Deseja realmente excluir este lançamento?')) return;
  const year = document.getElementById('entryYear').value;
  const month = document.getElementById('entryMonth').value;
  const entries = getMonthEntries(year, month);
  const idx = entries.findIndex(e => e.id === id);
  if (idx !== -1) {
    entries.splice(idx, 1);
    saveData();
    refreshEntryTable();
    updateDashboard();
    updateAnnualReport();
  }
}

function clearMonthEntries() {
  const year = document.getElementById('entryYear').value;
  const month = document.getElementById('entryMonth').value;
  if (!year || !month) return;
  if (!confirm(`Apagar todos os lançamentos de ${month}/${year}?`)) return;
  ensureMonth(year, month);
  data[year][month] = [];
  saveData();
  refreshEntryTable();
  updateDashboard();
  updateAnnualReport();
}

// Marcar / desmarcar como pago
function togglePaidEntry(id, paid) {
  const year = document.getElementById('entryYear').value;
  const month = document.getElementById('entryMonth').value;
  const entries = getMonthEntries(year, month);
  const entry = entries.find(e => e.id === id);
  if (!entry) return;
  entry.paid = !!paid;
  saveData();
}

// ---- REPLICAR LANÇAMENTOS DO MÊS ANTERIOR ----

function getPreviousYearMonth(year, month) {
  const y = parseInt(year, 10);
  const m = parseInt(month, 10);
  if (isNaN(y) || isNaN(m)) return null;

  if (m === 1) {
    return { year: String(y - 1), month: 12 };
  }
  return { year: String(y), month: m - 1 };
}

function copyPreviousMonthEntries() {
  const year = document.getElementById('entryYear').value;
  const month = parseInt(document.getElementById('entryMonth').value, 10);

  if (!year || !month) {
    showEntryMessage('Selecione Ano e Mês antes de repetir lançamentos.');
    return;
  }

  const prev = getPreviousYearMonth(year, month);
  if (!prev) return;

  const prevEntries = getMonthEntries(prev.year, prev.month);

  if (!prevEntries.length) {
    showEntryMessage('Não há lançamentos no mês anterior para copiar.');
    return;
  }

  ensureMonth(year, month);
  const currentEntries = getMonthEntries(year, month);

  if (currentEntries.length > 0) {
    const ok = confirm(
      'O mês atual já possui lançamentos. Deseja adicionar também os lançamentos do mês anterior?'
    );
    if (!ok) return;
  }

  const cloned = prevEntries.map(e => ({
    id: Date.now() + Math.random(),
    type: e.type,
    block: e.block,
    category: e.category || '',
    subcat: e.subcat,
    actual: e.actual,
    paid: !!e.paid
  }));

  data[year][month] = currentEntries.concat(cloned);
  saveData();
  refreshEntryTable();
  updateDashboard();
  updateAnnualReport();
  showEntryMessage('Lançamentos do mês anterior adicionados com sucesso!', false);
}

// ---- EXPORTAR / IMPORTAR JSON ----

function exportJson() {
  const blob = new Blob([JSON.stringify({ data, customSubcategories }, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'controle-financeiro.json';
  a.click();
  URL.revokeObjectURL(url);
}

function importJson(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const obj = JSON.parse(e.target.result);
      if (obj.data) data = obj.data;
      if (obj.customSubcategories) {
        customSubcategories = obj.customSubcategories;
        BLOCKS = JSON.parse(JSON.stringify(BASE_BLOCKS));
        applyCustomSubcategories();
      }
      saveData();
      saveCustomSubcategories();
      refreshEntryTable();
      updateDashboard();
      updateAnnualReport();
      showEntryMessage('Dados importados com sucesso!', false);
    } catch (err) {
      console.error(err);
      showEntryMessage('Arquivo inválido.', true);
    }
  };
  reader.readAsText(file);
}

// ---- SUBCATEGORIAS PERSONALIZADAS ----

function addCustomSubcategory() {
  const block = document.getElementById('entryBlock').value;
  if (!block) {
    alert('Escolha um bloco antes de adicionar subcategoria.');
    return;
  }
  const name = prompt('Nome da nova subcategoria:');
  if (!name) return;
  if (!BLOCKS[block]) BLOCKS[block] = [];
  if (!BLOCKS[block].includes(name)) {
    BLOCKS[block].push(name);
    if (!customSubcategories[block]) customSubcategories[block] = [];
    customSubcategories[block].push(name);
    saveCustomSubcategories();
    updateSubcategoryOptions();
    document.getElementById('entrySubcategory').value = name;
  }
}

// ---- PÁGINA 2 – DASHBOARD ----

function initDashboardEvents() {
  document.getElementById('dashYear').addEventListener('change', updateDashboard);
  document.getElementById('dashMonth').addEventListener('change', updateDashboard);
  document.getElementById('dashFilter').addEventListener('change', updateDashboard);
}

function syncDashboardAndAnnualSelectors() {
  const year = document.getElementById('entryYear').value;
  const month = document.getElementById('entryMonth').value;
  document.getElementById('dashYear').value = year;
  document.getElementById('dashMonth').value = month;
  document.getElementById('annualYear').value = year;
  updateDashboard();
  updateAnnualReport();
}

function updateDashboard() {
  const year = document.getElementById('dashYear').value;
  const month = document.getElementById('dashMonth').value;
  const filterMode = document.getElementById('dashFilter').value;
  if (!year || !month) return;

  const allEntries = getMonthEntries(year, month);

  // Filtra conforme o modo selecionado (Todos / Pagos / Pendentes)
  let entries = allEntries;
  if (filterMode === 'paid') {
    entries = allEntries.filter(e => !!e.paid);
  } else if (filterMode === 'unpaid') {
    entries = allEntries.filter(e => !e.paid);
  }

  let totalIncome = 0;
  let totalExpense = 0;

  const expenseByBlock = {};
  let totalFixos = 0;
  let totalVariaveis = 0;

  entries.forEach(e => {
    if (e.type === 'receita') {
      totalIncome += e.actual;
    } else {
      totalExpense += e.actual;
      expenseByBlock[e.block] = (expenseByBlock[e.block] || 0) + e.actual;

      if (e.category === 'fixo') totalFixos += e.actual;
      if (e.category === 'variavel') totalVariaveis += e.actual;
    }
  });

  const balance = totalIncome - totalExpense;

  // Saldo acumulado no ano até o mês selecionado (respeitando o filtro)
  let yearBalance = 0;
  for (let m = 1; m <= 12; m++) {
    const listAll = getMonthEntries(year, m);
    let list = listAll;
    if (filterMode === 'paid') {
      list = listAll.filter(e => !!e.paid);
    } else if (filterMode === 'unpaid') {
      list = listAll.filter(e => !e.paid);
    }

    let inc = 0;
    let exp = 0;
    list.forEach(e => {
      if (e.type === 'receita') inc += e.actual;
      else exp += e.actual;
    });
    yearBalance += (inc - exp);
    if (m == month) break;
  }

  document.getElementById('kpiIncome').textContent = formatCurrency(totalIncome);
  document.getElementById('kpiExpense').textContent = formatCurrency(totalExpense);
  document.getElementById('kpiBalance').textContent = formatCurrency(balance);
  document.getElementById('kpiYearBalance').textContent = formatCurrency(yearBalance);

  // Resumo de gastos pagos x em aberto (considera TODO o mês, não só o filtro)
  let totalPaidExpenses = 0;
  let totalUnpaidExpenses = 0;
  allEntries.forEach(e => {
    if (e.type === 'despesa') {
      if (e.paid) totalPaidExpenses += e.actual;
      else totalUnpaidExpenses += e.actual;
    }
  });
  document.getElementById('kpiPaidExpenses').textContent = formatCurrency(totalPaidExpenses);
  document.getElementById('kpiUnpaidExpenses').textContent = formatCurrency(totalUnpaidExpenses);

  const filterInfo = document.getElementById('dashboardFilterInfo');
  if (filterMode === 'all') {
    filterInfo.textContent = 'Filtro: mostrando todos os lançamentos (pagos e pendentes).';
  } else if (filterMode === 'paid') {
    filterInfo.textContent = 'Filtro: mostrando apenas lançamentos marcados como pagos.';
  } else {
    filterInfo.textContent = 'Filtro: mostrando apenas lançamentos pendentes (não pagos).';
  }

  updateDashboardCharts(year, month, expenseByBlock, totalFixos, totalVariaveis);

  const summaryEl = document.getElementById('dashboardSummary');
  if (entries.length === 0) {
    summaryEl.textContent = 'Nenhum lançamento para o período selecionado com o filtro atual.';
    return;
  }

  let mainBlock = null;
  let mainBlockValue = 0;

  Object.entries(expenseByBlock).forEach(([block, value]) => {
    if (value > mainBlockValue) {
      mainBlockValue = value;
      mainBlock = block;
    }
  });

  let percentage = 0;
  if (totalIncome > 0 && mainBlockValue > 0) {
    percentage = (mainBlockValue / totalIncome) * 100;
  }

  summaryEl.innerHTML =
    `Você recebeu <strong>${formatCurrency(totalIncome)}</strong> e gastou ` +
    `<strong>${formatCurrency(totalExpense)}</strong> neste mês (considerando o filtro), ` +
    `resultando em um saldo de <strong>${formatCurrency(balance)}</strong>.<br>` +
    (mainBlock
      ? `O bloco com maior gasto foi <strong>${mainBlock}</strong>, com ` +
        `<strong>${formatCurrency(mainBlockValue)}</strong>` +
        (percentage ? `, o que representa aproximadamente ${percentage.toFixed(1)}% da sua renda filtrada.` : '.')
      : 'Nenhum gasto foi registrado.');
}

function updateDashboardCharts(year, month, expenseByBlock, totalFixos, totalVariaveis) {
  const labelsBlocks = Object.keys(expenseByBlock);
  const valuesBlocks = Object.values(expenseByBlock);

  // 1) Despesas por bloco (barra)
  if (chartExpensesByBlock) chartExpensesByBlock.destroy();
  const ctx1 = document.getElementById('chartExpensesByBlock').getContext('2d');
  chartExpensesByBlock = new Chart(ctx1, {
    type: 'bar',
    data: {
      labels: labelsBlocks,
      datasets: [{
        label: 'Despesas (R$)',
        data: valuesBlocks
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } }
    }
  });

  // 2) Distribuição das despesas (pizza)
  if (chartExpensesDistribution) chartExpensesDistribution.destroy();
  const ctx2 = document.getElementById('chartExpensesDistribution').getContext('2d');
  chartExpensesDistribution = new Chart(ctx2, {
    type: 'doughnut',
    data: {
      labels: labelsBlocks,
      datasets: [{ data: valuesBlocks }]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom' } }
    }
  });

  // 3) Custos Fixos x Variáveis
  if (chartExpensesByCategory) chartExpensesByCategory.destroy();
  const ctxCat = document.getElementById('chartExpensesByCategory').getContext('2d');
  chartExpensesByCategory = new Chart(ctxCat, {
    type: 'doughnut',
    data: {
      labels: ['Custos Fixos', 'Custos Variáveis'],
      datasets: [{
        data: [totalFixos, totalVariaveis]
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom' } }
    }
  });

  // 4) Evolução no ano (linha)
  const monthsLabels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const arrIncome = [];
  const arrExpense = [];
  const arrBalance = [];

  const filterMode = document.getElementById('dashFilter').value;

  for (let m = 1; m <= 12; m++) {
    const allEntries = getMonthEntries(year, m);
    let list = allEntries;
    if (filterMode === 'paid') {
      list = allEntries.filter(e => !!e.paid);
    } else if (filterMode === 'unpaid') {
      list = allEntries.filter(e => !e.paid);
    }

    let inc = 0;
    let exp = 0;
    list.forEach(e => {
      if (e.type === 'receita') inc += e.actual;
      else exp += e.actual;
    });
    arrIncome.push(inc);
    arrExpense.push(exp);
    arrBalance.push(inc - exp);
  }

  if (chartYearEvolution) chartYearEvolution.destroy();
  const ctx3 = document.getElementById('chartYearEvolution').getContext('2d');
  chartYearEvolution = new Chart(ctx3, {
    type: 'line',
    data: {
      labels: monthsLabels,
      datasets: [
        { label: 'Receitas', data: arrIncome },
        { label: 'Despesas', data: arrExpense },
        { label: 'Saldo', data: arrBalance }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom' } },
      scales: { y: { beginAtZero: true } }
    }
  });
}

// ---- PÁGINA 3 – RELATÓRIO ANUAL ----

function initAnnualEvents() {
  document.getElementById('annualYear').addEventListener('change', updateAnnualReport);
}

function updateAnnualReport() {
  const year = document.getElementById('annualYear').value;
  if (!year) return;

  const annualTotalsByBlock = {};
  let totalAnnualExpenses = 0;
  let totalAnnualIncome = 0;

  for (let m = 1; m <= 12; m++) {
    const entries = getMonthEntries(year, m);
    entries.forEach(e => {
      if (e.type === 'receita') {
        totalAnnualIncome += e.actual;
      } else {
        totalAnnualExpenses += e.actual;
        annualTotalsByBlock[e.block] = (annualTotalsByBlock[e.block] || 0) + e.actual;
      }
    });
  }

  const tbody = document.querySelector('#annualTable tbody');
  tbody.innerHTML = '';

  const blocksOrdered = Object.entries(annualTotalsByBlock).sort((a, b) => b[1] - a[1]);
  blocksOrdered.forEach(([block, value]) => {
    const tr = document.createElement('tr');
    const perc = totalAnnualExpenses > 0 ? (value / totalAnnualExpenses) * 100 : 0;
    tr.innerHTML = `
      <td>${block}</td>
      <td>${formatCurrency(value)}</td>
      <td>${perc.toFixed(1)}%</td>
    `;
    tbody.appendChild(tr);
  });

  if (chartAnnualBlocks) chartAnnualBlocks.destroy();
  const ctx = document.getElementById('chartAnnualBlocks').getContext('2d');
  chartAnnualBlocks = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: blocksOrdered.map(([block]) => block),
      datasets: [{
        label: 'Despesas anuais (R$)',
        data: blocksOrdered.map(([, value]) => value)
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true } }
    }
  });

  const saldoAnual = totalAnnualIncome - totalAnnualExpenses;
  let mainBlock = null, mainValue = 0;
  blocksOrdered.forEach(([block, value]) => {
    if (value > mainValue) {
      mainBlock = block;
      mainValue = value;
    }
  });

  const summaryEl = document.getElementById('annualSummary');
  if (totalAnnualIncome === 0 && totalAnnualExpenses === 0) {
    summaryEl.textContent = 'Nenhum lançamento encontrado para este ano.';
  } else {
    summaryEl.innerHTML =
      `No ano de <strong>${year}</strong>, você recebeu ` +
      `<strong>${formatCurrency(totalAnnualIncome)}</strong> e gastou ` +
      `<strong>${formatCurrency(totalAnnualExpenses)}</strong>, ` +
      `resultando em um saldo anual de <strong>${formatCurrency(saldoAnual)}</strong>.<br>` +
      (mainBlock
        ? `O bloco com maior gasto foi <strong>${mainBlock}</strong>, com ` +
          `<strong>${formatCurrency(mainValue)}</strong>.`
        : '');
  }

  const monthlyContainer = document.getElementById('monthlyBlocks');
  monthlyContainer.innerHTML = '';

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril',
    'Maio', 'Junho', 'Julho', 'Agosto',
    'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  for (let m = 1; m <= 12; m++) {
    const entries = getMonthEntries(year, m);
    const monthExpenses = entries.filter(e => e.type === 'despesa');
    if (monthExpenses.length === 0) continue;

    const totalsByBlock = {};
    monthExpenses.forEach(e => {
      totalsByBlock[e.block] = (totalsByBlock[e.block] || 0) + e.actual;
    });

    const details = document.createElement('details');
    details.className = 'month-card';
    const summary = document.createElement('summary');
    summary.textContent = `${monthNames[m - 1]} ${year}`;
    details.appendChild(summary);

    const tableWrapper = document.createElement('div');
    tableWrapper.className = 'table-wrapper';
    const table = document.createElement('table');
    table.innerHTML = `
      <thead>
        <tr>
          <th>Bloco</th>
          <th>Total despesas (R$)</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tb = table.querySelector('tbody');
    Object.entries(totalsByBlock).forEach(([block, value]) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${block}</td>
        <td>${formatCurrency(value)}</td>
      `;
      tb.appendChild(tr);
    });

    tableWrapper.appendChild(table);
    details.appendChild(tableWrapper);
    monthlyContainer.appendChild(details);
  }
}

// ---- FUNÇÕES AUXILIARES ----

// Converte textos como "R$ 11.650,00", "11650,00", "11650.00" em número
function parseCurrencyInput(str) {
  if (!str) return 0;
  str = String(str).trim();

  // Remove "R$", espaços e outros símbolos
  str = str.replace(/[Rr]\$/g, '').replace(/\s/g, '');

  // Remove separadores de milhar (pontos)
  str = str.replace(/\./g, '');

  // Troca vírgula decimal por ponto
  str = str.replace(',', '.');

  const n = Number(str);
  return isNaN(n) ? NaN : n;
}

// Máscara: enquanto digita, formata como 11.650,00
function maskCurrencyInput(event) {
  let value = event.target.value;

  // Mantém só números
  const digits = value.replace(/\D/g, '');
  if (!digits) {
    event.target.value = '';
    return;
  }

  // Últimos 2 dígitos são os centavos
  const number = parseInt(digits, 10) / 100;

  // Formata no padrão brasileiro
  event.target.value = number.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatCurrency(value) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}
