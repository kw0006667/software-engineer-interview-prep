import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import { buildHomeHash, buildSiteHash, parseHashRoute, type ShellRoute, type SiteId } from './router';
import { siteMap, sites, type SiteDefinition } from './sites';

const LAST_SITE_KEY = 'portal:last-site';
const LAST_HOME_SCROLL_KEY = 'portal:last-home-scroll';
const THEME_KEY = 'portal:theme';
const FRAME_TIMEOUT_MS = 12000;

type FrameStatus = 'idle' | 'loading' | 'ready' | 'error';
type PortalTheme = 'light' | 'dark';

interface FrameRecord {
  status: FrameStatus;
  loaded: boolean;
  retryToken: number;
  timeoutId?: number;
}

@customElement('portal-app')
export class PortalApp extends LitElement {
  static styles = css`
    :host {
      display: block;
      min-height: 100dvh;
      --shell-radius: 28px;
      --header-height: 76px;
      --primary-bg: #0f172a;
      --primary-text: #f8fafc;
      color: var(--shell-strong);
    }

    :host([data-theme='light']) {
      --shell-bg: rgba(255, 255, 255, 0.84);
      --shell-border: rgba(15, 23, 42, 0.08);
      --shell-panel: rgba(255, 255, 255, 0.76);
      --shell-muted: rgba(15, 23, 42, 0.58);
      --shell-strong: rgba(15, 23, 42, 0.96);
      --shell-shadow: 0 24px 70px rgba(148, 163, 184, 0.2);
      --surface-soft: rgba(15, 23, 42, 0.035);
      --surface-soft-strong: rgba(15, 23, 42, 0.055);
      --surface-card-top: rgba(255, 255, 255, 0.76);
      --surface-card-bottom: rgba(248, 250, 252, 0.94);
      --ghost-bg: rgba(255, 255, 255, 0.58);
      --ghost-border: rgba(15, 23, 42, 0.08);
      --menu-bg: rgba(255, 255, 255, 0.96);
      --frame-base: linear-gradient(180deg, rgba(255, 255, 255, 0.84), rgba(248, 250, 252, 0.94));
      --frame-bg: #ffffff;
      --hero-overlay:
        radial-gradient(circle at top left, rgba(255, 255, 255, 0.72), transparent 38%),
        linear-gradient(160deg, rgba(141, 176, 255, 0.24), rgba(255, 255, 255, 0));
      --ambient-a: linear-gradient(135deg, rgba(81, 132, 255, 0.14), rgba(81, 132, 255, 0));
      --ambient-b: linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(16, 185, 129, 0));
      --icon-text: #0f172a;
      --overlay-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.76), rgba(241, 245, 249, 0.62));
    }

    :host([data-theme='dark']) {
      --shell-bg: rgba(9, 12, 18, 0.9);
      --shell-border: rgba(255, 255, 255, 0.08);
      --shell-panel: rgba(255, 255, 255, 0.045);
      --shell-muted: rgba(236, 241, 248, 0.64);
      --shell-strong: rgba(248, 250, 252, 0.96);
      --shell-shadow: 0 26px 80px rgba(0, 0, 0, 0.34);
      --surface-soft: rgba(255, 255, 255, 0.04);
      --surface-soft-strong: rgba(255, 255, 255, 0.06);
      --surface-card-top: rgba(255, 255, 255, 0.05);
      --surface-card-bottom: rgba(255, 255, 255, 0.03);
      --ghost-bg: rgba(255, 255, 255, 0.05);
      --ghost-border: rgba(255, 255, 255, 0.08);
      --menu-bg: rgba(10, 13, 19, 0.97);
      --frame-base: linear-gradient(180deg, rgba(255, 255, 255, 0.025), rgba(255, 255, 255, 0.01));
      --frame-bg: #0b0f14;
      --hero-overlay:
        radial-gradient(circle at top left, rgba(255, 255, 255, 0.18), transparent 38%),
        linear-gradient(160deg, rgba(61, 96, 166, 0.35), rgba(10, 12, 18, 0));
      --ambient-a: linear-gradient(135deg, rgba(81, 132, 255, 0.18), rgba(81, 132, 255, 0));
      --ambient-b: linear-gradient(135deg, rgba(238, 129, 88, 0.14), rgba(238, 129, 88, 0));
      --icon-text: #f8fafc;
      --overlay-bg: linear-gradient(180deg, rgba(7, 10, 16, 0.76), rgba(7, 10, 16, 0.48));
    }

    * {
      box-sizing: border-box;
    }

    a {
      color: inherit;
      text-decoration: none;
    }

    button {
      font: inherit;
    }

    .app-shell {
      min-height: 100dvh;
      padding: 24px;
      position: relative;
    }

    .app-shell::before,
    .app-shell::after {
      border-radius: 999px;
      content: '';
      filter: blur(70px);
      position: fixed;
      z-index: 0;
    }

    .app-shell::before {
      background: var(--ambient-a);
      height: 320px;
      left: -80px;
      top: -40px;
      width: 320px;
    }

    .app-shell::after {
      background: var(--ambient-b);
      bottom: -120px;
      height: 380px;
      right: -120px;
      width: 380px;
    }

    .shell-inner {
      display: flex;
      flex-direction: column;
      margin: 0 auto;
      max-width: 1440px;
      min-height: calc(100dvh - 48px);
      position: relative;
      z-index: 1;
    }

    .home-layout {
      display: flex;
      flex: 1;
      min-height: 0;
    }

    .rail-panel,
    .viewer-shell {
      backdrop-filter: blur(18px);
      background: var(--shell-bg);
      border: 1px solid var(--shell-border);
      border-radius: var(--shell-radius);
      box-shadow: var(--shell-shadow);
    }

    .viewer-stage,
    .frame-state,
    .home-footer {
      position: relative;
      z-index: 1;
    }

    .home-footer {
      margin-top: auto;
    }

    .eyebrow {
      color: var(--shell-muted);
      font-family: 'IBM Plex Mono', monospace;
      font-size: 0.72rem;
      letter-spacing: 0.12em;
      margin: 0 0 8px;
      text-transform: uppercase;
    }

    .hero-title {
      font-size: clamp(1.55rem, 2.5vw, 2.2rem);
      letter-spacing: -0.04em;
      line-height: 1.05;
      margin: 0;
      max-width: 14ch;
    }

    .hero-copy {
      color: var(--shell-muted);
      font-size: clamp(0.88rem, 0.96vw, 0.94rem);
      line-height: 1.5;
      margin: 8px 0 0;
      max-width: 56ch;
    }

    .hero-actions {
      align-items: center;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 18px;
    }

    .primary-button,
    .secondary-button,
    .mini-link,
    .site-cta,
    .header-link {
      align-items: center;
      border-radius: 999px;
      display: inline-flex;
      gap: 10px;
      justify-content: center;
      transition:
        transform 180ms ease,
        border-color 180ms ease,
        background-color 180ms ease,
        color 180ms ease,
        opacity 180ms ease;
      white-space: nowrap;
    }

    .primary-button,
    .secondary-button,
    .site-cta,
    .header-link {
      border: 1px solid transparent;
      min-height: 46px;
      padding: 0 18px;
    }

    .primary-button {
      background: var(--primary-bg);
      color: var(--primary-text);
      font-weight: 700;
    }

    .secondary-button,
    .header-link {
      background: var(--ghost-bg);
      border-color: var(--ghost-border);
      color: var(--shell-strong);
    }

    .mini-link {
      border: 1px solid var(--ghost-border);
      color: var(--shell-muted);
      font-size: 0.9rem;
      min-height: 34px;
      padding: 0 12px;
    }

    .primary-button:hover,
    .secondary-button:hover,
    .mini-link:hover,
    .site-cta:hover,
    .header-link:hover,
    .site-tab:hover {
      transform: translateY(-1px);
    }

    .home-top {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      justify-content: space-between;
      padding: 2px 4px 0;
    }

    .home-intro {
      max-width: 62ch;
    }

    .home-top-actions {
      align-items: center;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .rail-panel {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 14px;
      min-height: 100%;
      padding: 18px;
    }

    .rail-heading {
      align-items: end;
      display: flex;
      gap: 12px;
      justify-content: space-between;
      padding: 2px 4px 4px;
    }

    .rail-heading h2 {
      font-size: 1rem;
      letter-spacing: 0.02em;
      margin: 0;
    }

    .rail-heading p {
      color: var(--shell-muted);
      font-size: 0.9rem;
      margin: 6px 0 0;
    }

    .site-list {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .site-card {
      background: linear-gradient(180deg, var(--surface-card-top), var(--surface-card-bottom));
      border: 1px solid var(--ghost-border);
      border-radius: 24px;
      overflow: hidden;
      padding: 18px;
      position: relative;
    }

    .site-card::before {
      background: linear-gradient(90deg, var(--accent), transparent 48%);
      content: '';
      height: 2px;
      left: 0;
      opacity: 0.75;
      position: absolute;
      right: 0;
      top: 0;
    }

    .site-card-header {
      align-items: center;
      display: flex;
      gap: 14px;
      justify-content: space-between;
    }

    .site-brand {
      align-items: center;
      display: flex;
      gap: 12px;
      min-width: 0;
    }

    .site-icon {
      align-items: center;
      background: color-mix(in srgb, var(--accent) 18%, var(--surface-card-top));
      border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--ghost-border));
      border-radius: 16px;
      color: var(--icon-text);
      display: inline-flex;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 0.8rem;
      height: 42px;
      justify-content: center;
      letter-spacing: 0.08em;
      width: 42px;
    }

    .site-name {
      font-size: 1rem;
      font-weight: 700;
      line-height: 1.25;
      margin: 0;
    }

    .site-short {
      color: var(--shell-muted);
      font-size: 0.88rem;
      margin: 4px 0 0;
    }

    .site-description {
      color: var(--shell-muted);
      font-size: 0.94rem;
      line-height: 1.68;
      margin: 16px 0 20px;
      min-height: 3.2em;
    }

    .site-card-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .site-cta {
      background: color-mix(in srgb, var(--accent) 12%, var(--surface-card-top));
      border-color: color-mix(in srgb, var(--accent) 40%, var(--ghost-border));
      color: var(--shell-strong);
      font-weight: 600;
    }

    .site-cta.secondary {
      background: var(--ghost-bg);
      border-color: var(--ghost-border);
      color: var(--shell-strong);
    }

    .home-footer {
      color: var(--shell-muted);
      display: flex;
      justify-content: space-between;
      padding: 4px 4px 0;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 0.78rem;
      gap: 12px;
      text-transform: uppercase;
    }

    .reader-layout {
      display: flex;
      flex: 1;
      min-height: calc(100dvh - 48px);
    }

    .shell-brand {
      align-items: center;
      display: flex;
      gap: 14px;
      min-width: 0;
    }

    .brand-mark {
      align-items: center;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 18px;
      display: inline-flex;
      height: 42px;
      justify-content: center;
      width: 42px;
    }

    .brand-copy {
      min-width: 0;
    }

    .brand-title {
      display: block;
      font-size: 0.95rem;
      font-weight: 700;
      line-height: 1.1;
    }

    .brand-subtitle {
      color: var(--shell-muted);
      display: block;
      font-size: 0.85rem;
      margin-top: 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .site-tab,
    .menu-link,
    .waffle-button {
      align-items: center;
      background: var(--ghost-bg);
      border: 1px solid var(--ghost-border);
      border-radius: 999px;
      color: var(--shell-muted);
      cursor: pointer;
      display: inline-flex;
      gap: 10px;
      transition:
        border-color 180ms ease,
        background-color 180ms ease,
        color 180ms ease,
        transform 180ms ease;
    }

    .site-tab.active {
      background: color-mix(in srgb, var(--accent) 16%, var(--surface-card-top));
      border-color: color-mix(in srgb, var(--accent) 44%, var(--ghost-border));
      color: var(--shell-strong);
    }

    .site-tab-badge {
      align-items: center;
      background: var(--surface-soft-strong);
      border-radius: 999px;
      display: inline-flex;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 0.76rem;
      height: 28px;
      justify-content: center;
      min-width: 28px;
      padding: 0 10px;
    }

    .site-tab-label {
      display: flex;
      flex-direction: column;
      gap: 2px;
      line-height: 1.1;
      text-align: left;
    }

    .site-tab-label strong {
      font-size: 0.92rem;
      font-weight: 700;
    }

    .site-tab-label span {
      color: inherit;
      font-size: 0.76rem;
      opacity: 0.72;
    }

    .viewer-shell {
      display: grid;
      grid-template-rows: auto 1fr;
      flex: 1;
      min-height: calc(100dvh - 48px);
      overflow: hidden;
      padding: 12px;
    }

    .viewer-header {
      align-items: center;
      display: grid;
      gap: 16px;
      grid-template-columns: minmax(0, 1fr) auto;
      justify-content: space-between;
      min-width: 0;
      padding: 8px 10px 12px;
    }

    .viewer-meta {
      min-width: 0;
    }

    .viewer-kicker {
      color: var(--shell-muted);
      display: block;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 0.78rem;
      letter-spacing: 0.12em;
      margin-bottom: 6px;
      text-transform: uppercase;
    }

    .viewer-title {
      align-items: center;
      display: flex;
      flex-wrap: wrap;
      font-size: clamp(1.16rem, 1.45vw, 1.48rem);
      gap: 10px;
      margin: 0;
    }

    .viewer-title-text {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }

    .menu-wrap {
      align-items: center;
      display: flex;
      gap: 10px;
      justify-content: flex-end;
      position: relative;
      z-index: 9;
    }

    .menu-backdrop {
      appearance: none;
      background: rgba(255, 255, 255, 0.01);
      border: 0;
      cursor: default;
      inset: 0;
      margin: 0;
      padding: 0;
      position: fixed;
      z-index: 7;
    }

    .waffle-button {
      height: 48px;
      justify-content: center;
      min-width: 48px;
      padding: 0 14px;
    }

    .waffle-button:hover,
    .menu-link:hover {
      transform: translateY(-1px);
    }

    .waffle-dots {
      display: grid;
      gap: 3px;
      grid-template-columns: repeat(3, 1fr);
      width: 15px;
    }

    .waffle-dots span {
      aspect-ratio: 1;
      background: currentColor;
      border-radius: 999px;
      display: block;
      opacity: 0.9;
      width: 3px;
    }

    .waffle-label {
      color: var(--shell-strong);
      font-size: 0.9rem;
      font-weight: 600;
    }

    .menu-panel {
      background: var(--menu-bg);
      border: 1px solid var(--ghost-border);
      border-radius: 24px;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.44);
      opacity: 0;
      padding: 14px;
      pointer-events: none;
      position: absolute;
      right: 0;
      top: calc(100% + 10px);
      transform: translateY(-8px);
      transition:
        opacity 180ms ease,
        transform 180ms ease,
        visibility 180ms ease;
      visibility: hidden;
      width: min(420px, calc(100vw - 44px));
      z-index: 8;
    }

    .menu-panel.open {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0);
      visibility: visible;
    }

    .menu-section + .menu-section {
      border-top: 1px solid var(--ghost-border);
      margin-top: 12px;
      padding-top: 12px;
    }

    .menu-section-title {
      color: var(--shell-muted);
      font-family: 'IBM Plex Mono', monospace;
      font-size: 0.76rem;
      letter-spacing: 0.1em;
      margin: 0 0 10px;
      text-transform: uppercase;
    }

    .menu-sites {
      display: grid;
      gap: 10px;
    }

    .site-tab {
      justify-content: flex-start;
      min-height: 58px;
      padding: 0 14px;
      width: 100%;
    }

    .menu-links {
      display: grid;
      gap: 10px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .menu-link {
      justify-content: center;
      min-height: 42px;
      padding: 0 14px;
    }

    .viewer-stage {
      background: var(--frame-base);
      border: 1px solid var(--ghost-border);
      border-radius: 22px;
      min-height: 420px;
      overflow: hidden;
      position: relative;
    }

    .frame-stack {
      height: 100%;
      min-height: 0;
      position: relative;
      width: 100%;
    }

    .frame-pane {
      inset: 0;
      opacity: 0;
      pointer-events: none;
      position: absolute;
      transition: opacity 220ms ease;
      visibility: hidden;
    }

    .frame-pane.active {
      opacity: 1;
      pointer-events: auto;
      visibility: visible;
      z-index: 2;
    }

    iframe {
      background: var(--frame-bg);
      border: 0;
      display: block;
      height: 100%;
      width: 100%;
    }

    .frame-state {
      align-items: center;
      background: var(--overlay-bg);
      display: flex;
      inset: 0;
      justify-content: center;
      padding: 24px;
      position: absolute;
      text-align: center;
      transition: opacity 180ms ease, visibility 180ms ease;
      z-index: 4;
    }

    .frame-state.hidden {
      opacity: 0;
      pointer-events: none;
      visibility: hidden;
    }

    .state-panel {
      background: var(--shell-panel);
      border: 1px solid var(--ghost-border);
      border-radius: 24px;
      max-width: 420px;
      padding: 26px 24px;
    }

    .state-panel h3 {
      font-size: 1.15rem;
      margin: 0 0 10px;
    }

    .state-panel p {
      color: var(--shell-muted);
      line-height: 1.65;
      margin: 0;
    }

    .state-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: center;
      margin-top: 18px;
    }

    .loading-dot {
      animation: pulse 1.35s ease-in-out infinite;
      border-radius: 999px;
      box-shadow: 0 0 0 8px color-mix(in srgb, var(--accent) 8%, transparent);
      display: inline-flex;
      height: 14px;
      margin-bottom: 18px;
      width: 14px;
      background: var(--accent);
    }

    .back-home {
      align-items: center;
      color: var(--shell-muted);
      display: inline-flex;
      font-size: 0.9rem;
      gap: 8px;
    }

    .back-home:hover {
      color: var(--shell-strong);
    }

    @keyframes pulse {
      0%,
      100% {
        opacity: 0.55;
        transform: scale(0.92);
      }

      50% {
        opacity: 1;
        transform: scale(1.04);
      }
    }

    @media (max-width: 1180px) {
      .site-list {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 820px) {
      .app-shell {
        padding: 14px;
      }

      .shell-inner {
        min-height: calc(100dvh - 28px);
      }

      .home-layout,
      .reader-layout {
        min-height: calc(100dvh - 28px);
      }

      .rail-panel,
      .viewer-shell {
        border-radius: 24px;
      }

      .home-footer,
      .home-top {
        flex-direction: column;
        align-items: flex-start;
      }

      .hero-title {
        font-size: clamp(1.34rem, 6vw, 1.75rem);
        max-width: 16ch;
      }

      .hero-copy {
        font-size: 0.84rem;
        line-height: 1.45;
      }

      .hero-actions {
        margin-top: 10px;
      }

      .rail-panel {
        gap: 12px;
        min-height: 100%;
        padding: 14px;
      }

      .viewer-shell {
        min-height: calc(100dvh - 28px);
        padding: 10px;
      }

      .viewer-header {
        align-items: flex-start;
        grid-template-columns: 1fr auto;
        padding: 6px 6px 10px;
      }

      .viewer-title {
        align-items: flex-start;
        flex-direction: column;
        gap: 8px;
      }

      .viewer-title-text {
        align-items: flex-start;
        width: 100%;
      }

      .waffle-button {
        min-width: 44px;
        padding: 0 12px;
      }

      .waffle-label {
        display: none;
      }

      .menu-panel {
        -webkit-backdrop-filter: blur(22px) saturate(1.08);
        backdrop-filter: blur(22px) saturate(1.08);
        background: color-mix(in srgb, var(--menu-bg) 0%, white 22%);
        right: -2px;
        width: min(360px, calc(100vw - 36px));
      }

      .menu-links {
        grid-template-columns: 1fr;
      }

      .site-tab-label span {
        display: none;
      }
    }
  `;

