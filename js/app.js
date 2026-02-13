const STORAGE_KEY = 'hp-mechanics-db-v1';

const initialState = {
  products: [],
  clients: [],
  cash: {
    initialAmount: 0,
    currentSale: [],
    confirmedSales: [],
    withdrawals: [],
    removedEntries: []
  },
  reports: {
    sales: [],
    day: []
  }
};

const state = loadState();
let chart;

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(initialState);
  try {
    return { ...structuredClone(initialState), ...JSON.parse(saved) };
  } catch {
    return structuredClone(initialState);
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

const byId = (id) => document.getElementById(id);
const money = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const nowISO = () => new Date().toISOString();
const nowBR = (dt = new Date()) => new Date(dt).toLocaleString('pt-BR');

function switchSection(id) {
  document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((s) => s.classList.remove('active'));
  byId(id).classList.add('active');
  document.querySelector(`.nav-btn[data-section="${id}"]`).classList.add('active');
}

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchSection(btn.dataset.section));
});

function renderDashboard() {
  const estoqueQtd = state.products.length;
  const clientesQtd = state.clients.length;
  const retiradas = state.cash.withdrawals.reduce((acc, i) => acc + Number(i.value), 0);
  const vendasDia = state.reports.sales.reduce((acc, s) => acc + Number(s.total), 0);
  const lucroPrevisto = state.products.reduce((acc, p) => acc + (Number(p.salePrice) - Number(p.costPrice)), 0);
  const saldo = Number(state.cash.initialAmount) + vendasDia - retiradas;

  const cards = [
    ['Saldo atual em caixa', money(saldo), `Troco inicial: ${money(state.cash.initialAmount)}`],
    ['Produtos em estoque', estoqueQtd, 'Itens ativos para venda'],
    ['Clientes cadastrados', clientesQtd, 'Base de clientes atual'],
    ['Lucro previsto do estoque', money(lucroPrevisto), 'Revenda - custo'],
    ['Retiradas de caixa no dia', money(retiradas), `${state.cash.withdrawals.length} sangria(s)`]
  ];

  byId('dashboardCards').innerHTML = cards.map(([t, v, s]) => `
    <article class="card">
      <p class="metric-title">${t}</p>
      <p class="metric-value">${v}</p>
      <p class="small">${s}</p>
    </article>
  `).join('');

  const data = [Number(state.cash.initialAmount), vendasDia, retiradas, saldo];
  const ctx = byId('dashboardChart');
  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Troco Inicial', 'Vendas do Dia', 'Sangrias', 'Saldo Atual'],
      datasets: [{ label: 'R$', data, backgroundColor: ['#165dff', '#14945a', '#cf1f3b', '#5f37d2'] }]
    },
    options: { responsive: true, plugins: { legend: { display: false } } }
  });
}

function resetProdutoForm() {
  ['produtoId', 'nomeModelo', 'dataEntrada', 'fabricante', 'ns', 'referencia', 'aplicacoes', 'precoCusto', 'precoRevenda'].forEach((id) => byId(id).value = '');
}

byId('produtoForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const payload = {
    id: byId('produtoId').value || crypto.randomUUID(),
    name: byId('nomeModelo').value,
    dateIn: byId('dataEntrada').value,
    manufacturer: byId('fabricante').value,
    ns: byId('ns').value,
    reference: byId('referencia').value,
    applications: byId('aplicacoes').value,
    costPrice: Number(byId('precoCusto').value),
    salePrice: Number(byId('precoRevenda').value)
  };

  const idx = state.products.findIndex((p) => p.id === payload.id);
  if (idx >= 0) state.products[idx] = payload;
  else state.products.push(payload);

  persist();
  resetProdutoForm();
  renderAll();
});

byId('cancelarEdicaoProduto').addEventListener('click', resetProdutoForm);

