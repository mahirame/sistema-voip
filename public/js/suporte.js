// ==========================================
// MÓDULO NOC / SUPORTE - INET TELECOM
// Versão Profissional (v2.0)
// ==========================================

// 1. AUTH & SETUP
const token = localStorage.getItem('token_inet');
const usuario = JSON.parse(localStorage.getItem('usuario_inet') || '{}');

if (!token) {
    window.location.href = '/login.html';
} else {
    const elNome = document.getElementById('nomeUsuario');
    if(elNome) elNome.innerText = usuario.nome;
}

function logout() { 
    localStorage.removeItem('token_inet'); 
    window.location.href = '/login.html'; 
}

// 2. UTILITÁRIOS
// Ativa máscara no campo de busca
const campoBusca = document.getElementById('campoBusca');
if (typeof applyFixedMask === 'function' && campoBusca) {
    applyFixedMask(campoBusca);
}

// Função de Copiar para Área de Transferência (UX)
window.copiar = function(idElemento) {
    const input = document.getElementById(idElemento);
    if (!input) return;

    input.select();
    input.setSelectionRange(0, 99999); // Mobile fix
    
    navigator.clipboard.writeText(input.value).then(() => {
        // Feedback visual: borda verde pisca
        const originalBorder = input.classList.contains('border-red-500') ? 'border-red-500' : 'border-slate-700';
        input.classList.remove('border-slate-700', 'border-red-500');
        input.classList.add('border-green-500', 'text-green-400');
        
        setTimeout(() => {
            input.classList.remove('border-green-500', 'text-green-400');
            input.classList.add(originalBorder);
        }, 600);
    });
}

let listaGlobal = [];

// 3. CORE: CARREGAR DADOS
async function carregarGeral() {
    let termo = campoBusca.value;
    try {
        const res = await fetch(`/api/suporte/geral?termo=${termo}`);
        listaGlobal = await res.json();
        atualizarKPIs(listaGlobal);
        renderizar(listaGlobal);
    } catch(e) { 
        console.error("Erro no painel:", e); 
    }
}

function atualizarKPIs(lista) {
    const incidentes = lista.filter(i => i.status === 'manutencao').length;
    const fila = lista.filter(i => i.status === 'aguardando_config').length;
    const ativos = lista.filter(i => i.status === 'ativo').length;

    const ids = { kpiManutencao: incidentes, kpiFila: fila, kpiAtivos: ativos };
    for (const [id, val] of Object.entries(ids)) {
        const el = document.getElementById(id);
        if(el) el.innerText = val;
    }
}