  @state()
  private route: ShellRoute = this.initialRoute();

  @state()
  private frameState: Record<SiteId, FrameRecord> = this.buildInitialFrameState();

  @state()
  private menuOpen = false;

  @state()
  private theme: PortalTheme = this.initialTheme();

  private homeScrollRestored = false;

  connectedCallback(): void {
    super.connectedCallback();
    this.applyTheme();
    window.addEventListener('hashchange', this.handleHashChange);
    window.addEventListener('beforeunload', this.handleBeforeUnload);
    window.addEventListener('keydown', this.handleWindowKeydown);
  }

  disconnectedCallback(): void {
    window.removeEventListener('hashchange', this.handleHashChange);
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    window.removeEventListener('keydown', this.handleWindowKeydown);

    Object.values(this.frameState).forEach((record) => {
      if (record.timeoutId) {
        window.clearTimeout(record.timeoutId);
      }
    });

    super.disconnectedCallback();
  }

  protected firstUpdated(): void {
    if (this.route.view === 'home') {
      this.restoreHomeScroll();
    } else {
      this.ensureFrameRequested(this.route.siteId);
    }
  }

  protected updated(changedProperties: Map<string, unknown>): void {
    if (changedProperties.has('route')) {
      if (this.route.view === 'home') {
        this.restoreHomeScroll();
      } else {
        this.homeScrollRestored = false;
        this.ensureFrameRequested(this.route.siteId);
      }
    }

    if (changedProperties.has('theme')) {
      this.applyTheme();
    }
  }

