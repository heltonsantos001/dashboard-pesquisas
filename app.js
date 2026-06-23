// URL base da API — definida em config.js (window.APP_CONFIG.API_BASE).
const API_BASE = (window.APP_CONFIG && window.APP_CONFIG.API_BASE) || "http://localhost:3000/api/search";

const state = {
    page: 1,
    limit: 50,
    busca: "",
    dataInicio: "",
    dataFim: "",
    totalPages: 0,
};

const $ = (id) => document.getElementById(id);

function showStatus(msg, isError = false) {
    const el = $("status");
    el.textContent = msg;
    el.classList.toggle("error", isError);
    el.classList.remove("hidden");
    if (!isError) setTimeout(() => el.classList.add("hidden"), 1500);
}

function formatDate(value) {
    if (!value) return "—";
    const d = new Date(value);
    if (isNaN(d)) return "—";
    return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function formatMoney(value) {
    if (value == null) return "—";
    return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function buildQuery(extra = {}) {
    const params = new URLSearchParams();
    if (state.busca) params.set("busca", state.busca);
    if (state.dataInicio) params.set("dataInicio", state.dataInicio);
    if (state.dataFim) params.set("dataFim", `${state.dataFim}T23:59:59`);
    for (const [k, v] of Object.entries(extra)) params.set(k, v);
    return params.toString();
}

async function fetchJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.success) throw new Error(json.message || "Erro na API");
    return json;
}

function renderRank(elId, items) {
    const el = $(elId);
    el.innerHTML = "";
    if (!items || !items.length) {
        el.innerHTML = `<li class="muted">Sem dados</li>`;
        return;
    }
    const max = items[0].value || 1;
    for (const item of items) {
        const li = document.createElement("li");
        const pct = Math.round((item.value / max) * 100);
        li.innerHTML = `
            <span class="label">${escapeHtml(item.label)}</span>
            <span class="value">${item.value}</span>
            <span class="bar"><span style="width:${pct}%"></span></span>`;
        el.appendChild(li);
    }
}

function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
}

async function loadStats() {
    try {
        const { data } = await fetchJSON(`${API_BASE}/stats?${buildQuery()}`);
        $("statTotal").textContent = data.total.toLocaleString("pt-BR");
        $("statSessoes").textContent = data.sessoesUnicas.toLocaleString("pt-BR");
        $("statTermos").textContent = data.termosUnicos.toLocaleString("pt-BR");
        renderRank("topTermos", data.topTermos);
        renderRank("topOrigens", data.topOrigens);
    } catch (err) {
        showStatus(`Erro nas estatísticas: ${err.message}`, true);
    }
}

async function loadTable() {
    const tbody = $("corpoTabela");
    tbody.innerHTML = `<tr><td colspan="8" class="empty">Carregando...</td></tr>`;
    try {
        const json = await fetchJSON(`${API_BASE}?${buildQuery({ page: state.page, limit: state.limit })}`);
        state.totalPages = json.totalPages;

        if (!json.items.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="empty">Nenhuma pesquisa encontrada</td></tr>`;
        } else {
            tbody.innerHTML = "";
            for (const r of json.items) {
                const tr = document.createElement("tr");
                const carrinho = r.itens_carrinho
                    ? `${r.itens_carrinho} item(s) · ${formatMoney(r.valor_carrinho)}`
                    : "—";
                const tela = r.largura_tela ? `${r.largura_tela}×${r.altura_tela}` : "—";
                tr.innerHTML = `
                    <td>${formatDate(r.data_pesquisa)}</td>
                    <td class="term">${escapeHtml(r.pesquisa) || "—"}</td>
                    <td>${escapeHtml(r.titulo) || "—"}</td>
                    <td>${escapeHtml(r.utm_source) || "direto"}</td>
                    <td>${escapeHtml(r.utm_campaign) || "—"}</td>
                    <td>${carrinho}</td>
                    <td>${tela}</td>
                    <td class="mono">${escapeHtml((r.session_id || "—").slice(0, 12))}</td>`;
                tbody.appendChild(tr);
            }
        }

        $("tableInfo").textContent = `${json.total.toLocaleString("pt-BR")} registros`;
        $("pageInfo").textContent = `Página ${json.page} de ${json.totalPages || 1}`;
        $("prev").disabled = json.page <= 1;
        $("next").disabled = json.page >= json.totalPages;
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty">Erro: ${escapeHtml(err.message)}</td></tr>`;
        showStatus(`Erro ao carregar: ${err.message}`, true);
    }
}

async function loadAll() {
    await Promise.all([loadStats(), loadTable()]);
}

function applyFilters() {
    state.busca = $("busca").value.trim();
    state.dataInicio = $("dataInicio").value;
    state.dataFim = $("dataFim").value;
    state.page = 1;
    loadAll();
}

$("aplicar").addEventListener("click", applyFilters);
$("busca").addEventListener("keydown", (e) => { if (e.key === "Enter") applyFilters(); });
$("refresh").addEventListener("click", loadAll);
$("prev").addEventListener("click", () => { if (state.page > 1) { state.page--; loadTable(); } });
$("next").addEventListener("click", () => { if (state.page < state.totalPages) { state.page++; loadTable(); } });

loadAll();