function renderProdutos() {
  byId('produtosTabela').innerHTML = `
    <tr>
      <th>Nome/Modelo</th><th>Entrada</th><th>Fabricante</th><th>NS</th><th>Referência</th><th>Aplicações</th><th>Custo</th><th>Revenda</th><th>Ações</th>
    </tr>
    ${state.products.map((p) => `
      <tr>
        <td>${p.name}</td>
        <td>${nowBR(p.dateIn)}</td>
        <td>${p.manufacturer}</td>
        <td>${p.ns}</td>
        <td>${p.reference}</td>
        <td>${p.applications}</td>
        <td>${money(p.costPrice)}</td>
        <td>${money(p.salePrice)}</td>
        <td>
          <button data-edit-prod="${p.id}" class="btn-secondary">Editar</button>
          <button data-del-prod="${p.id}" class="btn-danger">Excluir</button>
        </td>
      </tr>
    `).join('')}
  `;

  byId('produtoCaixa').innerHTML = `<option value="">Selecione</option>${state.products.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}`;

  document.querySelectorAll('[data-edit-prod]').forEach((b) => b.onclick = () => {
    const p = state.products.find((x) => x.id === b.dataset.editProd);
    byId('produtoId').value = p.id;
    byId('nomeModelo').value = p.name;
    byId('dataEntrada').value = p.dateIn;
    byId('fabricante').value = p.manufacturer;
    byId('ns').value = p.ns;
    byId('referencia').value = p.reference;
    byId('aplicacoes').value = p.applications;
    byId('precoCusto').value = p.costPrice;
    byId('precoRevenda').value = p.salePrice;
    switchSection('estoque');
  });

  document.querySelectorAll('[data-del-prod]').forEach((b) => b.onclick = () => {
    state.products = state.products.filter((x) => x.id !== b.dataset.delProd);
    persist();
    renderAll();
  });
}

function resetClienteForm() {
  ['clienteId', 'clienteNome', 'clienteWhatsapp', 'clienteTelefone', 'clienteEndereco'].forEach((id) => byId(id).value = '');
  byId('clienteCredito').value = 0;
}

byId('clienteForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const payload = {
    id: byId('clienteId').value || crypto.randomUUID(),
    name: byId('clienteNome').value,
    whatsapp: byId('clienteWhatsapp').value,
    phone: byId('clienteTelefone').value,
    address: byId('clienteEndereco').value,
    credit: Number(byId('clienteCredito').value || 0)
  };
  const idx = state.clients.findIndex((c) => c.id === payload.id);
  if (idx >= 0) state.clients[idx] = payload;
  else state.clients.push(payload);

  persist();
  resetClienteForm();
  renderAll();
});

byId('cancelarEdicaoCliente').addEventListener('click', resetClienteForm);

function renderClientes() {
  byId('clientesTabela').innerHTML = `
    <tr><th>Nome</th><th>WhatsApp</th><th>Telefone</th><th>Endereço</th><th>Crédito</th><th>Ações</th></tr>
    ${state.clients.map((c) => `
      <tr>
        <td>${c.name}</td><td>${c.whatsapp}</td><td>${c.phone}</td><td>${c.address}</td><td>${money(c.credit)}</td>
        <td>
          <button data-edit-cli="${c.id}" class="btn-secondary">Editar</button>
          <button data-del-cli="${c.id}" class="btn-danger">Excluir</button>
        </td>
      </tr>
    `).join('')}
  `;

  byId('clienteCaixa').innerHTML = `<option value="">Sem cliente</option>${state.clients.map((c) => `<option value="${c.id}">${c.name} (${money(c.credit)})</option>`).join('')}`;

  document.querySelectorAll('[data-edit-cli]').forEach((b) => b.onclick = () => {
    const c = state.clients.find((x) => x.id === b.dataset.editCli);
    byId('clienteId').value = c.id;
    byId('clienteNome').value = c.name;
    byId('clienteWhatsapp').value = c.whatsapp;
    byId('clienteTelefone').value = c.phone;
    byId('clienteEndereco').value = c.address;
    byId('clienteCredito').value = c.credit;
    switchSection('clientes');
  });

  document.querySelectorAll('[data-del-cli]').forEach((b) => b.onclick = () => {
    state.clients = state.clients.filter((x) => x.id !== b.dataset.delCli);
    persist();
    renderAll();
  });
}