  render() {
    return html`
      <div
        class="app-shell"
        style=${this.currentSite ? `--accent:${this.currentSite.accent};` : '--accent:#7aa2ff;'}
      >
        <div class="shell-inner">
          ${this.route.view === 'home' ? this.renderHome() : this.renderReader()}
        </div>
      </div>
    `;
  }

  private renderHome() {
    return html`
      <section class="home-layout">
        <section class="rail-panel">
          <div class="home-top">
            <div class="home-intro">
              <p class="eyebrow">Software Engineer Interview Prep</p>
              <h1 class="hero-title">Software Engineer Interview Prep</h1>
              <p class="hero-copy">
                這個 portal 整合了 Lit Framework、前端工程、系統設計、資料結構與演算法四條學習主線，
                方便你在面試準備時快速切換不同主題。
              </p>
            </div>

            <div class="home-top-actions">
              ${this.renderThemeToggle()}
              <a class="primary-button" href=${buildSiteHash(this.resumeSite.id)}>
                進入 ${this.resumeSite.shortTitle}
              </a>
              <a class="secondary-button" href=${this.resumeSite.siteUrl} target="_blank" rel="noreferrer">
                直接開啟目前站點
              </a>
            </div>
          </div>

          <div class="rail-heading">
            <div>
              <h2>Portal Index</h2>
              <p>從同一個面板直接切到任一主題，或打開原始 repo。</p>
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="viewer-status">4 sites</span>
              <a class="mini-link" href="https://github.com/kw0006667" target="_blank" rel="noreferrer">
                GitHub Profile
              </a>
            </div>
          </div>

          <div class="site-list">
            ${sites.map((site) => this.renderSiteCard(site))}
          </div>

          <div class="home-footer">
            <span>Hash router ready</span>
            <span>GitHub Pages ready</span>
          </div>
        </section>
      </section>
    `;
  }

