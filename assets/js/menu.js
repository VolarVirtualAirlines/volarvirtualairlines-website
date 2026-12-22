document.addEventListener("DOMContentLoaded", () => {

    const menuContainer = document.getElementById("menu-container");

    if (!menuContainer) return;

    // V1.1 — Layout premium integrado ao style.css original da Volar.
    // Sem folhas de estilo extras nem alterações nos HTMLs existentes.

    menuContainer.innerHTML = `
        <button
            type="button"
            class="menu-mobile-toggle"
            id="menu-mobile-toggle"
            aria-label="Abrir menu principal"
            aria-controls="menu-principal"
            aria-expanded="false"
        >
            <span></span><span></span><span></span>
        </button>

        <div class="menu-mobile-overlay" id="menu-mobile-overlay"></div>

        <nav class="menu vpm-menu" id="menu-principal" aria-label="Menu principal">
            <div class="menu-mobile-header">
                <div class="menu-mobile-brand">
                    <img src="assets/logo_volar_menu_hamburguer.png" alt="Volar Virtual Airlines" class="menu-mobile-logo">
                </div>
                <button type="button" class="menu-mobile-close" id="menu-mobile-close" aria-label="Fechar menu principal">
                    <i class="fas fa-times" aria-hidden="true"></i>
                </button>
            </div>

            <a href="index.html" data-menu="home">Início</a>

            <div class="menu-dropdown vpm-dropdown" data-vpm-group="volar">
                <a href="#" class="menu-dropdown-toggle" data-menu="volar" aria-expanded="false" aria-controls="vpm-volar">
                    <span>Volar</span><i class="fas fa-chevron-down" aria-hidden="true"></i>
                </a>
                <div class="menu-dropdown-content" id="vpm-volar">
                    <div class="vpm-group-caption">NOSSA COMPANHIA</div>
                    <a href="index.html#sobre-nos" class="vpm-link" style="--vpm-icon:#66dfe4;--vpm-icon-bg:#103f4b">
                        <span class="vpm-icon"><i class="fas fa-circle-info" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Sobre Nós</strong><small>Conheça a essência da Volar</small></span>
                    </a>
                    <a href="index.html#hubs" class="vpm-link" style="--vpm-icon:#70b5ff;--vpm-icon-bg:#123558">
                        <span class="vpm-icon"><i class="fas fa-location-dot" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Hubs Operacionais</strong><small>Nossas bases e conexões</small></span>
                    </a>
                    <a href="index.html#simuladores" class="vpm-link" style="--vpm-icon:#70c9ee;--vpm-icon-bg:#103a50">
                        <span class="vpm-icon"><i class="fas fa-desktop" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Plataformas</strong><small>Ambientes de simulação</small></span>
                    </a>
                    <a href="news.html" class="vpm-link" style="--vpm-icon:#c4a2fa;--vpm-icon-bg:#312747">
                        <span class="vpm-icon"><i class="fas fa-newspaper" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Volar News</strong><small>Notícias e comunicados</small></span>
                    </a>
                    <a href="staff.html" class="vpm-link" style="--vpm-icon:#8ce8b4;--vpm-icon-bg:#153c37">
                        <span class="vpm-icon"><i class="fas fa-users-gear" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Staff</strong><small>A equipe por trás da operação</small></span>
                    </a>
                </div>
            </div>

            <div class="menu-dropdown vpm-dropdown" data-vpm-group="operacoes">
                <a href="#" class="menu-dropdown-toggle" data-menu="operacoes" aria-expanded="false" aria-controls="vpm-operacoes">
                    <span>Operações</span><i class="fas fa-chevron-down" aria-hidden="true"></i>
                </a>
                <div class="menu-dropdown-content" id="vpm-operacoes">
                    <div class="vpm-group-caption">CENTRO OPERACIONAL</div>
                    <a href="volar_live_operations.html" class="vpm-link vpm-featured" style="--vpm-icon:#4be6e4;--vpm-icon-bg:#0a444b">
                        <span class="vpm-icon"><i class="fas fa-satellite-dish" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Volar Live Operations</strong><small>Radar e voos em tempo real</small></span>
                        <span class="vpm-status vpm-status-live"><span class="vpm-pulse"></span>AO VIVO</span>
                    </a>
                    <a href="volar_performance_center_v2.html" class="vpm-link" style="--vpm-icon:#bca4ff;--vpm-icon-bg:#302548">
                        <span class="vpm-icon"><i class="fas fa-chart-line" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Volar Performance Center</strong><small>Indicadores e desempenho</small></span>
                    </a>
                    <a href="volar_weather_center.html" class="vpm-link vpm-featured-weather" style="--vpm-icon:#78d5fd;--vpm-icon-bg:#123c55">
                        <span class="vpm-icon"><i class="fas fa-cloud-sun" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Volar Weather Center</strong><small>METAR e inteligência meteorológica</small></span>
                        <span class="vpm-status vpm-status-new">NOVO</span>
                    </a>
                    <a href="rotas.html" class="vpm-link" style="--vpm-icon:#80b7ff;--vpm-icon-bg:#162f52">
                        <span class="vpm-icon"><i class="fas fa-route" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Rotas Oficiais</strong><small>Malha aérea da companhia</small></span>
                    </a>
                    <a href="ferramentas.html" class="vpm-link" style="--vpm-icon:#f2c785;--vpm-icon-bg:#423527">
                        <span class="vpm-icon"><i class="fas fa-screwdriver-wrench" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Ferramentas Recomendadas</strong><small>Recursos para sua operação</small></span>
                    </a>
                </div>
            </div>

            <div class="menu-dropdown vpm-dropdown" data-vpm-group="divisoes">
                <a href="#" class="menu-dropdown-toggle" data-menu="divisoes" aria-expanded="false" aria-controls="vpm-divisoes">
                    <span>Divisões</span><i class="fas fa-chevron-down" aria-hidden="true"></i>
                </a>
                <div class="menu-dropdown-content" id="vpm-divisoes">
                    <div class="vpm-group-caption">ÁREAS DE ATUAÇÃO</div>
                    <a href="cargo.html" class="vpm-link" style="--vpm-icon:#ffbf7f;--vpm-icon-bg:#433322">
                        <span class="vpm-icon"><i class="fas fa-boxes-stacked" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Volar Cargo</strong><small>Transporte e operações de carga</small></span>
                    </a>
                    <a href="executive.html" class="vpm-link" style="--vpm-icon:#8adfee;--vpm-icon-bg:#153f4c">
                        <span class="vpm-icon"><i class="fas fa-plane-departure" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Volar Executive</strong><small>Aviação executiva</small></span>
                    </a>
                    <a href="vax.html" class="vpm-link" style="--vpm-icon:#caadff;--vpm-icon-bg:#382749">
                        <span class="vpm-icon"><i class="fas fa-graduation-cap" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Volar Academy (VAX)</strong><small>Formação e evolução dos pilotos</small></span>
                    </a>
                </div>
            </div>

            <div class="menu-dropdown vpm-dropdown" data-vpm-group="frota">
                <a href="#" class="menu-dropdown-toggle" data-menu="frota" aria-expanded="false" aria-controls="vpm-frota">
                    <span>Frota</span><i class="fas fa-chevron-down" aria-hidden="true"></i>
                </a>
                <div class="menu-dropdown-content" id="vpm-frota">
                    <div class="vpm-group-caption">AERONAVES E IDENTIDADE</div>
                    <a href="frota.html" class="vpm-link" style="--vpm-icon:#76ddf1;--vpm-icon-bg:#153d4d">
                        <span class="vpm-icon"><i class="fas fa-plane" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Frota Principal VVX</strong><small>Aeronaves da nossa operação</small></span>
                    </a>
                    <a href="frota_vax.html" class="vpm-link" style="--vpm-icon:#c4a6fd;--vpm-icon-bg:#332a4c">
                        <span class="vpm-icon"><i class="fas fa-plane-arrival" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Frota Academy VAX</strong><small>Aeronaves da academia</small></span>
                    </a>
                    <a href="liveries.html" class="vpm-link" style="--vpm-icon:#f2c988;--vpm-icon-bg:#413726">
                        <span class="vpm-icon"><i class="fas fa-palette" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Liveries Oficiais</strong><small>As cores da Volar nos céus</small></span>
                    </a>
                </div>
            </div>

            <a href="volar_pilot_center.html" data-menu="pilotos">Pilotos</a>

            <div class="menu-dropdown vpm-dropdown" data-vpm-group="comunidade">
                <a href="#" class="menu-dropdown-toggle" data-menu="comunidade" aria-expanded="false" aria-controls="vpm-comunidade">
                    <span>Comunidade</span><i class="fas fa-chevron-down" aria-hidden="true"></i>
                </a>
                <div class="menu-dropdown-content" id="vpm-comunidade">
                    <div class="vpm-group-caption">JUNTOS, ALÉM DOS HORIZONTES</div>
                    <a href="index.html#social" class="vpm-link" style="--vpm-icon:#8fd5fa;--vpm-icon-bg:#153950">
                        <span class="vpm-icon"><i class="fas fa-share-nodes" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Redes Sociais</strong><small>Acompanhe nossos canais</small></span>
                    </a>
                    <a href="parceiros.html" class="vpm-link" style="--vpm-icon:#8ce3b7;--vpm-icon-bg:#163d36">
                        <span class="vpm-icon"><i class="fas fa-handshake" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Parceiros</strong><small>Conexões e benefícios exclusivos</small></span>
                    </a>
                    <a href="index.html#links" class="vpm-link" style="--vpm-icon:#d3b2ff;--vpm-icon-bg:#362b49">
                        <span class="vpm-icon"><i class="fas fa-link" aria-hidden="true"></i></span>
                        <span class="vpm-item-copy"><strong>Links Úteis</strong><small>Recursos para os pilotos</small></span>
                    </a>
                </div>
            </div>

            <a href="https://newsky.app/pilot/login" target="_blank" rel="noopener noreferrer" class="btn-va">
                <i class="fas fa-user" aria-hidden="true"></i> Crew Room
            </a>
        </nav>
    `;

    const menu = document.getElementById("menu-principal");
    const botaoAbrir = document.getElementById("menu-mobile-toggle");
    const botaoFechar = document.getElementById("menu-mobile-close");
    const overlay = document.getElementById("menu-mobile-overlay");
    const dropdowns = document.querySelectorAll(".menu-dropdown");

    const mobileAtivo = () => window.matchMedia("(max-width: 1100px)").matches;

    function abrirMenu() {
        menu.classList.add("menu-mobile-open");
        overlay.classList.add("active");
        document.body.classList.add("menu-open");

        botaoAbrir.setAttribute("aria-expanded", "true");
        botaoAbrir.setAttribute("aria-label", "Fechar menu principal");
    }

    function fecharDropdowns() {
        dropdowns.forEach(dropdown => {
            dropdown.classList.remove("mobile-open", "vpm-desktop-open");

            const toggle = dropdown.querySelector(".menu-dropdown-toggle");

            if (toggle) {
                toggle.setAttribute("aria-expanded", "false");
            }
        });
    }

    function fecharMenu() {
        menu.classList.remove("menu-mobile-open");
        overlay.classList.remove("active");
        document.body.classList.remove("menu-open");

        botaoAbrir.setAttribute("aria-expanded", "false");
        botaoAbrir.setAttribute("aria-label", "Abrir menu principal");

        fecharDropdowns();
    }

    botaoAbrir.addEventListener("click", () => {
        if (menu.classList.contains("menu-mobile-open")) {
            fecharMenu();
        } else {
            abrirMenu();
        }
    });

    botaoFechar.addEventListener("click", fecharMenu);
    overlay.addEventListener("click", fecharMenu);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            fecharMenu();
        }
    });

    dropdowns.forEach(dropdown => {
        const toggle = dropdown.querySelector(".menu-dropdown-toggle");

        if (!toggle) return;

        toggle.addEventListener("click", event => {
            event.preventDefault();

            const activeClass = mobileAtivo() ? "mobile-open" : "vpm-desktop-open";
            const estavaAberto = dropdown.classList.contains(activeClass);

            fecharDropdowns();

            if (!estavaAberto) {
                dropdown.classList.add(activeClass);
                toggle.setAttribute("aria-expanded", "true");
            }
        });
    });

    // Fecha um submenu fixado ao clicar fora dele, sem interferir nos links.
    document.addEventListener("click", event => {
        if (!event.target.closest("#menu-principal .menu-dropdown")) fecharDropdowns();
    });

    window.addEventListener("resize", () => {
        if (!mobileAtivo()) {
            fecharMenu();
        }
    });

    let paginaAtual = window.location.pathname.split("/").pop() || "index.html";

    if (!paginaAtual.includes(".")) {
        paginaAtual = `${paginaAtual}.html`;
    }

    const hashAtual = window.location.hash;

    const mapaMenuAtivo = {
        "index.html": "home",
        "news.html": "volar",
        "staff.html": "volar",
        "rotas.html": "operacoes",
        "volar_live_operations.html": "operacoes",
        "volar_performance_center_v2.html": "operacoes",
        "volar_weather_center.html": "operacoes",
        "ferramentas.html": "operacoes",
        "cargo.html": "divisoes",
        "executive.html": "divisoes",
        "vax.html": "divisoes",
        "frota.html": "frota",
        "frota_vax.html": "frota",
        "liveries.html": "frota",
        "volar_pilot_center.html": "pilotos",
        "privacy.html": "volar",
        "terms.html": "volar"
    };

    let menuAtivo = mapaMenuAtivo[paginaAtual];

    if (paginaAtual === "index.html" && hashAtual) {
        if (
            hashAtual === "#mapa" ||
            hashAtual === "#voos-reais" ||
            hashAtual === "#voos-recentes"
        ) {
            menuAtivo = "operacoes";
        }

        if (
            hashAtual === "#social" ||
            hashAtual === "#parceiros" ||
            hashAtual === "#links"
        ) {
            menuAtivo = "comunidade";
        }

        if (
            hashAtual === "#sobre-nos" ||
            hashAtual === "#hubs" ||
            hashAtual === "#simuladores"
        ) {
            menuAtivo = "volar";
        }
    }

    function destacarMenu(nomeMenu) {
        document.querySelectorAll(".menu .active").forEach(item => {
            item.classList.remove("active");
        });

        const itemAtivo = document.querySelector(
            `[data-menu="${nomeMenu}"]`
        );

        if (itemAtivo) {
            itemAtivo.classList.add("active");
        }
    }

    if (menuAtivo) {
        destacarMenu(menuAtivo);
    }

    document.querySelectorAll(".menu a[href]").forEach(link => {
        link.addEventListener("click", function () {
            const href = this.getAttribute("href");

            if (
                mobileAtivo() &&
                href &&
                href !== "#" &&
                !this.classList.contains("menu-dropdown-toggle")
            ) {
                fecharMenu();
            }
        });
    });

    document.querySelectorAll('.menu a[href*="#"]').forEach(link => {
        link.addEventListener("click", function (event) {
            const href = this.getAttribute("href");

            if (!href || !href.includes("#")) return;

            const [pagina, idSecao] = href.split("#");

            let paginaAtualClique =
                window.location.pathname.split("/").pop() || "index.html";

            if (!paginaAtualClique.includes(".")) {
                paginaAtualClique = `${paginaAtualClique}.html`;
            }

            if (pagina && pagina !== paginaAtualClique) return;

            const alvo = document.getElementById(idSecao);

            if (!alvo) return;

            event.preventDefault();

            const navbar = document.querySelector(".navbar");
            const alturaMenu = navbar ? navbar.offsetHeight + Math.max(0, navbar.getBoundingClientRect().top) : 0;

            const posicaoAlvo =
                alvo.getBoundingClientRect().top +
                window.scrollY -
                alturaMenu;

            window.scrollTo({
                top: posicaoAlvo,
                behavior: "smooth"
            });

            let novoMenuAtivo = "home";

            if (
                idSecao === "mapa" ||
                idSecao === "voos-reais" ||
                idSecao === "voos-recentes"
            ) {
                novoMenuAtivo = "operacoes";
            }

            if (
                idSecao === "social" ||
                idSecao === "parceiros" ||
                idSecao === "links"
            ) {
                novoMenuAtivo = "comunidade";
            }

            if (
                idSecao === "sobre-nos" ||
                idSecao === "hubs" ||
                idSecao === "simuladores"
            ) {
                novoMenuAtivo = "volar";
            }

            destacarMenu(novoMenuAtivo);
            history.replaceState(null, "", `#${idSecao}`);

            if (mobileAtivo()) {
                fecharMenu();
            }
        });
    });

    function ajustarAncoraAoCarregar() {
        if (!window.location.hash) return;

        const idSecao = window.location.hash.replace("#", "");
        const alvo = document.getElementById(idSecao);

        if (!alvo) return;

        setTimeout(() => {
            const navbar = document.querySelector(".navbar");
            const alturaMenu = navbar ? navbar.offsetHeight + Math.max(0, navbar.getBoundingClientRect().top) : 0;

            const posicaoAlvo =
                alvo.getBoundingClientRect().top +
                window.scrollY -
                alturaMenu;

            window.scrollTo({
                top: posicaoAlvo,
                behavior: "smooth"
            });
        }, 700);
    }

    ajustarAncoraAoCarregar();

    // VOLAR LANGUAGE CENTER V1.0 — piloto institucional.
    // A lista central evita carregar um tradutor de terceiros nas áreas operacionais
    // ou autenticadas antes de homologar a preservação dos dados técnicos.
    (() => {
        const paginasInstitucionais = new Set([
            "index", "news", "staff", "cargo", "executive", "vax",
            "parceiros", "ferramentas", "privacy", "terms"
        ]);
        const pagina = window.location.pathname.replace(/\/+$/, "")
            .split("/").pop().replace(/\.html$/i, "").toLowerCase() || "index";

        if (!paginasInstitucionais.has(pagina)) return;
        if (document.getElementById("volar-language-center")) return;
        // Este centro usa o widget oficial, não o serviço de tradução nativo do navegador.
        const crewRoom = menu.querySelector(".btn-va");
        if (!crewRoom) return;

        crewRoom.insertAdjacentHTML("beforebegin", `
            <div id="volar-language-center" class="vlc-center notranslate" translate="no">
                <button type="button" id="vlc-toggle" class="vlc-toggle"
                    aria-expanded="false" aria-controls="vlc-panel"
                    aria-label="Idioma / Language" title="Idioma / Language">
                    <i class="fas fa-globe" aria-hidden="true"></i>
                    <span class="vlc-toggle-label">Idioma</span>
                    <i class="fas fa-chevron-down vlc-chevron" aria-hidden="true"></i>
                </button>
                <div id="vlc-panel" class="vlc-panel" hidden>
                    <p class="vlc-heading">Idioma / Language</p>
                    <p class="vlc-description">
                        Tradução automática pelo Google.<br>
                        Automatic translation by Google.
                    </p>
                    <button type="button" id="vlc-activate" class="vlc-activate">
                        Ativar tradução / Enable translation
                    </button>
                    <p id="vlc-status" class="vlc-status" role="status" aria-live="polite"></p>
                    <div id="google_translate_element"></div>
                </div>
            </div>
        `);

        const center = document.getElementById("volar-language-center");
        const toggle = document.getElementById("vlc-toggle");
        const panel = document.getElementById("vlc-panel");
        const activate = document.getElementById("vlc-activate");
        const status = document.getElementById("vlc-status");
        const target = document.getElementById("google_translate_element");
        const navbar = menuContainer.closest(".navbar");
        const storageKey = "volar-language-google-enabled-v1";
        const scriptId = "volar-google-translate-script";
        let state = "idle";
        let loadTimeout = null;
        let widgetInitialized = false;

        if (navbar) navbar.classList.add("vlc-enabled");

        function marcarSemTraducao(node) {
            if (!node) return;
            node.setAttribute("translate", "no");
            node.classList.add("notranslate");
        }

        // Marcas explícitas do menu e dados ao vivo conhecidos da home.
        const marcas = new Set([
            "Volar News", "Volar Live Operations", "Volar Performance Center",
            "Volar Weather Center", "Volar Cargo", "Volar Executive",
            "Volar Academy (VAX)"
        ]);
        menu.querySelectorAll(".vpm-item-copy strong").forEach(node => {
            if (marcas.has(node.textContent.trim())) marcarSemTraducao(node);
        });
        marcarSemTraducao(menu.querySelector('[data-menu="volar"] > span'));
        marcarSemTraducao(crewRoom);

        function protegerDadosConhecidos() {
            document.querySelectorAll(
                "#pilotos-online, .volar-live-home-preview, .vax-live-operations .volar-live-home-preview, .site-footer .footer-copyright strong, .site-footer .footer-brand-description span"
            ).forEach(marcarSemTraducao);
        }

        function traduzirPreferidoNaSessao() {
            try { return sessionStorage.getItem(storageKey) === "1"; }
            catch (_) { return false; }
        }

        function autorizarSessao() {
            try { sessionStorage.setItem(storageKey, "1"); }
            catch (_) { /* Navegação privada ou armazenamento bloqueado. */ }
        }

        // Quando o Google posiciona uma barra superior, acompanha o deslocamento
        // informado ao body. Não ocultamos nem removemos a interface do Google.
        function sincronizarBarraGoogle() {
            if (!navbar) return;
            const top = document.body ? document.body.style.top : "";
            const numero = /^\s*\d+(?:\.\d+)?px\s*$/.test(top)
                ? Math.max(0, parseFloat(top)) : 0;
            navbar.style.setProperty("--vlc-google-top", Math.min(numero, 240) + "px");
        }

        function ajustarEstado(novoEstado, mensagem) {
            state = novoEstado;
            status.textContent = mensagem || "";
            activate.hidden = (novoEstado === "loading" || novoEstado === "ready");
            if (novoEstado === "error") {
                activate.textContent = "Tentar novamente / Retry";
            } else if (novoEstado === "idle") {
                activate.textContent = "Ativar tradução / Enable translation";
            }
            target.setAttribute("aria-busy", novoEstado === "loading" ? "true" : "false");
        }

        function cancelarPrazo() {
            if (loadTimeout !== null) {
                window.clearTimeout(loadTimeout);
                loadTimeout = null;
            }
        }

        function falhaGoogle() {
            if (widgetInitialized) return;
            cancelarPrazo();
            ajustarEstado("error", "Tradutor indisponível. / Translator unavailable.");
        }

        // Callback público exatamente como exigido pelo código oficial.
        window.googleTranslateElementInit = function () {
            if (widgetInitialized) return;
            if (!window.google || !window.google.translate ||
                typeof window.google.translate.TranslateElement !== "function") {
                falhaGoogle();
                return;
            }
            try {
                protegerDadosConhecidos();
                new window.google.translate.TranslateElement(
                    { pageLanguage: "pt" },
                    "google_translate_element"
                );
                widgetInitialized = true;
                cancelarPrazo();
                ajustarEstado("ready", "");
                sincronizarBarraGoogle();
            } catch (error) {
                console.warn("[Volar Language Center] Widget indisponível.", error);
                falhaGoogle();
            }
        };

        function carregarGoogle() {
            if (state === "loading" || widgetInitialized) return;
            protegerDadosConhecidos();
            ajustarEstado("loading", "Carregando... / Loading...");
            if (window.google && window.google.translate &&
                typeof window.google.translate.TranslateElement === "function") {
                window.googleTranslateElementInit();
                return;
            }
            const anterior = document.getElementById(scriptId);
            if (anterior) anterior.remove();

            const scriptExistente = Array.from(document.scripts).find(script =>
                script.src && script.src.includes("translate.google.com/translate_a/element.js")
            );
            loadTimeout = window.setTimeout(falhaGoogle, 15000);

            if (scriptExistente) {
                scriptExistente.addEventListener("load", window.googleTranslateElementInit, { once: true });
                scriptExistente.addEventListener("error", falhaGoogle, { once: true });
                return;
            }

            const script = document.createElement("script");
            script.id = scriptId;
            script.type = "text/javascript";
            script.async = true;
            script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
            script.addEventListener("error", falhaGoogle, { once: true });
            script.addEventListener("load", () => {
                if (!widgetInitialized && window.google && window.google.translate &&
                    typeof window.google.translate.TranslateElement === "function") {
                    window.googleTranslateElementInit();
                }
            }, { once: true });
            document.head.appendChild(script);
        }

        function fecharPainel() {
            panel.hidden = true;
            toggle.setAttribute("aria-expanded", "false");
        }

        toggle.addEventListener("click", () => {
            if (!panel.hidden) {
                fecharPainel();
            } else {
                panel.hidden = false;
                toggle.setAttribute("aria-expanded", "true");
            }
        });

        activate.addEventListener("click", () => {
            autorizarSessao();
            carregarGoogle();
        });

        document.addEventListener("click", event => {
            if (!center.contains(event.target)) fecharPainel();
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !panel.hidden) {
                fecharPainel();
                if (!mobileAtivo() || menu.classList.contains("menu-mobile-open")) toggle.focus();
            }
        });

        if (typeof MutationObserver === "function") {
            new MutationObserver(() => {
                if (mobileAtivo() && !menu.classList.contains("menu-mobile-open")) fecharPainel();
            }).observe(menu, { attributes: true, attributeFilter: ["class"] });
            if (document.body) {
                new MutationObserver(sincronizarBarraGoogle).observe(
                    document.body, { attributes: true, attributeFilter: ["style"] }
                );
            }
        }
        window.addEventListener("resize", sincronizarBarraGoogle);

        // Só faz chamadas ao Google após ativação explícita. A sessão recorda
        // a ativação nas próximas páginas permitidas; o idioma é gerenciado
        // pelo próprio widget, sem manipular os cookies internos do Google.
        ajustarEstado("idle", "");
        if (traduzirPreferidoNaSessao()) {
            window.setTimeout(carregarGoogle, 0);
        }
    })();
});