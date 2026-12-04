"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Bot,
  ChevronsUpDown,
  FileText,
  Fingerprint,
  FolderLock,
  Inbox,
  Moon,
  RotateCcw,
  Sun,
} from "lucide-react";
import { VeroPassMark, VeroPassWordmark } from "../VeroPassLogo";
import type { Locale } from "@/domain/onboarding/types";
import type ptDict from "@/messages/pt.json";
import {
  getStatusDotColor,
  type AppPageKey,
  type DemoProfileSummary,
  type ProfileCode,
  type ThemeMode,
} from "./types";

type Dict = typeof ptDict;

interface AppNavigationProps {
  locale: Locale;
  dict: Dict;
  theme: ThemeMode;
  activePage: AppPageKey;
  activeProfileCode: ProfileCode;
  activeProfileName: string;
  profiles: DemoProfileSummary[];
  hasPendingInvestorAlert: boolean;
  onSelectPage: (page: AppPageKey) => void;
  onSelectProfile: (code: ProfileCode) => void;
  onChangeLocale: (locale: Locale) => void;
  onToggleTheme: () => void;
  onRequestReset: () => void;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppNavigation({
  locale,
  dict,
  theme,
  activePage,
  activeProfileCode,
  activeProfileName,
  profiles,
  hasPendingInvestorAlert,
  onSelectPage,
  onSelectProfile,
  onChangeLocale,
  onToggleTheme,
  onRequestReset,
}: AppNavigationProps) {
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const desktopMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!desktopMenuOpen && !mobileMenuOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDesktopMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (desktopMenuOpen && desktopMenuRef.current && !desktopMenuRef.current.contains(target)) {
        setDesktopMenuOpen(false);
      }
      if (mobileMenuOpen && mobileMenuRef.current && !mobileMenuRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKey);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [desktopMenuOpen, mobileMenuOpen]);