  private renderSiteCard(site: SiteDefinition) {
    return html`
      <article class="site-card" style=${`--accent:${site.accent};`}>
        <div class="site-card-header">
          <div class="site-brand">
            <span class="site-icon">${site.icon}</span>
            <div>
              <h3 class="site-name">${site.title}</h3>
              <p class="site-short">${site.shortTitle}</p>
            </div>
          </div>
          <a class="mini-link" href=${site.siteUrl} target="_blank" rel="noreferrer">Open</a>
        </div>

        <p class="site-description">${site.description}</p>

        <div class="site-card-actions">
          <a class="site-cta" href=${buildSiteHash(site.id)}>在 Portal 內閱讀</a>
          <a class="site-cta secondary" href=${site.repoUrl} target="_blank" rel="noreferrer">
            Repo
          </a>
        </div>
      </article>
    `;
  }

  private renderReader() {
    const currentSite = this.currentSite;

    if (!currentSite) {
      return html`
        <section class="reader-layout">
          <div class="viewer-shell">
            <div class="viewer-header">
              <div class="shell-brand">
                <button class="header-link" @click=${this.goHome}>返回首頁</button>
              </div>
            </div>
            <div class="state-panel">
              <h3>找不到對應站點</h3>
              <p>目前的 route 沒有對應到 registry 內的 site，已回退到入口頁。</p>
            </div>
          </div>
        </section>
      `;
    }

    return html`
      <section class="reader-layout">
        <section class="viewer-shell">
          ${this.menuOpen
            ? html`<button
                class="menu-backdrop"
                @click=${this.closeMenu}
                aria-label="Close portal menu"
              ></button>`
            : nothing}
          <div class="viewer-header">
            <div class="viewer-meta">
              <span class="viewer-kicker">Embedded Reading Surface</span>
              <div class="viewer-title">
                <span class="viewer-title-text">
                  <a class="back-home" href=${buildHomeHash()} @click=${this.handleHomeLinkClick}>← Home</a>
                  <span>${currentSite.title}</span>
                </span>
              </div>
            </div>

            <div class="menu-wrap">
              ${this.renderThemeToggle(true)}
              <button
                class="waffle-button"
                @click=${this.toggleMenu}
                aria-expanded=${this.menuOpen ? 'true' : 'false'}
                aria-haspopup="true"
                aria-label="Open portal menu"
              >
                <span class="waffle-dots" aria-hidden="true">
                  <span></span><span></span><span></span>
                  <span></span><span></span><span></span>
                  <span></span><span></span><span></span>
                </span>
                <span class="waffle-label">Menu</span>
              </button>

              <div class=${`menu-panel ${this.menuOpen ? 'open' : ''}`}>
                <section class="menu-section">
                  <p class="menu-section-title">Switch Site</p>
                  <div class="menu-sites" aria-label="站點切換">
                    ${sites.map((site) => this.renderSiteTab(site, currentSite.id))}
                  </div>
                </section>

                <section class="menu-section">
                  <p class="menu-section-title">Actions</p>
                  <div class="menu-links">
                    <a class="menu-link" href=${currentSite.siteUrl} target="_blank" rel="noreferrer">
                      Open Site
                    </a>
                    <a class="menu-link" href=${currentSite.repoUrl} target="_blank" rel="noreferrer">
                      Open Repo
                    </a>
                    <a class="menu-link" href=${buildHomeHash()} @click=${this.handleHomeLinkClick}>
                      Portal Home
                    </a>
                  </div>
                </section>
              </div>
            </div>
          </div>

          <div class="viewer-stage">
            <div class="frame-stack">
              ${sites.map((site) => this.renderFrame(site, site.id === currentSite.id))}
            </div>
            ${this.renderFrameState(currentSite)}
          </div>
        </section>
      </section>
    `;
  }