byId('produtoCaixa').addEventListener('change', () => {
  const p = state.products.find((x) => x.id === byId('produtoCaixa').value);
  byId('valorProdutoCaixa').value = p ? p.salePrice : '';
});

byId('toggleDesconto').addEventListener('change', (e) => {
  byId('descontoLabel').classList.toggle('hidden', !e.target.checked);
});

byId('salvarTroco').addEventListener('click', () => {
  state.cash.initialAmount = Number(byId('trocoInicial').value || 0);
  persist();
  renderAll();
});

byId('adicionarProdutoVenda').addEventListener('click', () => {
  const product = state.products.find((x) => x.id === byId('produtoCaixa').value);
  if (!product) return;

  const desconto = byId('toggleDesconto').checked ? Number(byId('descontoManual').value || 0) : 0;
  const valorFinal = Math.max(0, Number(product.salePrice) - desconto);
  const clientId = byId('clienteCaixa').value;
  const useCredit = byId('usarCreditoCliente').checked;

  if (clientId && useCredit) {
    const client = state.clients.find((c) => c.id === clientId);
    if (client) client.credit = Math.max(0, Number(client.credit) - valorFinal);
  }

  state.cash.currentSale.push({
    id: crypto.randomUUID(),
    type: 'product',
    productId: product.id,
    description: product.name,
    originalValue: Number(product.salePrice),
    discount: desconto,
    value: valorFinal,
    clientId: clientId || null,
    usedCredit: Boolean(clientId && useCredit),
    date: nowISO()
  });

  persist();
  renderAll();
});

byId('adicionarManualVenda').addEventListener('click', () => {
  const description = byId('manualDescricao').value;
  const value = Number(byId('manualValor').value || 0);
  if (!description || value <= 0) return;

  state.cash.currentSale.push({
    id: crypto.randomUUID(),
    type: 'manual',
    description,
    value,
    date: nowISO()
  });

  byId('manualDescricao').value = '';
  byId('manualValor').value = '';
  persist();
  renderAll();
});

byId('adicionarSangria').addEventListener('click', () => {
  const reason = byId('sangriaMotivo').value;
  const value = Number(byId('sangriaValor').value || 0);
  if (!reason || value <= 0) return;

  state.cash.withdrawals.push({ id: crypto.randomUUID(), reason, value, date: nowISO() });
  byId('sangriaMotivo').value = '';
  byId('sangriaValor').value = '';
  persist();
  renderAll();
});

byId('confirmarVenda').addEventListener('click', () => {
  if (!state.cash.currentSale.length) return;
  const total = state.cash.currentSale.reduce((acc, i) => acc + Number(i.value), 0);
  state.cash.confirmedSales.push({
    id: crypto.randomUUID(),
    date: nowISO(),
    items: structuredClone(state.cash.currentSale),
    total
  });
  state.cash.currentSale = [];
  persist();
  renderAll();
});

byId('finalizarVenda').addEventListener('click', () => {
  if (!state.cash.confirmedSales.length) return;

  const total = state.cash.confirmedSales.reduce((acc, s) => acc + Number(s.total), 0);
  const soldProducts = state.cash.confirmedSales.flatMap((s) => s.items.filter((i) => i.type === 'product').map((i) => i.productId));

  state.products = state.products.filter((p) => !soldProducts.includes(p.id));

  state.reports.sales.push({
    id: crypto.randomUUID(),
    date: nowISO(),
    sales: structuredClone(state.cash.confirmedSales),
    withdrawals: structuredClone(state.cash.withdrawals),
    removedEntries: structuredClone(state.cash.removedEntries),
    total
  });

  state.cash.confirmedSales = [];
  state.cash.currentSale = [];
  state.cash.withdrawals = [];
  state.cash.removedEntries = [];
  persist();
  renderAll();
});

byId('irRelatorio').addEventListener('click', () => {
  switchSection('relatorios');
  renderRelatorio();
});