  const handleListboxKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    const nextIndex =
      e.key === "ArrowDown"
        ? (currentIndex + 1) % items.length
        : (currentIndex - 1 + items.length) % items.length;
    items[nextIndex]?.focus();
  };

  const openQueueCount = profiles.filter(
    (p) => p.status !== "approved" && p.status !== "rejected",
  ).length;

  const navGroups: Array<{
    title: string;
    items: Array<{
      key: AppPageKey;
      label: string;
      icon: typeof FileText;
      badgeCount?: number;
      alertDot?: boolean;
    }>;
  }> = [
    {
      title: dict.nav.investorGroup,
      items: [
        { key: "onboarding", label: dict.nav.onboarding, icon: FileText },
        {
          key: "status",
          label: dict.nav.status,
          icon: Bell,
          alertDot: hasPendingInvestorAlert,
        },
        { key: "passport", label: dict.nav.passport, icon: Fingerprint },
      ],
    },
    {
      title: dict.nav.complianceGroup,
      items: [
        {
          key: "queue",
          label: dict.nav.queue,
          icon: Inbox,
          badgeCount: profiles.length > 0 ? openQueueCount : 3,
        },
        { key: "analyst", label: dict.nav.analyst, icon: Bot },
        { key: "vault", label: dict.nav.vault, icon: FolderLock },
      ],
    },
  ];

  const flatItems = navGroups.flatMap((g) => g.items);
  const themeLabel = theme === "light" ? dict.nav.darkTheme : dict.nav.lightTheme;
  const initials = getInitials(activeProfileName || activeProfileCode);

  const renderProfileOptions = (closeMenu: () => void) => (
    <div
      role="listbox"
      aria-label={dict.nav.demoProfile}
      onKeyDown={handleListboxKeyDown}
      className="flex flex-col gap-0.5 rounded-xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface-raised)] p-1.5 shadow-2xl"
    >
      {profiles.map((p) => {
        const selected = p.code === activeProfileCode;
        return (
          <button
            key={p.code}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => {
              onSelectProfile(p.code);
              closeMenu();
            }}
            className={`flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left transition ${
              selected
                ? "bg-[rgba(var(--vp-ink-rgb),0.07)]"
                : "hover:bg-[rgba(var(--vp-ink-rgb),0.04)]"
            }`}
          >
            <span className="flex w-full items-center gap-2">
              <span className="font-mono text-xs text-[var(--vp-text-muted)]">{p.code}</span>
              <span className="text-[13px] font-medium text-[var(--vp-text)]">
                {p.scenarioBadge[locale]}
              </span>
              <span className="flex-1" />
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: getStatusDotColor(p.status) }}
              />
            </span>
            <span className="text-xs leading-snug text-[var(--vp-text-muted)]">
              {p.scenarioDescription[locale]}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Desktop Left Sticky Sidebar (248px) */}
      <aside
        aria-label="VeroPass"
        className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[248px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--vp-border)] lg:bg-[var(--vp-sidebar)] lg:px-3 lg:py-4"
      >
        <div
          data-testid="veropass-brand-desktop"
          className="flex items-center gap-2.5 px-2 pb-5 pt-1"
        >
          <VeroPassMark size={30} container decorative />
          <VeroPassWordmark as="span" size="sm" className="text-[16px]" />
        </div>

        <nav aria-label="VeroPass navigation" className="flex flex-col gap-5">
          {navGroups.map((group) => (
            <div key={group.title} className="flex flex-col gap-0.5">
              <span className="px-2.5 pb-1.5 text-xs font-medium text-[var(--vp-text-faint)]">
                {group.title}
              </span>
              {group.items.map(({ key, label, icon: Icon, badgeCount, alertDot }) => {
                const active = activePage === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectPage(key)}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-9 w-full items-center gap-2.5 rounded-lg border-l-[3px] px-2.5 text-left text-[13.5px] font-medium transition ${
                      active
                        ? "border-[var(--vp-accent)] bg-[var(--vp-accent-soft)] text-[var(--vp-text)]"
                        : "border-transparent text-[var(--vp-text-muted)] hover:bg-[rgba(var(--vp-ink-rgb),0.05)] hover:text-[var(--vp-text)]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-[var(--vp-accent-text)]" : "text-[var(--vp-text-faint)]"
                      }`}
                    />
                    <span className="flex-1 truncate">{label}</span>
                    {typeof badgeCount === "number" && (
                      <span className="font-mono text-xs text-[var(--vp-text-faint)]">
                        {badgeCount}
                      </span>
                    )}
                    {alertDot && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--vp-warn)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="flex-1" />

        {/* Bottom Utility Tray: Profile Switcher, Language, Theme, Reset */}
        <div className="flex flex-col gap-2.5 border-t border-[var(--vp-border)] pt-3.5">
          <span className="px-2.5 text-xs font-medium text-[var(--vp-text-faint)]">
            {dict.nav.demoProfile}
          </span>

          <div ref={desktopMenuRef} className="relative">
            <button
              type="button"
              data-testid="profile-switcher-trigger"
              onClick={() => setDesktopMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={desktopMenuOpen}
              className="flex w-full items-center gap-2.5 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-2.5 py-2 text-left text-[var(--vp-text)] transition hover:border-[var(--vp-accent)]"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[rgba(var(--vp-ink-rgb),0.08)] text-[11px] font-bold text-[var(--vp-text-secondary)]">
                {initials}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[13px] font-medium text-[var(--vp-text)]">
                  {activeProfileName || activeProfileCode}
                </span>
                <span className="font-mono text-xs text-[var(--vp-text-faint)]">
                  {activeProfileCode}
                </span>
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--vp-text-faint)]" />
            </button>

            {desktopMenuOpen && (
              <div className="absolute bottom-[calc(100%+6px)] left-0 z-30 w-[min(320px,calc(100vw-32px))]">
                {renderProfileOptions(() => setDesktopMenuOpen(false))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={dict.nav.languageAria}
              className="flex flex-1 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={locale === "pt"}
                onClick={() => onChangeLocale("pt")}
                className={`h-7 flex-1 rounded-md px-2 text-xs font-medium transition ${
                  locale === "pt"
                    ? "bg-[var(--vp-accent-soft)] font-semibold text-[var(--vp-accent-text)]"
                    : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
                }`}
              >
                PT-BR
              </button>
              <button
                type="button"
                aria-pressed={locale === "en"}
                onClick={() => onChangeLocale("en")}
                className={`h-7 flex-1 rounded-md px-2 text-xs font-medium transition ${
                  locale === "en"
                    ? "bg-[var(--vp-accent-soft)] font-semibold text-[var(--vp-accent-text)]"
                    : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              data-testid="theme-toggle-desktop"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] text-[var(--vp-text-secondary)] transition hover:border-[var(--vp-accent)] hover:text-[var(--vp-text)]"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <button
              type="button"
              data-testid="reset-demo-desktop"
              onClick={onRequestReset}
              aria-label={dict.nav.resetAria}
              title={dict.nav.resetAria}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] text-[var(--vp-text-secondary)] transition hover:border-[var(--vp-accent)] hover:text-[var(--vp-text)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="px-2.5 text-[11.5px] leading-relaxed text-[var(--vp-text-faint)]">
            {dict.nav.syntheticNote}
          </p>
        </div>
      </aside>

      {/* Mobile Sticky Header & Scrollable Nav Strip */}
      <div className="vp-no-print sticky top-0 z-20 border-b border-[var(--vp-border)] bg-[var(--vp-sidebar)] lg:hidden">
        <div className="flex items-center gap-1.5 px-3 py-2.5">
          <div
            data-testid="veropass-brand-mobile"
            className="flex shrink-0 items-center gap-1.5"
          >
            <VeroPassMark size={24} container decorative />
            <VeroPassWordmark as="span" size="sm" className="text-[14px]" />
          </div>

          <div className="flex-1" />

          <div ref={mobileMenuRef} className="relative shrink-0">
            <button
              type="button"
              data-testid="profile-switcher-mobile"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={mobileMenuOpen}
              className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-2 font-mono text-[11px] text-[var(--vp-text)]"
            >
              <span>{activeProfileCode}</span>
              <ChevronsUpDown className="h-3 w-3 text-[var(--vp-text-faint)]" />
            </button>

            {mobileMenuOpen && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-[min(300px,calc(100vw-24px))]">
                {renderProfileOptions(() => setMobileMenuOpen(false))}
              </div>
            )}
          </div>

          <div
            role="group"
            aria-label={dict.nav.languageAria}
            className="flex shrink-0 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={locale === "pt"}
              onClick={() => onChangeLocale("pt")}
              className={`h-7 rounded-md px-1.5 text-[11px] font-medium ${
                locale === "pt"
                  ? "bg-[var(--vp-accent-soft)] font-semibold text-[var(--vp-accent-text)]"
                  : "text-[var(--vp-text-muted)]"
              }`}
            >
              PT
            </button>
            <button
              type="button"
              aria-pressed={locale === "en"}
              onClick={() => onChangeLocale("en")}
              className={`h-7 rounded-md px-1.5 text-[11px] font-medium ${
                locale === "en"
                  ? "bg-[var(--vp-accent-soft)] font-semibold text-[var(--vp-accent-text)]"
                  : "text-[var(--vp-text-muted)]"
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            data-testid="theme-toggle-mobile"
            onClick={onToggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] text-[var(--vp-text-secondary)]"
          >
            {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            data-testid="reset-demo-mobile"
            onClick={onRequestReset}
            aria-label={dict.nav.resetAria}
            title={dict.nav.resetAria}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] text-[var(--vp-text-secondary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative">
          <nav
            aria-label="VeroPass mobile navigation"
            className="vp-no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 pr-8"
          >
            {flatItems.map(({ key, label, icon: Icon, alertDot }) => {
              const active = activePage === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectPage(key)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                    active
                      ? "border-[var(--vp-accent)] bg-[var(--vp-accent-soft)] text-[var(--vp-text)]"
                      : "border-transparent text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? "text-[var(--vp-accent-text)]" : ""
                    }`}
                  />
                  <span>{label}</span>
                  {alertDot && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[var(--vp-warn)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--vp-sidebar)] to-transparent"
          />
        </div>
      </div>
    </>
  );
}