  private renderSiteTab(site: SiteDefinition, activeSiteId: SiteId) {
    const isActive = site.id === activeSiteId;

    return html`
      <button
        class=${`site-tab ${isActive ? 'active' : ''}`}
        style=${`--accent:${site.accent};`}
        @click=${() => this.handleMenuSiteSelect(site.id)}
        aria-current=${isActive ? 'page' : 'false'}
      >
        <span class="site-tab-badge">${site.icon}</span>
        <span class="site-tab-label">
          <strong>${site.shortTitle}</strong>
          <span>${site.title}</span>
        </span>
      </button>
    `;
  }

  private renderThemeToggle(compact = false) {
    return html`
      <button
        class="header-link"
        style=${compact ? 'min-width:46px;padding:0 14px;' : ''}
        @click=${this.toggleTheme}
        aria-label=${this.theme === 'light' ? '切換到深色主題' : '切換到淺色主題'}
        title=${this.theme === 'light' ? '切換到 Dark Theme' : '切換到 Light Theme'}
      >
        <span aria-hidden="true">${this.theme === 'light' ? '◐' : '◑'}</span>
        ${compact ? nothing : html`<span>${this.theme === 'light' ? 'Light' : 'Dark'}</span>`}
      </button>
    `;
  }

  private renderFrame(site: SiteDefinition, isActive: boolean) {
    const frame = this.frameState[site.id];
    const shouldRender = frame.loaded || isActive;
    if (!shouldRender) {
      return nothing;
    }

    return html`
      <div class=${`frame-pane ${isActive ? 'active' : ''}`}>
        <iframe
          title=${site.title}
          src=${this.getFrameSrc(site.id)}
          loading=${isActive ? 'eager' : 'lazy'}
          @load=${() => this.handleFrameLoad(site.id)}
        ></iframe>
      </div>
    `;
  }