// 4. RENDERIZAÇÃO (CARDS)
function renderizar(lista) {
    const grid = document.getElementById('lista-cards');
    const filtroStatus = document.getElementById('filtroStatus').value;
    grid.innerHTML = '';

    const listaFiltrada = lista.filter(item => {
        if(filtroStatus === 'todos') return true;
        return item.status === filtroStatus;
    });

    if(listaFiltrada.length === 0) { 
        grid.innerHTML = `
            <div class="col-span-full flex flex-col items-center justify-center py-16 text-slate-500 border-2 border-dashed border-slate-800 rounded-xl bg-slate-900/30">
                <svg class="w-10 h-10 mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                <p>Nenhum registro encontrado.</p>
            </div>`; 
        return; 
    }

    listaFiltrada.forEach(item => {
        let statusConfig = {
            border: 'border-slate-700',
            badgeClass: 'bg-slate-700 text-slate-400 border-slate-600',
            badgeText: 'DISPONÍVEL'
        };
        let botoes = '';

        const nomeCliente = item.nome_cliente || 'Sem Nome Definido';
        const numeroVisual = typeof formatFixedBR === 'function' ? formatFixedBR(item.numero) : item.numero;

        // --- LÓGICA DE ESTADOS ---
        
        // 1. FILA DE ATIVAÇÃO
        if (item.status === 'aguardando_config') {
            statusConfig = {
                border: 'border-amber-500',
                badgeClass: 'bg-amber-900/30 text-amber-500 border-amber-500/30',
                badgeText: 'PENDENTE'
            };
            
            // Trava de Portabilidade
            let bloqueado = false;
            let btnText = "CONFIGURAR";
            let btnClass = "bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-900/20";
            
            if (item.tipo_venda === 'portabilidade' && item.data_liberacao) {
                const hoje = new Date();
                const dataPort = new Date(item.data_liberacao);
                hoje.setHours(0,0,0,0);
                dataPort.setHours(0,0,0,0);
                
                if (dataPort > hoje) {
                    bloqueado = true;
                    const dia = dataPort.getDate().toString().padStart(2, '0');
                    const mes = (dataPort.getMonth()+1).toString().padStart(2, '0');
                    btnText = `AGUARDE ${dia}/${mes}`;
                    btnClass = "bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed";
                }
            }

            botoes = bloqueado 
                ? `<button disabled class="w-full ${btnClass} py-2.5 rounded-lg font-bold text-xs flex justify-center items-center gap-2 transition-all">
                     <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg> ${btnText}
                   </button>`
                : `<button onclick="abrirFinalizar(${item.id}, '${item.numero}', 'ativacao')" class="w-full ${btnClass} py-2.5 rounded-lg font-bold text-xs flex justify-center items-center gap-2 transition-all hover:-translate-y-0.5">
                     <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg> ${btnText}
                   </button>`;
        } 
        // 2. INCIDENTE (MANUTENÇÃO)
        else if (item.status === 'manutencao') {
            statusConfig = {
                border: 'border-red-600',
                badgeClass: 'bg-red-900/30 text-red-500 border-red-500/30',
                badgeText: 'MANUTENÇÃO'
            };
            botoes = `
            <button onclick="abrirFinalizar(${item.id}, '${item.numero}', 'conserto')" class="w-full bg-green-600 hover:bg-green-500 text-white py-2.5 rounded-lg font-bold text-xs shadow-lg shadow-green-900/20 flex justify-center items-center gap-2 transition-all hover:-translate-y-0.5">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                RESOLVER
            </button>`;
        }
        // 3. ATIVO
        else if (item.status === 'ativo') {
            statusConfig = {
                border: 'border-green-600',
                badgeClass: 'bg-green-900/30 text-green-400 border-green-500/30',
                badgeText: 'ATIVO'
            };
            botoes = `
            <button onclick="abrirProblema(${item.id}, '${item.numero}')" class="w-full border border-slate-700 text-slate-400 hover:text-red-400 hover:border-red-500/50 hover:bg-red-500/10 py-2.5 rounded-lg font-bold text-xs flex justify-center items-center gap-2 transition-all">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                REPORTAR PROBLEMA
            </button>`;
        }

        // HTML DO CARD
        grid.innerHTML += `
            <div class="bg-slate-800 rounded-xl border-l-4 ${statusConfig.border} shadow-lg p-5 hover:bg-slate-750 transition-all group relative overflow-hidden">
                <div class="flex justify-between items-start mb-4">
                    <span class="${statusConfig.badgeClass} px-2 py-1 rounded text-[10px] font-bold tracking-wider border">${statusConfig.badgeText}</span>
                    <button onclick="verHistorico(${item.id})" class="text-slate-500 hover:text-blue-400 text-xs flex items-center gap-1 transition-colors px-2 py-1 hover:bg-slate-700 rounded-md">
                        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                        Histórico
                    </button>
                </div>
                
                <h3 class="text-2xl font-mono text-white font-bold mb-4 tracking-tight">${numeroVisual}</h3>
                
                ${item.status !== 'disponivel' ? `
                    <div class="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 mb-5 text-xs space-y-2">
                        <div>
                            <p class="text-slate-500 uppercase text-[10px] font-bold mb-0.5">Cliente</p>
                            <p class="font-bold text-white text-sm truncate" title="${nomeCliente}">${nomeCliente}</p>
                        </div>
                        <div class="flex justify-between border-t border-slate-800 pt-2 mt-2">
                            <div>
                                <p class="text-slate-500 uppercase text-[10px]">ID IXC</p>
                                <p class="font-mono text-slate-300">${item.ixc_cliente_id}</p>
                            </div>
                            ${item.tipo_venda === 'portabilidade' ? `
                                <div class="text-right">
                                    <p class="text-blue-500 uppercase text-[10px] font-bold">Portabilidade</p>
                                    <p class="font-mono text-blue-400 font-bold">${new Date(item.data_liberacao).toLocaleDateString('pt-BR')}</p>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                ` : '<div class="h-24"></div>'}

                <div class="mt-auto pt-3 border-t border-slate-700/50">
                    ${botoes}
                </div>
            </div>
        `;
    });
}

// 5. INTERATIVIDADE (MODAIS)
window.abrirProblema = function(id, num) { 
    document.getElementById('idProb').value = id; 
    document.getElementById('numProb').innerText = num; 
    document.getElementById('modalProblema').classList.remove('hidden'); 
}

window.confirmarProblema = async function() { 
    const id = document.getElementById('idProb').value; 
    const motivo = document.getElementById('motivoProb').value; 
    if(!motivo) return alert("Descreva o motivo técnico!"); 
    
    await fetch('/api/suporte/manutencao', { 
        method: 'PUT', headers: {'Content-Type': 'application/json'}, 
        body: JSON.stringify({ id, acao: 'quebrar', motivo }) 
    }); 
    
    document.getElementById('modalProblema').classList.add('hidden'); 
    document.getElementById('motivoProb').value = ''; 
    carregarGeral(); 
}

window.abrirFinalizar = function(id, num, tipo) { 
    document.getElementById('idFin').value = id; 
    document.getElementById('numFin').innerText = num; 
    document.getElementById('tipoFin').value = tipo; 
    
    const areaSip = document.getElementById('areaSip');
    
    if (tipo === 'ativacao') {
        if(areaSip) areaSip.classList.remove('hidden');
        const sipClean = num.replace(/\D/g, ''); 
        const elUser = document.getElementById('sipUser');
        const elPass = document.getElementById('sipPass');
        if(elUser) elUser.value = sipClean;
        if(elPass) elPass.value = 'inet24';
    } else {
        if(areaSip) areaSip.classList.add('hidden');
    }
    document.getElementById('modalFinalizar').classList.remove('hidden'); 
}

window.confirmarFinalizacao = async function() { 
    const id = document.getElementById('idFin').value; 
    const protocolo = document.getElementById('protoFin').value; 
    const tipo = document.getElementById('tipoFin').value; 
    const sipUser = document.getElementById('sipUser')?.value || '';
    const sipPass = document.getElementById('sipPass')?.value || '';

    if(!protocolo) return alert("Informe o protocolo!"); 
    
    let url = tipo === 'ativacao' ? '/api/suporte/finalizar' : '/api/suporte/manutencao';
    let body = tipo === 'ativacao' 
        ? { id, protocolo, sip_usuario: sipUser, sip_senha: sipPass }
        : { id, acao: 'consertar', motivo: protocolo };
    
    await fetch(url, { 
        method: 'PUT', headers: {'Content-Type': 'application/json'}, 
        body: JSON.stringify(body) 
    }); 
    
    document.getElementById('modalFinalizar').classList.add('hidden'); 
    document.getElementById('protoFin').value = ''; 
    carregarGeral(); 
}

window.verHistorico = async function(id) { 
    document.getElementById('modalHistorico').classList.remove('hidden'); 
    const div = document.getElementById('conteudoHistorico'); 
    div.innerHTML = '<div class="text-center text-slate-500 py-10 animate-pulse">Carregando dados...</div>'; 
    
    try { 
        const res = await fetch(`/api/numeros/${id}/historico`); 
        const logs = await res.json(); 
        div.innerHTML = ''; 
        
        if(logs.length === 0) { 
            div.innerHTML = '<div class="text-center text-slate-500 py-10">Nenhum registro histórico.</div>'; 
            return; 
        } 
        
        div.innerHTML = '<div class="relative border-l-2 border-slate-800 ml-3 space-y-8 pb-4"></div>'; 
        const timeline = div.firstElementChild; 
        
        logs.forEach(log => { 
            let config = { color: 'text-blue-400', icon: 'I', border: 'border-slate-700' };
            if(log.acao === 'venda') config = { color: 'text-green-400', icon: 'V', border: 'border-green-900' };
            if(log.acao === 'ativacao') config = { color: 'text-amber-400', icon: 'A', border: 'border-amber-900' };
            if(log.acao === 'incidente') config = { color: 'text-red-400', icon: '!', border: 'border-red-900' };
            if(log.acao === 'resolucao') config = { color: 'text-green-500', icon: 'R', border: 'border-green-900' };
            
            const data = new Date(log.data_evento).toLocaleString('pt-BR'); 
            
            timeline.innerHTML += `
            <div class="ml-8 relative">
                <span class="absolute -left-[41px] bg-slate-900 border-2 ${config.border} rounded-full w-8 h-8 flex items-center justify-center text-xs font-bold ${config.color}">${config.icon}</span>
                <div class="flex justify-between items-baseline mb-1">
                    <h4 class="font-bold ${config.color} uppercase text-xs tracking-widest">${log.acao}</h4>
                    <span class="text-[10px] text-slate-600 font-mono">${data}</span>
                </div>
                <div class="bg-slate-900 p-3 rounded-lg border border-slate-800 text-sm text-slate-400 leading-relaxed shadow-sm">
                    ${log.detalhes}
                </div>
            </div>`; 
        }); 
    } catch (error) { 
        div.innerHTML = 'Erro de conexão.'; 
    } 
}

// Start
carregarGeral();
let timeout;
document.getElementById('campoBusca').addEventListener('input', () => { 
    clearTimeout(timeout); 
    timeout = setTimeout(carregarGeral, 500); 
});
document.getElementById('filtroStatus').addEventListener('change', () => { 
    renderizar(listaGlobal); 
});