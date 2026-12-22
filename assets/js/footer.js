document.addEventListener("DOMContentLoaded", () => {
    const footerContainer = document.getElementById("footer-container");

    if (!footerContainer) return;

    const currentYear = new Date().getFullYear();

    footerContainer.innerHTML = `
        <footer class="site-footer">
            <div class="footer-glow" aria-hidden="true"></div>

            <div class="footer-main">
                <div class="footer-grid">

                    <!-- IDENTIDADE VOLAR -->
                    <div class="footer-brand">
                        <a
                            href="index.html"
                            class="footer-logo-link"
                            aria-label="Página inicial da Volar Virtual Airlines"
                        >
                            <img
                                src="assets/LOGO_WEBSITE.png"
                                alt="Volar Virtual Airlines"
                                class="footer-logo"
                            >
                        </a>

                        <p class="footer-brand-description">
                            Excellence in Virtual Aviation.
                            <span>Fly Beyond.</span>
                        </p>

                        <div class="footer-socials">
                        
                            <!-- COLE O LINK DO DISCORD NO HREF -->
                            <a
                                href="https://discord.gg/fnvf8KYgzy"
                                class="footer-social-icon"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Discord da Volar Virtual Airlines"
                                title="Discord"
                            >
                                <i class="fab fa-discord" aria-hidden="true"></i>
                            </a>
                        
                            <!-- COLE O LINK DO INSTAGRAM NO HREF -->
                            <a
                                href="https://www.instagram.com/sofacockpitcrew/?__pwa=1"
                                class="footer-social-icon"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Instagram da Volar Virtual Airlines"
                                title="Instagram"
                            >
                                <i class="fab fa-instagram" aria-hidden="true"></i>
                            </a>
                        
                            <!-- COLE O LINK DO TIKTOK NO HREF -->
                            <a
                                href="https://www.tiktok.com/@sofacockpitcrew"
                                class="footer-social-icon"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="TikTok da Volar Virtual Airlines"
                                title="TikTok"
                            >
                                <i class="fab fa-tiktok" aria-hidden="true"></i>
                            </a>
                        
                        </div>
                    </div>

                    <!-- NAVEGAÇÃO -->
                    <nav class="footer-column" aria-label="Navegação do rodapé">
                        <h2 class="footer-title">Navegação</h2>

                        <ul class="footer-menu">
                            <li>
                                <a href="index.html">Início</a>
                            </li>

                            <li>
                                <a href="frota.html">Frota</a>
                            </li>

                            <li>
                                <a href="rotas.html">Rotas</a>
                            </li>

                            <li>
                                <!-- COLE O LINK DA PÁGINA DE PILOTOS NO HREF -->
                                <a href="pilotos.html">Pilotos</a>
                            </li>

                            <li>
                                <a href="news.html">Notícias</a>
                            </li>
                        </ul>
                    </nav>

                    <!-- ECOSSISTEMA -->
                    <nav class="footer-column" aria-label="Ecossistema Volar">
                        <h2 class="footer-title">Ecossistema</h2>

                        <ul class="footer-menu">
                            <li>
                                <!-- COLE O LINK EXTERNO DO VOLAR/NEWSKY NO HREF -->
                                <a
                                    href="https://newsky.app/airline/vvx/info"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Volar Virtual Airlines
                                </a>
                            </li>

                            <li>
                                <a href="cargo.html">Volar Cargo</a>
                            </li>

                            <li>
                                <a href="vax.html">Volar Virtual Academy</a>
                            </li>

                            <li>
                                <!-- COLE O LINK EXTERNO DO SayIntentions NO HREF -->
                                <a
                                    href="https://www.sayintentions.ai"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    SayIntentions.AI
                                </a>
                            </li>

                            <li>
                                <!-- COLE O LINK DA VOLAR NA IVAO NO HREF -->
                                <a
                                    href="https://www.ivao.aero"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    IVAO
                                </a>
                            </li>
                        </ul>
                    </nav>

                    <!-- INSTITUCIONAL -->
                    <nav class="footer-column" aria-label="Links institucionais">
                        <h2 class="footer-title">Institucional</h2>

                        <ul class="footer-menu">
                            <li>
                                <a href="privacy.html">
                                    Política de Privacidade
                                </a>
                            </li>

                            <li>
                                <a href="terms.html">
                                    Termos de Uso
                                </a>
                            </li>

                            <li>
                                <a href="staff.html">
                                    Staff
                                </a>
                            </li>

                            <li>
                                <a href="#" id="footer-suporte-link">
                                    Suporte
                                </a>
                            </li>
                        </ul>
                    </nav>

                </div>

                <p class="footer-disclaimer">
                    A Volar Virtual Airlines é uma companhia aérea virtual sem fins lucrativos,
                    dedicada exclusivamente à comunidade de simulação aérea e aos entusiastas da
                    aviação, sem vínculo ou afiliação com companhias aéreas reais.
                </p>
            </div>
            
            <!-- BARRA INFERIOR -->
            <div class="footer-bottom">
                <div class="footer-bottom-content">
            
                    <p class="footer-copyright">
                        © ${currentYear}
                        <strong>Volar Virtual Airlines</strong>
            
                        <span
                            class="footer-separator"
                            aria-hidden="true"
                        >
                            •
                        </span>
            
                        Fly Beyond
            
                        <span
                            class="footer-separator"
                            aria-hidden="true"
                        >
                            •
                        </span>
            
                        ICAO: VVX
                    </p>
            
                    <!-- REDES DE AVIAÇÃO -->
                    <div
                        class="footer-networks"
                        aria-label="Redes de aviação parceiras"
                    >
                        <a
                            href="https://www.ivao.aero"
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="IVAO"
                            title="IVAO"
                        >
                            <img
                                src="assets/partners/IVAO_Logo_White.png"
                                alt="IVAO"
                                class="footer-network-logo footer-network-logo-ivao"
                            >
                        </a>
            
                        <span
                            class="footer-network-divider"
                            aria-hidden="true"
                        ></span>
            
                        <a
                            href="https://vatsim.net"
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="VATSIM"
                            title="VATSIM"
                        >
                            <img
                                src="assets/partners/VATSIM_Logo_White.png"
                                alt="VATSIM"
                                class="footer-network-logo footer-network-logo-vatsim"
                            >
                        </a>
                    </div>
            
                </div>
            </div>

        </footer>
    `;
});