  private renderFrameState(site: SiteDefinition) {
    const frame = this.frameState[site.id];
    const hidden = frame.status === 'ready';
    const title =
      frame.status === 'error'
        ? '這個站點目前沒有順利載入。'
        : frame.loaded
          ? '正在切換閱讀視圖...'
          : '首次載入站點中...';
    const body =
      frame.status === 'error'
        ? '可能是網路、跨站嵌入限制，或遠端站點暫時失敗。你可以重試，或直接在新分頁打開原站。'
        : '入口殼層不會接管站內導覽，載入完成後會保留該站自己的 sidebar 與閱讀狀態。';

    return html`
      <div class=${`frame-state ${hidden ? 'hidden' : ''}`}>
        <div class="state-panel">
          <span class="loading-dot" style=${`background:${site.accent};`}></span>
          <h3>${title}</h3>
          <p>${body}</p>
          <div class="state-actions">
            ${frame.status === 'error'
              ? html`
                  <button class="primary-button" @click=${() => this.retrySite(site.id)}>重新載入</button>
                  <a class="secondary-button" href=${site.siteUrl} target="_blank" rel="noreferrer">
                    新分頁開啟
                  </a>
                `
              : html`
                  <a class="secondary-button" href=${site.siteUrl} target="_blank" rel="noreferrer">
                    在新分頁打開
                  </a>
                `}
          </div>
        </div>
      </div>
    `;
  }