byId('imprimirRelatorio').addEventListener('click', () => window.print());

byId('finalizarDia').addEventListener('click', () => {
  state.reports.day.push({
    id: crypto.randomUUID(),
    date: nowISO(),
    report: structuredClone(state.reports.sales)
  });

  state.cash.initialAmount = 0;
  state.cash.currentSale = [];
  state.cash.confirmedSales = [];
  state.cash.withdrawals = [];
  state.cash.removedEntries = [];
  state.reports.sales = [];

  persist();
  renderAll();
  switchSection('caixa');
});

byId('voltarCaixa').addEventListener('click', () => switchSection('caixa'));

function renderCaixa() {
  byId('listaVendaAtual').innerHTML = state.cash.currentSale.map((i) => `
    <li>
      <span>${i.description} - ${money(i.value)} (${nowBR(i.date)})</span>
      <button data-rem-current="${i.id}" class="btn-danger">Remover</button>
    </li>
  `).join('') || '<li>Nenhuma entrada na venda atual.</li>';

  byId('listaVendasConfirmadas').innerHTML = state.cash.confirmedSales.map((s) => `
    <li>
      <span>Venda ${nowBR(s.date)} - ${s.items.length} item(ns) - Total: ${money(s.total)}</span>
      <button data-rem-sale="${s.id}" class="btn-danger">Remover venda</button>
    </li>
  `).join('') || '<li>Nenhuma venda confirmada em aberto.</li>';

  document.querySelectorAll('[data-rem-current]').forEach((b) => b.onclick = () => {
    const removed = state.cash.currentSale.find((i) => i.id === b.dataset.remCurrent);
    state.cash.currentSale = state.cash.currentSale.filter((i) => i.id !== b.dataset.remCurrent);
    if (removed) state.cash.removedEntries.push({ ...removed, removedAt: nowISO() });
    persist();
    renderAll();
  });

  document.querySelectorAll('[data-rem-sale]').forEach((b) => b.onclick = () => {
    const removedSale = state.cash.confirmedSales.find((i) => i.id === b.dataset.remSale);
    state.cash.confirmedSales = state.cash.confirmedSales.filter((i) => i.id !== b.dataset.remSale);
    if (removedSale) {
      removedSale.items.forEach((item) => state.cash.removedEntries.push({ ...item, removedAt: nowISO() }));
    }
    persist();
    renderAll();
  });
}

function renderRelatorio() {
  const totalVendas = state.reports.sales.reduce((acc, i) => acc + Number(i.total), 0);
  const totalSangria = state.reports.sales.flatMap((r) => r.withdrawals).reduce((acc, i) => acc + Number(i.value), 0);
  const removidas = state.reports.sales.flatMap((r) => r.removedEntries);

  byId('relatorioConteudo').innerHTML = `
    <h3>Resumo do Dia</h3>
    <p><strong>Vendas Finalizadas:</strong> ${state.reports.sales.length}</p>
    <p><strong>Total de Vendas:</strong> ${money(totalVendas)}</p>
    <p><strong>Total de Sangrias:</strong> ${money(totalSangria)}</p>
    <p><strong>Saldo Estimado:</strong> ${money(Number(state.cash.initialAmount) + totalVendas - totalSangria)}</p>

    <h4>Detalhamento de vendas</h4>
    <ul>${state.reports.sales.map((r) => `<li>${nowBR(r.date)} - ${money(r.total)} - ${r.sales.length} venda(s) agrupada(s)</li>`).join('') || '<li>Sem vendas finalizadas.</li>'}</ul>

    <h4>Entradas removidas da venda</h4>
    <ul>${removidas.map((i) => `<li>${i.description} - ${money(i.value)} removida em ${nowBR(i.removedAt)}</li>`).join('') || '<li>Nenhuma entrada removida.</li>'}</ul>
  `;
}

function renderAll() {
  renderProdutos();
  renderClientes();
  renderCaixa();
  renderRelatorio();
  renderDashboard();
}

renderAll();
