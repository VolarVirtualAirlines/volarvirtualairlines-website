document.addEventListener("DOMContentLoaded", async () => {
    const tabela = document.getElementById("corpo-tabela-rotas");
    const filtroOrigem = document.getElementById("filtro-origem");
    const filtroDestino = document.getElementById("filtro-destino");
    const filtroTipo = document.getElementById("filtro-tipo");
    const filtroAeronave = document.getElementById("filtro-aeronave");
    const btnFiltrar = document.getElementById("btn-filtrar-rotas");
    const btnLimpar = document.getElementById("btn-limpar-rotas");

    const loadingRotas = document.getElementById("loading-rotas");
    const loadingBarra = document.getElementById("loading-barra");
    const loadingPercentual = document.getElementById("loading-percentual");
    const conteudoRotas = document.getElementById("conteudo-rotas");

    // Estado da paginação: filtros e navegação são independentes.
    const porPagina = document.getElementById("rotas-por-pagina");
    const paginacaoTopo = document.getElementById("rotas-paginacao-topo");
    const paginacaoRodape = document.getElementById("rotas-paginacao-rodape");
    const resumo = document.getElementById("rotas-paginacao-resumo");
    const resumoRodape = document.getElementById("rotas-paginacao-resumo-rodape");
    const navegadores = [];
    const paginacaoDisponivel = Boolean(porPagina && paginacaoTopo && paginacaoRodape && resumo && resumoRodape);
    const opcoesPagina = new Set(["10", "20", "50", "100", "todas"]);
    const numeroBR = new Intl.NumberFormat("pt-BR");

    let rotas = [];
    let rotasFiltradas = [];
    let paginaAtual = 1;
    let tamanhoPagina = paginacaoDisponivel ? "20" : "todas";
    let carregado = false;
    let progresso = 0;

    // Valor inicial em toda nova visita.
    if (paginacaoDisponivel) {
        porPagina.value = tamanhoPagina;
        inicializarPaginadores();
    }

    function separarCSV(linha) {
        const valores = [];
        let valorAtual = "";
        let dentroAspas = false;

        for (let i = 0; i < linha.length; i++) {
            const char = linha[i];

            if (char === '"') {
                dentroAspas = !dentroAspas;
                continue;
            }

            if (char === "," && !dentroAspas) {
                valores.push(valorAtual.trim());
                valorAtual = "";
                continue;
            }

            valorAtual += char;
        }

        valores.push(valorAtual.trim());
        return valores;
    }

    function listarAeronaves(airframes) {
        return String(airframes || "")
            .split(",")
            .map(aeronave => aeronave.trim())
            .filter(aeronave => aeronave);
    }

    function obterClasseChip(aeronave) {
        const codigo = String(aeronave).toUpperCase();

        if (codigo.startsWith("E19")) return "aircraft-chip-embraer";

        if (codigo.startsWith("A2")) return "aircraft-chip-airbus";
        if (codigo.startsWith("A3")) return "aircraft-chip-airbus";
        if (codigo.startsWith("BCS3")) return "aircraft-chip-airbus";

        if (codigo.startsWith("B7")) return "aircraft-chip-boeing";
        if (codigo.startsWith("B3")) return "aircraft-chip-boeing";

        if (codigo.startsWith("F100")) return "aircraft-chip-fokker";

        return "aircraft-chip-default";
    }

    // Os valores da malha entram na tabela como texto, não como HTML executável.
    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[c]);
    }

    const intervaloLoading = setInterval(() => {
        if (progresso < 90) {
            progresso += Math.floor(Math.random() * 8) + 3;
            if (progresso > 90) progresso = 90;

            loadingBarra.style.width = `${progresso}%`;
            loadingPercentual.textContent = `${progresso}%`;
        }
    }, 180);

    function finalizarLoading() {
        progresso = 100;
        loadingBarra.style.width = "100%";
        loadingPercentual.textContent = "100%";

        setTimeout(() => {
            loadingRotas.style.display = "none";
            conteudoRotas.classList.remove("conteudo-rotas-oculto");
        }, 1200);
    }

    try {
        const resposta = await fetch("assets/data/routes.csv");
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        const texto = await resposta.text();

        const linhas = texto
            .split(/\r?\n/)
            .map(l => l.trim())
            .filter(l => l && !l.startsWith("#"));

        if (!linhas.length) throw new Error("Malha vazia.");
        const cabecalho = separarCSV(linhas[0]).map(c => c.trim());
        if (["number", "dep", "arr", "type", "duration", "airframes", "active"]
            .some(c => !cabecalho.includes(c))) {
            throw new Error("Cabeçalho da malha inválido.");
        }
        const dados = linhas.slice(1);

        rotas = dados.map(linha => {
            const valores = separarCSV(linha);
            const rota = {};

            cabecalho.forEach((coluna, i) => {
                rota[coluna] = valores[i] ? valores[i].trim() : "";
            });

            return rota;
        });

        carregado = true;
        popularFiltroAeronaves();
        renderizarRotas();

        await new Promise(resolve => setTimeout(resolve, 1000));

        clearInterval(intervaloLoading);
        finalizarLoading();

    } catch (erro) {
        clearInterval(intervaloLoading);
        carregado = false;
        if (paginacaoDisponivel) {
            paginacaoTopo.hidden = true;
            paginacaoRodape.hidden = true;
        }

        console.error("Erro ao carregar routes.csv:", erro);

        loadingRotas.style.display = "none";
        conteudoRotas.classList.remove("conteudo-rotas-oculto");

        tabela.innerHTML = `
            <tr>
                <td colspan="6">Não foi possível carregar as rotas oficiais.</td>
            </tr>
        `;
    }

    function rotaEstaAtiva(rota) {
        const ativo = String(rota.active || "").toLowerCase();
        return ativo === "true" || ativo === "1" || ativo === "yes" || ativo === "active";
    }

    function popularFiltroAeronaves() {
        const aeronavesSet = new Set();

        rotas
            .filter(rotaEstaAtiva)
            .forEach(rota => {
                listarAeronaves(rota.airframes).forEach(aeronave => {
                    aeronavesSet.add(aeronave);
                });
            });

        const aeronaves = [...aeronavesSet].sort();

        filtroAeronave.innerHTML = `
            <option value="todas">Todas as Aeronaves</option>
        `;

        aeronaves.forEach(aeronave => {
            const opcao = document.createElement("option");
            opcao.value = aeronave.toLowerCase();
            opcao.textContent = aeronave;
            filtroAeronave.append(opcao);
        });
    }

    function formatarDuracao(minutos) {
        const totalMinutos = parseInt(minutos, 10);

        if (isNaN(totalMinutos)) {
            return "N/D";
        }

        const horas = Math.floor(totalMinutos / 60);
        const mins = totalMinutos % 60;

        return `${String(horas).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
    }

    function gerarChipsAeronaves(airframes) {
        const aeronaves = listarAeronaves(airframes);

        if (aeronaves.length === 0) {
            return `<span class="aircraft-chip aircraft-chip-default">Todos</span>`;
        }

        return aeronaves.map(aeronave => {
            const classe = obterClasseChip(aeronave);

            return `
                <span class="aircraft-chip ${classe}">
                    ${escaparHTML(aeronave)}
                </span>
            `;
        }).join("");
    }

    // Aplica os filtros existentes exclusivamente sobre a malha completa.
    // Usado no carregamento, ao filtrar ou limpar. Trocar página não refiltra.
    function renderizarRotas() {
        if (!carregado) return;
        const origem = filtroOrigem.value.toLowerCase().trim();
        const destino = filtroDestino.value.toLowerCase().trim();
        const tipo = filtroTipo.value.toLowerCase();
        const aeronave = filtroAeronave.value.toLowerCase();

        rotasFiltradas = rotas.filter(rota => {
            const dep = String(rota.dep || "").toLowerCase();
            const arr = String(rota.arr || "").toLowerCase();
            const tipoRota = String(rota.type || "").toLowerCase();

            const aeronavesRota = listarAeronaves(rota.airframes)
                .map(a => a.toLowerCase());

            const passaOrigem = !origem || dep.includes(origem);
            const passaDestino = !destino || arr.includes(destino);
            const passaTipo = tipo === "todos" || tipoRota === tipo;
            const passaAeronave = aeronave === "todas" || aeronavesRota.includes(aeronave);

            return (
                passaOrigem &&
                passaDestino &&
                passaTipo &&
                passaAeronave &&
                rotaEstaAtiva(rota)
            );
        });

        const totalRotas = rotas.filter(rotaEstaAtiva).length;

        const totalPax = rotas.filter(r =>
            rotaEstaAtiva(r) &&
            String(r.type || "").toLowerCase() === "pax"
        ).length;

        const totalCargo = rotas.filter(r =>
            rotaEstaAtiva(r) &&
            String(r.type || "").toLowerCase() === "cargo"
        ).length;

        document.getElementById("total-rotas").textContent = totalRotas;
        document.getElementById("total-pax").textContent = totalPax;
        document.getElementById("total-cargo").textContent = totalCargo;
        document.getElementById("total-filtrado").textContent = rotasFiltradas.length;

        paginaAtual = 1;
        renderizarPagina();
    }

    function totalPaginas() {
        if (!rotasFiltradas.length) return 0;
        return tamanhoPagina === "todas" ? 1 : Math.ceil(rotasFiltradas.length / Number(tamanhoPagina));
    }

    function inicializarPaginadores() {
        document.querySelectorAll("[data-rotas-pager]").forEach(nav => {
            const criarBotao = (simbolo, texto, destino) => {
                const botao = document.createElement("button");
                botao.type = "button";
                botao.textContent = simbolo;
                botao.title = texto;
                botao.setAttribute("aria-label", texto);
                botao.setAttribute("aria-controls", "corpo-tabela-rotas");
                botao.addEventListener("click", () => navegar(destino(), nav));
                return botao;
            };

            const primeiro = criarBotao("«", "Primeira página", () => 1);
            const anterior = criarBotao("‹", "Página anterior", () => paginaAtual - 1);
            const proximo = criarBotao("›", "Próxima página", () => paginaAtual + 1);
            const ultimo = criarBotao("»", "Última página", totalPaginas);
            const label = document.createElement("label");
            label.className = "rotas-pagination-page-label";
            const palavra = document.createElement("span");
            palavra.className = "rotas-pagination-page-word";
            palavra.textContent = "Página";
            const seletor = document.createElement("select");
            seletor.setAttribute("aria-label", "Selecionar página");
            seletor.setAttribute("aria-controls", "corpo-tabela-rotas");
            seletor.addEventListener("change", () => navegar(Number(seletor.value), nav));
            const contador = document.createElement("span");
            label.append(palavra, seletor, contador);
            nav.append(primeiro, anterior, label, proximo, ultimo);
            navegadores.push({nav, primeiro, anterior, proximo, ultimo, seletor, contador, quantidade: -1});
        });
    }

    function navegar(pagina, nav) {
        if (!carregado) return;
        const total = totalPaginas();
        if (!total || !Number.isInteger(pagina)) return;
        const proxima = Math.max(1, Math.min(total, pagina));
        if (proxima === paginaAtual) return;
        paginaAtual = proxima;
        renderizarPagina();
        // Navegar pelo rodapé volta à primeira linha da nova página.
        if (paginacaoRodape.contains(nav)) {
            const topo = navegadores.find(n => paginacaoTopo.contains(n.nav));
            topo?.seletor.focus({preventScroll: true});
            paginacaoTopo.scrollIntoView({
                block: "start",
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
            });
        }
    }

    function atualizarPaginacao(inicio, fim, total, paginas) {
        if (!paginacaoDisponivel) return;
        paginacaoTopo.hidden = false;
        paginacaoRodape.hidden = paginas <= 1;
        const mensagem = total
            ? `Exibindo ${numeroBR.format(inicio)}–${numeroBR.format(fim)} de ${numeroBR.format(total)} ${total === 1 ? "rota" : "rotas"}`
            : "Nenhuma rota encontrada";
        resumo.textContent = mensagem;
        resumoRodape.textContent = mensagem;

        for (const n of navegadores) {
            if (n.quantidade !== paginas) {
                const fragmento = document.createDocumentFragment();
                if (!paginas) {
                    const opcao = document.createElement("option");
                    opcao.value = "0";
                    opcao.textContent = "—";
                    fragmento.append(opcao);
                } else {
                    for (let i = 1; i <= paginas; i++) {
                        const opcao = document.createElement("option");
                        opcao.value = String(i);
                        opcao.textContent = numeroBR.format(i);
                        fragmento.append(opcao);
                    }
                }
                n.seletor.replaceChildren(fragmento);
                n.quantidade = paginas;
            }
            n.seletor.value = String(paginas ? paginaAtual : 0);
            n.contador.textContent = `de ${numeroBR.format(paginas)}`;
            n.seletor.disabled = paginas <= 1;
            n.primeiro.disabled = n.anterior.disabled = !paginas || paginaAtual <= 1;
            n.proximo.disabled = n.ultimo.disabled = !paginas || paginaAtual >= paginas;
        }
    }

    function renderizarPagina() {
        const total = rotasFiltradas.length;
        const paginas = totalPaginas();
        paginaAtual = Math.max(1, Math.min(paginaAtual, paginas || 1));
        const limite = tamanhoPagina === "todas" ? total : Number(tamanhoPagina);
        const inicio = (paginaAtual - 1) * limite;
        const fim = Math.min(inicio + limite, total);

        if (total === 0) {
            tabela.innerHTML = `
                <tr>
                    <td colspan="6">Nenhuma rota encontrada para os filtros selecionados.</td>
                </tr>
            `;
            atualizarPaginacao(0, 0, 0, 0);
            return;
        }

        // Renderiza apenas as linhas da página atual. Os cards continuam a
        // mostrar a quantidade total de rotas ativas ou filtradas.
        tabela.innerHTML = rotasFiltradas.slice(inicio, fim).map(rota => {
            const aeronavesHTML = gerarChipsAeronaves(rota.airframes);

            return `
                <tr>
                    <td class="coluna-voo">
                        <span class="flight-number">VVX${escaparHTML(rota.number)}</span>
                    </td>
                    <td>🛫 <span style="color: #4ade80;">${escaparHTML(rota.dep)}</span></td>
                    <td>🛬 <span style="color: #f97316;">${escaparHTML(rota.arr)}</span></td>
                    <td>${rota.type === "cargo" ? "📦 Cargo" : "👥 Passageiros"}</td>
                    <td>${formatarDuracao(rota.duration)}</td>
                    <td class="coluna-aeronaves">${aeronavesHTML}</td>
                </tr>
            `;
        }).join("");

        atualizarPaginacao(inicio + 1, fim, total, paginas);
    }

    if (paginacaoDisponivel) porPagina.addEventListener("change", () => {
        tamanhoPagina = opcoesPagina.has(porPagina.value) ? porPagina.value : "20";
        porPagina.value = tamanhoPagina;
        paginaAtual = 1;
        if (carregado) renderizarPagina();
    });

    btnFiltrar.addEventListener("click", renderizarRotas);

    btnLimpar.addEventListener("click", () => {
        filtroOrigem.value = "";
        filtroDestino.value = "";
        filtroTipo.value = "todos";
        filtroAeronave.value = "todas";
        renderizarRotas();
    });

    filtroOrigem.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            renderizarRotas();
        }
    });

    filtroDestino.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            renderizarRotas();
        }
    });

    filtroTipo.addEventListener("change", renderizarRotas);
    filtroAeronave.addEventListener("change", renderizarRotas);
});