  private get initialSiteId(): SiteId {
    const storedSite = window.localStorage.getItem(LAST_SITE_KEY) as SiteId | null;
    return storedSite && siteMap.has(storedSite) ? storedSite : sites[0].id;
  }

  private initialRoute(): ShellRoute {
    const parsed = parseHashRoute(window.location.hash);
    if (parsed.view === 'site' && siteMap.has(parsed.siteId)) {
      window.localStorage.setItem(LAST_SITE_KEY, parsed.siteId);
      return parsed;
    }

    if (window.location.hash === '#/site/' || window.location.hash === '') {
      return { view: 'home' };
    }

    if (parsed.view === 'site') {
      window.location.hash = buildSiteHash(this.initialSiteId);
      return { view: 'site', siteId: this.initialSiteId };
    }

    return parsed;
  }

  private buildInitialFrameState(): Record<SiteId, FrameRecord> {
    return {
      'intro-lit': { status: 'idle', loaded: false, retryToken: 0 },
      'frontend-guide': { status: 'idle', loaded: false, retryToken: 0 },
      'system-design': { status: 'idle', loaded: false, retryToken: 0 },
      'book-of-dsa': { status: 'idle', loaded: false, retryToken: 0 },
    };
  }

  private get currentSite(): SiteDefinition | undefined {
    if (this.route.view !== 'site') {
      return undefined;
    }

    return siteMap.get(this.route.siteId);
  }

  private get resumeSite(): SiteDefinition {
    return siteMap.get(this.initialSiteId) ?? sites[0];
  }

  private handleHashChange = () => {
    const parsed = parseHashRoute(window.location.hash);
    this.menuOpen = false;

    if (parsed.view === 'site' && !siteMap.has(parsed.siteId)) {
      window.location.hash = buildSiteHash(this.initialSiteId);
      return;
    }

    if (this.route.view === 'home' && parsed.view === 'site') {
      window.localStorage.setItem(LAST_HOME_SCROLL_KEY, String(window.scrollY));
    }

    if (parsed.view === 'site') {
      window.localStorage.setItem(LAST_SITE_KEY, parsed.siteId);
      this.ensureFrameRequested(parsed.siteId);
    }

    this.route = parsed;
  };

  private handleBeforeUnload = () => {
    if (this.route.view === 'home') {
      window.localStorage.setItem(LAST_HOME_SCROLL_KEY, String(window.scrollY));
    }
  };

  private handleHomeLinkClick = () => {
    if (this.route.view === 'site') {
      window.localStorage.setItem(LAST_HOME_SCROLL_KEY, String(window.scrollY));
    }
  };

  private goHome = () => {
    window.location.hash = buildHomeHash();
  };

  private navigateToSite(siteId: SiteId) {
    if (this.route.view === 'site' && this.route.siteId === siteId) {
      this.menuOpen = false;
      return;
    }

    this.ensureFrameRequested(siteId);
    window.localStorage.setItem(LAST_SITE_KEY, siteId);
    window.location.hash = buildSiteHash(siteId);
  }

  private handleMenuSiteSelect(siteId: SiteId) {
    this.menuOpen = false;
    this.navigateToSite(siteId);
  }

  private toggleMenu = () => {
    this.menuOpen = !this.menuOpen;
  };

  private closeMenu = () => {
    this.menuOpen = false;
  };

  private handleWindowKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.menuOpen) {
      this.closeMenu();
    }
  };

  private initialTheme(): PortalTheme {
    const storedTheme = window.localStorage.getItem(THEME_KEY);
    return storedTheme === 'dark' ? 'dark' : 'light';
  }

  private toggleTheme = () => {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    window.localStorage.setItem(THEME_KEY, this.theme);
  };

  private applyTheme() {
    this.setAttribute('data-theme', this.theme);
    document.documentElement.setAttribute('data-portal-theme', this.theme);
  }

  private retrySite(siteId: SiteId) {
    this.updateFrame(siteId, (record) => {
      if (record.timeoutId) {
        window.clearTimeout(record.timeoutId);
      }

      const nextRecord: FrameRecord = {
        status: 'loading',
        loaded: true,
        retryToken: Date.now(),
      };

      nextRecord.timeoutId = this.startFrameTimeout(siteId);
      return nextRecord;
    });
  }

  private ensureFrameRequested(siteId: SiteId) {
    const frame = this.frameState[siteId];
    if (frame.loaded) {
      return;
    }

    this.updateFrame(siteId, (record) => {
      const nextRecord: FrameRecord = {
        ...record,
        status: 'loading',
        loaded: true,
      };

      nextRecord.timeoutId = this.startFrameTimeout(siteId);
      return nextRecord;
    });
  }

  private handleFrameLoad(siteId: SiteId) {
    this.updateFrame(siteId, (record) => {
      if (record.timeoutId) {
        window.clearTimeout(record.timeoutId);
      }

      return {
        ...record,
        status: 'ready',
        timeoutId: undefined,
      };
    });
  }

  private updateFrame(siteId: SiteId, updater: (record: FrameRecord) => FrameRecord) {
    this.frameState = {
      ...this.frameState,
      [siteId]: updater(this.frameState[siteId]),
    };
  }

  private startFrameTimeout(siteId: SiteId): number {
    return window.setTimeout(() => {
      this.updateFrame(siteId, (record) => ({
        ...record,
        status: 'error',
        timeoutId: undefined,
      }));
    }, FRAME_TIMEOUT_MS);
  }

  private getFrameSrc(siteId: SiteId): string {
    const site = siteMap.get(siteId);
    const retryToken = this.frameState[siteId].retryToken;

    if (!site) {
      return '';
    }

    if (!retryToken) {
      return site.siteUrl;
    }

    const url = new URL(site.siteUrl);
    url.searchParams.set('portalRetry', String(retryToken));
    return url.toString();
  }

  private restoreHomeScroll() {
    if (this.homeScrollRestored) {
      return;
    }

    this.homeScrollRestored = true;
    const storedScroll = window.localStorage.getItem(LAST_HOME_SCROLL_KEY);
    const scrollTop = storedScroll ? Number(storedScroll) : 0;

    window.requestAnimationFrame(() => {
      window.scrollTo({ top: Number.isFinite(scrollTop) ? scrollTop : 0, behavior: 'auto' });
    });
  }
}
