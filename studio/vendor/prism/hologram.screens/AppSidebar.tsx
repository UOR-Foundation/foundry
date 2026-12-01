// hologram-forge (ours, not upstream's; see VENDORED.md): the shell's sidebar and site header, in place of
// src/components/app-sidebar.tsx (hologram.screens.mjs; it is compiled at that path, so its imports
// resolve as upstream's did). The structure is shadcn's dashboard-01 block: an
// inset sidebar that collapses to icons, a primary action, the main navigation, the user's apps, and
// one account row at the foot (Prism ID and its menu at the left, the gear that opens Settings over the page at
// the right), and More, which holds the items the visitor tucks away (Edit sidebar). The visitor arranges the
// items: drag one to move it, or Alt with an arrow key. Every part is the kit's shadcn/ui component; upstream's
// hooks and atoms supply the data and the navigation, so the screens behind it are unchanged. The site header is
// a browser's toolbar: back, reload, and an address bar that finds any Prism app and opens it in the App Store's
// window, an isolated holospace of its own, named by its content address and kept alive while another shows (HolospaceWindows).
import {
  Activity,
  ArrowLeft,
  AppWindow,
  BookOpen,
  Blocks,
  ChevronDown,
  CalendarDays,
  CirclePlus,
  CodeXml,
  Ellipsis,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  Folder,
  GripVertical,
  HelpCircle,
  HeartPulse,
  House,
  KeyRound,
  LayoutGrid,
  Menu,
  MessageCircle,
  Music,
  MessageSquare,
  MonitorPlay,
  Plug,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  SquareTerminal,
  Star,
  Store,
  TriangleAlert,
  UserRound,
  Wallet,
  Workflow,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, useCanGoBack, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { atom, useAtom, useAtomValue, useSetAtom } from "jotai";
import { Fragment, Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { selectedAppIdAtom } from "@/atoms/appAtoms";
import { selectedChatIdAtom } from "@/atoms/chatAtoms";
import { helpDialogAtom } from "@/atoms/helpDialogAtom";
import { HelpDialog } from "@/components/HelpDialog";
import { useChats } from "@/hooks/useChats";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { AppSearchResult } from "@/lib/schemas";
import { useLoadApps } from "@/hooks/useLoadApps";
import { useOpenApp } from "@/hooks/useOpenApp";
import { useSelectChat } from "@/hooks/useSelectChat";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SETTINGS_SEARCH_INDEX } from "@/lib/settingsSearchIndex";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

// The product's name, the same word the build's word transform (vite.shell.config.mts) writes on every
// upstream screen.
const PRODUCT = "Prism";
const TITLE = `${PRODUCT} Foundry`;

// Prism's mark: a triangle split into three lit faces. It is drawn in the text colour at three
// strengths, so it follows every appearance without a colour of its own.
function PrismMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className} fill="currentColor">
      <path d="M50 8 L50 60 L8 86 Z" />
      <path d="M50 8 L92 86 L50 60 Z" fillOpacity={0.6} />
      <path d="M8 86 L50 60 L92 86 Z" fillOpacity={0.3} />
    </svg>
  );
}

// Prism ID is the Prism frame's own panel, so Foundry keeps the one ID every Prism app keeps. The shell runs
// the frame its lock pins (shell/inference.js, prismFrame); its panel is a centred popover in the top layer.
declare global { interface Window { __prismFrame?: () => Promise<HTMLElement>; __workspaceTold?: string[] } }
function openPrismId() {
  window.__prismFrame?.().then((frame) => frame.shadowRoot?.getElementById("account-panel")?.showPopover(), (error) => console.warn(`Prism ID: ${error}`));
}
// What the visitor is told about their work, by the kernel's answer (shell/inference.js, tell). Each sentence
// is a statement of studio/experience/src/FoundryExperience.lex.tex.
const WORKSPACE_SAID: Record<string, string> = {
  workspaceMoved: "Your work is now sealed to your Prism ID. Only your devices can open it.",
  workspaceArrived: "Your work from your other device is here, and it stays sealed to your Prism ID.",
  workspaceDeviceRemoved: "This device was removed from your Prism ID, so the work it kept stays closed. You start fresh here.",
  workspaceQuotaExceeded: "Your browser's storage is full, so this was not saved. Remove an app you no longer need, then try again.",
  recordTampered: "Some of your work was changed outside Foundry, so it was left closed.",
  recordMisplaced: "Some of your work was changed outside Foundry, so it was left closed.",
  workspaceKeyStale: "This device is waiting for your Prism ID's newest key. Open Foundry on one of your other devices, then try again.",
};
const WORKSPACE_CLOSED = "Foundry could not reach your Prism ID, so your work stays closed for now.";
function sayWorkspace(answer: string) {
  const words = WORKSPACE_SAID[answer];
  if (answer === "workspaceMoved" || answer === "workspaceArrived" || answer === "workspaceDeviceRemoved") toast(words, { id: answer });
  else if (words && answer !== "workspaceKeyStale") toast.error(words, { id: answer });
  else toast.error(words ?? WORKSPACE_CLOSED, { id: answer, duration: Infinity, action: { label: "Try again", onClick: () => location.reload() } });
}

type Nav = { title: string; to: string; icon: LucideIcon; exact?: boolean };
// Search opens the palette rather than a page, so its "to" is a name no route has.
const SEARCH = "#search";
const NAV: Nav[] = [
  { title: "Home", to: "/", icon: House, exact: true },
  { title: "App Store", to: "/store", icon: ShoppingBag },
  { title: "Messenger", to: "/messenger", icon: MessageCircle },
  { title: "Search", to: SEARCH, icon: Search },
  { title: "Apps", to: "/apps", icon: LayoutGrid },
  { title: "Library", to: "/library", icon: BookOpen },
  { title: "Theater", to: "/theater", icon: MonitorPlay },
  { title: "Templates", to: "/templates", icon: Store },
  { title: "Plugins", to: "/plugins", icon: Blocks },
];
const byTo = (to: string) => NAV.find((n) => n.to === to)!;
// The visitor's sidebar: its order, and what waits under More. Home always stays; it can move, never hide. Home,
// the App Store and Messenger (FoundryExperience messengerInSidebar) are shown at first, the rest wait under More. Theater sits right after Library and goes where
// Library goes (FoundryExperience theaterInSidebar): it is not moved, shown or hidden on its own. The choice is a
// convenience of this browser, so it lives in localStorage and a page without it shows the defaults. An item a kept
// layout has not met yet takes its place right after the item before it here, shown, and the visitor's order stays.
const SIDEBAR_KEY = "holo.sidebar.v3";
const THEATER = "/theater";
const afterLibrary = (to: string) => (to === "/library" ? [to, THEATER] : [to]);
const withTheater = (hidden: string[]) => [...hidden.filter((to) => to !== "/" && to !== THEATER), ...(hidden.includes("/library") ? [THEATER] : [])];
// The visitor's own items: a name and the app it opens, a Prism app by its holo's SHA-256, a listed Prism app by its
// repository's name (the registry's newest build of it, whoever publishes it), or one of their own by id. Their ids
// start with @; a built-in item keeps its route as its id and may be given another name (titles).
type Target = { holo: string } | { listed: string } | { app: number };
type Custom = { id: string; title: string; target: Target; kind?: string };
// An item's mark says what kind of app it opens, read once from the app's own words when it is added, as the store
// files apps: a game shows a gamepad, a tax app a wallet. An app of no kind found keeps the window mark.
const KINDS: [string, RegExp, LucideIcon][] = [
  ["game", /\b(game|games|chess|shooter|arena|rpg|adventure|expedition|serpent|roulette)\b/i, Gamepad2], ["finance", /\b(tax|taxes|pay|payment|finance|money|card)\b/i, Wallet],
  ["health", /\b(health|fitness|marathon|training|run)\b/i, HeartPulse], ["learning", /\b(learn|learning|course|quiz|education)\b/i, GraduationCap],
  ["music", /\b(music|song|songs|radio|podcast|podcasts|audiobook|audiobooks|player)\b/i, Music], ["code", /\b(code|developer|kernel|engine|compiler|platform)\b/i, SquareTerminal], ["security", /\b(security|verify|thread|audit)\b/i, ShieldCheck], ["events", /\b(event|events|rsvp|seat|calendar)\b/i, CalendarDays],
];
const kindOf = (words: string) => KINDS.find(([, test]) => test.test(words))?.[0];
const markOf = (kind?: string) => KINDS.find(([k]) => k === kind)?.[2] ?? AppWindow;
function Mark({ kind }: { kind?: string }) { const Icon = markOf(kind); return <Icon />; }
// A group gathers items under one name, open or closed; its id starts with ^ and it stands in the order where it is.
type Group = { id: string; title: string; items: string[]; open: boolean };
// At first: Home, the App Store and More, then My apps (Music, Messenger and two games); everything else waits under More.
const ROUTES = NAV.map((n) => n.to);
const DEFAULT_LAYOUT = {
  order: [...ROUTES.filter((to) => to !== "/messenger"), "^apps"], hidden: ROUTES.filter((to) => to !== "/" && to !== "/store" && to !== "/messenger"), titles: {} as Record<string, string>,
  custom: [{ id: "@music", title: "Music", target: { listed: "holo-play" }, kind: "music" }, { id: "@frontiers", title: "Frontiers", target: { listed: "frontiers-and-foundations" }, kind: "game" }, { id: "@serpent", title: "Serpent", target: { listed: "prism-serpent" }, kind: "game" }] as Custom[],
  groups: [{ id: "^apps", title: "My apps", items: ["@music", "/messenger", "@frontiers", "@serpent"], open: true }] as Group[],
};
type Layout = typeof DEFAULT_LAYOUT;
const isCustom = (c: Custom) => /^@\w+$/.test(c?.id) && typeof c.title === "string" && !!c.title.trim()
  && ("holo" in (c.target ?? {}) ? /^[0-9a-f]{64}$/.test((c.target as { holo: string }).holo)
    : "listed" in (c.target ?? {}) ? /^[\w.-]+$/.test((c.target as { listed: string }).listed) : Number.isInteger((c.target as { app: number })?.app));
function readLayout(): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(SIDEBAR_KEY) ?? "null");
    if (!saved) return DEFAULT_LAYOUT;
    const custom: Custom[] = Array.isArray(saved.custom) ? saved.custom.filter(isCustom) : [];
    const known = (list: unknown): string[] => (Array.isArray(list) ? list.filter((to) => NAV.some((n) => n.to === to) || custom.some((c) => c.id === to)) : []);
    const groups: Group[] = (Array.isArray(saved.groups) ? saved.groups : []).filter((g: Group) => /^\^\w+$/.test(g?.id) && typeof g.title === "string")
      .map((g: Group) => ({ id: g.id, title: g.title, open: g.open !== false, items: known(g.items) })).filter((g: Group) => g.items.length > 0);
    const grouped = groups.flatMap((g) => g.items);
    const order = [...known(saved.order), ...groups.map((g) => g.id).filter((id) => (saved.order ?? []).includes(id))];
    if (Array.isArray(saved.order)) order.sort((a, b) => saved.order.indexOf(a) - saved.order.indexOf(b));
    ROUTES.forEach((to, i) => order.includes(to) || grouped.includes(to) || order.splice(order.indexOf(ROUTES[i - 1]) + 1, 0, to));
    const titles = Object.fromEntries(Object.entries(saved.titles ?? {}).filter(([to, t]) => NAV.some((n) => n.to === to) && typeof t === "string")) as Record<string, string>;
    return { order: [...new Set(order)].filter((to) => !grouped.includes(to)), hidden: withTheater(known(saved.hidden)), titles, custom, groups };
  } catch { return DEFAULT_LAYOUT; }
}
// Drag: a press becomes a drag after 4 px, so a click is still a click. As the item passes another's middle the
// list reorders under it, and every item slides from where it was (FLIP), so the list always shows where it lands.
// Letting go keeps the order; Escape puts it back. With `join`, held over the middle of another item it lights that
// item instead, and letting go there joins the two (a group). A list reads its own rows only, not a nested list's.
function useReorder(ids: string[], commit: (ids: string[]) => void, join?: (id: string, into: string) => void) {
  const [live, setLive] = useState<string[] | null>(null);
  const [into, setInto] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const tops = useRef(new Map<string, number>());
  const drag = useRef<{ id: string; y0: number; started: boolean; into?: string | null } | null>(null);
  const order = live ?? ids;
  useLayoutEffect(() => {
    for (const el of list.current?.querySelectorAll<HTMLElement>(":scope > [data-nav]") ?? []) {
      const was = tops.current.get(el.dataset.nav!), now = el.getBoundingClientRect().top;
      if (was !== undefined && was !== now) el.animate([{ transform: `translateY(${was - now}px)` }, { transform: "none" }], { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" });
      tops.current.set(el.dataset.nav!, now);
    }
  });
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || (!d.started && Math.abs(e.clientY - d.y0) < 4)) return;
      d.started = true;
      const rows = [...(list.current?.querySelectorAll<HTMLElement>(":scope > [data-nav]") ?? [])].filter((el) => el.dataset.nav !== d.id);
      const over = join && !d.id.startsWith("^") ? rows.find((el) => { const r = el.getBoundingClientRect(); return e.clientY > r.top + r.height * 0.3 && e.clientY < r.bottom - r.height * 0.3; }) : undefined;
      d.into = over && over.dataset.nav !== THEATER ? over.dataset.nav! : null;
      setInto(d.into);
      if (d.into) return;
      const at = rows.findIndex((el) => { const r = el.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      const rest = rows.map((el) => el.dataset.nav!);
      rest.splice(at < 0 ? rest.length : at, 0, d.id);
      setLive((was) => (was?.join() === rest.join() ? was : rest));
    };
    const end = (keep: boolean) => {
      const d = drag.current;
      drag.current = null;
      if (!d?.started) return;
      // The release is not a click on the item it ends on.
      const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, true), 0);
      setInto(null);
      if (keep && d.into) { setLive(null); join?.(d.id, d.into); return; }
      setLive((was) => { if (keep && was) commit(was); return null; });
    };
    const up = () => end(true);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && drag.current?.started) end(false); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("keydown", key);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("keydown", key); };
  }, [commit, join]);
  const handle = (id: string) => ({
    "data-nav": id,
    "data-lifted": (live || into) && drag.current?.id === id ? "" : undefined,
    "data-into": into === id ? "" : undefined,
    onPointerDown: (e: React.PointerEvent) => { if (e.button === 0 && e.pointerType !== "touch") drag.current = { id, y0: e.clientY, started: false }; },
    // An item is a link, and a link the browser drags itself would take the pointer from this one.
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      e.preventDefault();
      const i = ids.indexOf(id), j = i + (e.key === "ArrowUp" ? -1 : 1);
      if (j < 0 || j >= ids.length) return;
      const next = [...ids];
      [next[i], next[j]] = [next[j], next[i]];
      commit(next);
    },
  });
  return { order, list, handle, dragging: live !== null };
}
type Handle = ReturnType<typeof useReorder>["handle"];
// `children` (More) stand after the items and before the groups, so a group reads as a section under the menu.
function Reorderable({ ids, commit, join, render, className = "", children }: { ids: string[]; commit: (ids: string[]) => void; join?: (id: string, into: string) => void;
  render: (id: string, handle: Handle) => ReactNode; className?: string; children?: ReactNode }) {
  const reorder = useReorder(ids, commit, join);
  return (
    <SidebarMenu ref={reorder.list} data-dragging={reorder.dragging ? "" : undefined} aria-describedby="reorder-help"
      className={`data-[dragging]:cursor-grabbing data-[dragging]:select-none [&>[data-lifted]>*]:scale-[1.03] [&>[data-lifted]>*]:bg-popover [&>[data-lifted]>*]:shadow-lg [&>[data-lifted]]:z-10 [&>[data-into]>*:first-child]:bg-sidebar-accent [&>[data-into]>*:first-child]:ring-2 [&>[data-into]>*:first-child]:ring-sidebar-ring ${className}`}>
      {reorder.order.filter((id) => !id.startsWith("^")).flatMap(afterLibrary).map((id) => render(id, reorder.handle))}
      {children}
      {reorder.order.filter((id) => id.startsWith("^")).map((id) => render(id, reorder.handle))}
    </SidebarMenu>
  );
}
const RECENT_APPS = 8;
const RECENT_CHATS = 6;

// The path inside the base the shell is served under.
function usePath() {
  const router = useRouter();
  const pathname = useLocation({ select: (l) => l.pathname });
  const base = (router.options.basepath ?? "").replace(/\/$/, "");
  return (pathname.startsWith(base) ? pathname.slice(base.length) : pathname) || "/";
}

// Matched against the path the visitor is on, segment by segment ("$name" matches any one segment; without
// exact, deeper paths match too); home only on its own path. The router's own match read its settled
// location, which lags a navigation while the next page's code loads, and nothing drew again once it
// settled, so after a click the header and the sidebar kept naming the page before.
function useIsActive() {
  const path = usePath();
  const here = path.split("/").filter(Boolean);
  return (to: string, exact?: boolean) => {
    if (to === "/") return path === "/";
    const want = to.split("/").filter(Boolean);
    if (here.length < want.length || (exact && here.length !== want.length)) return false;
    return want.every((seg, i) => seg.startsWith("$") || seg === here[i]);
  };
}

export function AppSidebar() {
  const isActive = useIsActive();
  // On a phone the sidebar is the kit's Sheet over the page: a choice in it (a link, an app, a chat) closes
  // it, so the page the visitor asked for is what they see.
  const { isMobile, setOpenMobile } = useSidebar();
  const href = useLocation({ select: (l) => l.href });
  useEffect(() => { if (isMobile) setOpenMobile(false); }, [href, isMobile, setOpenMobile]);
  useEffect(() => {
    (window.__workspaceTold ?? []).forEach(sayWorkspace);
    const said = (event: Event) => sayWorkspace((event as CustomEvent<string>).detail);
    window.addEventListener("foundry:workspace", said);
    return () => window.removeEventListener("foundry:workspace", said);
  }, []);
  // A tooltip names an item of the collapsed rail. In the Sheet it is never shown, but the kit still opens it
  // when the Sheet focuses its first item, and the first Escape then closed that invisible tooltip, not the
  // Sheet. On a phone the items carry none.
  const tip = (label: string) => (isMobile ? undefined : label);
  const navigate = useNavigate();
  const setHelpDialog = useSetAtom(helpDialogAtom);
  const setSelectedAppId = useSetAtom(selectedAppIdAtom);
  const setSelectedChatId = useSetAtom(selectedChatIdAtom);
  const [searching, setSearching] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Control or Command with comma opens Settings from anywhere, as desktop apps do.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "," && (e.metaKey || e.ctrlKey) && !e.altKey) { e.preventDefault(); setSettingsOpen(true); }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);
  const { state } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const [layout, setLayout] = useState(readLayout);
  // An item's grip: drag it to move the item, press it for the item's menu. Renaming is in place; the picker adds an
  // item ("add") or changes what a custom item opens (its id); its choices are Foundry's pages, your apps, Prism's apps.
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [prism, setPrism] = useState<Listed[]>([]);
  // The Prism index is read only once the visitor asks for it (the picker, or an app open in the window), never
  // when a page merely loads: a sidebar item named by its repository finds its build when it is pressed.
  const opened = useLocation({ select: (l) => (l.search as { app?: string }).app });
  useEffect(() => { if (picking || opened) listed().then(setPrism, () => {}); }, [picking, opened]);
  const holoOf = (t: Target) => ("holo" in t ? t.holo : "listed" in t ? prism.find((a) => a.repository?.toLowerCase().split("/").pop() === t.listed)?.holo.sha256 : undefined);
  const keep = (next: Layout) => { setLayout(next); try { localStorage.setItem(SIDEBAR_KEY, JSON.stringify(next)); } catch {} };
  const itemOf = (to: string): Nav & { custom?: Custom } => {
    const custom = layout.custom.find((c) => c.id === to);
    return custom ? { title: custom.title, to, icon: markOf(custom.kind), custom } : { ...byTo(to), title: layout.titles[to] ?? byTo(to).title };
  };
  const setGroup = (id: string, part: Partial<Group>) => keep({ ...layout, groups: layout.groups.map((g) => (g.id === id ? { ...g, ...part } : g)) });
  // Dropped on an item, an item makes a group of the two (named at once); dropped on a group, it joins it.
  const join = (id: string, into: string) => {
    const order = layout.order.filter((t) => t !== id);
    if (into.startsWith("^")) return keep({ ...layout, order, groups: layout.groups.map((g) => (g.id === into ? { ...g, open: true, items: [...g.items, id] } : g)) });
    const g: Group = { id: `^${Date.now().toString(36)}`, title: "New group", items: [into, id], open: true };
    keep({ ...layout, order: order.map((t) => (t === into ? g.id : t)), groups: [...layout.groups, g] });
    setTimeout(() => setRenaming(g.id));
  };
  // An item taken out of its group goes right after it; a group left empty goes.
  const leave = (id: string, g: Group) => {
    const items = g.items.filter((t) => t !== id);
    keep({ ...layout, order: layout.order.flatMap((t) => (t !== g.id ? [t] : items.length ? [t, id] : [id])), groups: items.length ? layout.groups.map((x) => (x.id === g.id ? { ...x, items } : x)) : layout.groups.filter((x) => x.id !== g.id) });
  };
  const ungroup = (g: Group) => keep({ ...layout, order: layout.order.flatMap((t) => (t === g.id ? g.items : [t])), groups: layout.groups.filter((x) => x.id !== g.id) });
  const rename = (to: string, name: string) => {
    const title = name.trim();
    setRenaming(null);
    if (to.startsWith("^")) setGroup(to, { title: title || "Group" });
    else if (title && to.startsWith("@")) keep({ ...layout, custom: layout.custom.map((c) => (c.id === to ? { ...c, title } : c)) });
    else if (!to.startsWith("@") && !to.startsWith("^")) keep({ ...layout, titles: Object.fromEntries(Object.entries({ ...layout.titles, [to]: title }).filter(([k, t]) => t && t !== byTo(k).title)) });
  };
  // The picker's choice: "add" puts it at the end of the sidebar, "+^id" at the end of that group, an @id is relinked.
  const choose = (target: Custom["target"] | string, title: string, kind = kindOf(title)) => {
    const into = picking?.startsWith("+") ? picking.slice(1) : null;
    const id = typeof target === "string" ? target : `@${Date.now().toString(36)}`;
    if (picking?.startsWith("@")) keep({ ...layout, custom: layout.custom.map((c) => (c.id === picking ? { ...c, target: target as Custom["target"], kind } : c)) });
    else keep({ ...layout, hidden: withTheater(layout.hidden.filter((to) => to !== id)), custom: typeof target === "string" ? layout.custom : [...layout.custom, { id, title, target, kind }],
      order: into ? layout.order.filter((t) => t !== id) : [...layout.order.filter((t) => t !== id), id], groups: layout.groups.map((g) => (g.id === into ? { ...g, open: true, items: [...g.items, id] } : g)) });
    setPicking(null);
  };
  // A custom item that opens the Prism app in the window is the one lit, not the App Store it opens in.
  const lit = layout.custom.find((c) => opened && holoOf(c.target) === opened)?.id;
  // The window an item opens, by its name in the pool (HolospaceWindows), so reaching for the item opens it hidden.
  const setWarm = useSetAtom(warmAtom);
  const windowKey = (item: ReturnType<typeof itemOf>) => (item.to === "/store" ? "store" : item.to === "/messenger" ? "messenger" : item.custom ? holoOf(item.custom.target) : undefined);
  // An app named by its repository is found in the index as the visitor reaches for it (asking for it), then warmed.
  const reach = (item: ReturnType<typeof itemOf>) => {
    const key = windowKey(item), t = item.custom?.target;
    if (key) setWarm(key);
    else if (t && "listed" in t) listed().then((all) => { setPrism(all); const a = all.find((x) => x.repository?.toLowerCase().split("/").pop() === t.listed); if (a) setWarm(a.holo.sha256); }, () => {});
  };
  const remove = (to: string) => {
    const groups = layout.groups.map((g) => ({ ...g, items: g.items.filter((t) => t !== to) }));
    keep({ ...layout, order: layout.order.filter((t) => t !== to && !groups.some((g) => g.id === t && !g.items.length)), custom: layout.custom.filter((c) => c.id !== to), groups: groups.filter((g) => g.items.length) });
  };
  const toggle = (to: string) => keep({ ...layout, hidden: withTheater(layout.hidden.includes(to) ? layout.hidden.filter((t) => t !== to) : [...layout.hidden, to]) });
  const shown = layout.order.filter((to) => !layout.hidden.includes(to) && to !== THEATER);
  const tucked = layout.order.filter((to) => layout.hidden.includes(to) && to !== THEATER).flatMap(afterLibrary).map(itemOf);
  // What the list now shows is the order kept; items tucked under More, and Theater, keep their places.
  const commit = (now: string[]) => { let i = 0; keep({ ...layout, order: layout.order.map((to) => (layout.hidden.includes(to) || to === THEATER ? to : now[i++])) }); };
  const go = async (c: Custom) => {
    if ("app" in c.target) return openApp(c.target.app);
    const sha = holoOf(c.target) ?? (await listed().then((all) => all.find((a) => "listed" in c.target && a.repository?.toLowerCase().split("/").pop() === c.target.listed)?.holo.sha256, () => undefined));
    if (sha) navigate({ to: "/store", search: { app: sha } as never });
    else toast.error(`${c.title} is not in the Prism registry right now.`);
  };
  const open = (item: ReturnType<typeof itemOf>) => (item.to === SEARCH ? { onClick: () => setSearching(true) } : item.custom ? { onClick: () => go(item.custom!) } : {});
  const { apps } = useLoadApps();
  const openApp = useOpenApp();
  const { selectChat } = useSelectChat();
  const byRecency = useMemo(() => [...apps].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
    .map((a) => ({ id: a.id, name: a.name, createdAt: a.createdAt, matchedChatTitle: null, matchedChatMessage: null })), [apps]);

  const newApp = () => {
    setSelectedAppId(null);
    setSelectedChatId(null);
    navigate({ to: "/" });
  };

  // A name, or its field while it is renamed; Enter keeps it, Escape keeps the old one.
  const label = (id: string, title: string) => (renaming === id
    ? <input autoFocus defaultValue={title} aria-label={`Name of ${title}`} onFocus={(e) => e.target.select()} onBlur={(e) => rename(id, e.target.value)}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.currentTarget.value = title; e.currentTarget.blur(); } }}
        className="min-w-0 flex-1 rounded-sm bg-transparent px-1 outline-hidden ring-1 ring-sidebar-ring" />
    : <span>{title}</span>);
  // The grip at an item's right: dragged it moves the item, pressed it opens the item's menu.
  const grip = (id: string, title: string, items: ReactNode) => (
    <DropdownMenu modal={false} open={menu === id} onOpenChange={(on) => setMenu(on ? id : null)}>
      <DropdownMenuTrigger asChild>
        <SidebarMenuAction showOnHover aria-label={`Move or edit ${title}`} title="Drag to move or group, click to edit"
          onPointerDown={(e: React.PointerEvent) => e.preventDefault()} onClick={() => setMenu(id)}
          className="top-1/2! -translate-y-1/2 cursor-grab text-sidebar-foreground/60 hover:text-sidebar-foreground active:cursor-grabbing">
          <GripVertical />
        </SidebarMenuAction>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="start" className="min-w-44">
        <DropdownMenuItem onSelect={() => setTimeout(() => setRenaming(id))}>Rename</DropdownMenuItem>
        {items}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const row = (item: ReturnType<typeof itemOf>, handle: Handle, group?: Group) => {
    const plain = item.to === SEARCH || !!item.custom, editing = renaming === item.to;
    return (
      <SidebarMenuItem key={item.to} {...(item.to === THEATER ? {} : handle(item.to))} {...(item.to === THEATER ? {} : { onPointerEnter: () => reach(item), onFocusCapture: () => reach(item) })}>
        <SidebarMenuButton asChild={editing || !plain} tooltip={tip(item.title)} isActive={item.custom ? item.to === lit : !plain && isActive(item.to, item.exact) && !(item.to === "/store" && lit)} {...(editing ? {} : open(item))}
          className="transition-[transform,box-shadow,background-color] duration-150">
          {editing ? <div><item.icon />{label(item.to, item.title)}</div> : plain ? <><item.icon />{label(item.to, item.title)}</> : <Link to={item.to}><item.icon />{label(item.to, item.title)}</Link>}
        </SidebarMenuButton>
        {item.to !== THEATER && !editing && grip(item.to, item.title, <>
          {item.custom && <DropdownMenuItem onSelect={() => setPicking(item.to)}>Change app…</DropdownMenuItem>}
          {group && <DropdownMenuItem onSelect={() => leave(item.to, group)}>Move out of group</DropdownMenuItem>}
          {item.custom ? <DropdownMenuItem variant="destructive" onSelect={() => remove(item.to)}>Remove</DropdownMenuItem>
            : !group && item.to !== "/" && <DropdownMenuItem onSelect={() => toggle(item.to)}>Move to More</DropdownMenuItem>}
        </>)}
      </SidebarMenuItem>
    );
  };
  // A group is a section, as Claude's sidebar draws one: a quiet heading whose name folds it, "+" and the grip at its
  // right, and its items under it at the sidebar's own indent, reordering among themselves.
  const groupRow = (g: Group, handle: Handle) => (
    <Fragment key={g.id}>
      <SidebarMenuItem {...handle(g.id)} className="mt-3 first:mt-0">
        <SidebarMenuButton asChild={renaming === g.id} size="sm" tooltip={tip(g.title)} aria-expanded={g.open} onClick={renaming === g.id ? undefined : () => setGroup(g.id, { open: !g.open })}
          className="pr-14! text-xs font-medium text-sidebar-foreground/55 hover:bg-transparent hover:text-sidebar-foreground">
          {renaming === g.id ? <div>{label(g.id, g.title)}</div>
            : <><Folder className="hidden group-data-[collapsible=icon]:block" />{label(g.id, g.title)}<ChevronDown className={`size-3! shrink-0 transition-transform group-data-[collapsible=icon]:hidden ${g.open ? "" : "-rotate-90"}`} /></>}
        </SidebarMenuButton>
        {renaming !== g.id && (
          <SidebarMenuAction showOnHover aria-label={`Add to ${g.title}`} title={`Add to ${g.title}`} onClick={() => setPicking(`+${g.id}`)}
            className="top-1/2! right-7! -translate-y-1/2 text-sidebar-foreground/60 hover:text-sidebar-foreground"><Plus /></SidebarMenuAction>
        )}
        {renaming !== g.id && grip(g.id, g.title, <DropdownMenuItem onSelect={() => ungroup(g)}>Ungroup</DropdownMenuItem>)}
      </SidebarMenuItem>
      {g.open && <li><Reorderable ids={g.items} commit={(items) => setGroup(g.id, { items })} render={(id, h) => row(itemOf(id), h, g)} /></li>}
    </Fragment>
  );

  // Settings opens over the page; on a phone the sidebar's Sheet steps aside first.
  const openSettings = () => { if (isMobile) setOpenMobile(false); setSettingsOpen(true); };
  return (
    <>
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="group-data-[collapsible=icon]:px-1">
        <SidebarMenu>
          <SidebarMenuItem>
            {/* Collapsed to icons, the header is the mark alone, centred over the icons below it. */}
            <SidebarMenuButton asChild size="lg" tooltip={tip(TITLE)} className="group-data-[collapsible=icon]:justify-center">
              <Link to="/" onClick={newApp}>
                <PrismMark className="size-6 shrink-0" />
                <span className="font-display text-base font-semibold group-data-[collapsible=icon]:hidden">{TITLE}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="group-data-[collapsible=icon]:px-1">
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={tip("New app")}
                  onClick={newApp}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
                >
                  <CirclePlus />
                  <span>New app</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <Reorderable ids={shown} commit={commit} join={join} render={(id, handle) => {
              const g = layout.groups.find((x) => x.id === id);
              return g ? groupRow(g, handle) : row(itemOf(id), handle);
            }}>
              <SidebarMenuItem>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <SidebarMenuButton title="More">
                      <Ellipsis />
                      <span>More</span>
                    </SidebarMenuButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="start" className="min-w-48">
                    {tucked.map((item) => (
                      <DropdownMenuItem key={item.to} asChild={item.to !== SEARCH} onSelect={item.to === SEARCH ? () => setSearching(true) : undefined}>
                        {item.to === SEARCH ? <><item.icon />{item.title}</> : <Link to={item.to}><item.icon />{item.title}</Link>}
                      </DropdownMenuItem>
                    ))}
                    {tucked.length > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuItem onSelect={() => setPicking("add")}><Plus />Add to sidebar…</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => keep(DEFAULT_LAYOUT)}><RotateCcw />Reset sidebar</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            </Reorderable>
            <p id="reorder-help" className="sr-only">Drag an item by its grip to move it, or onto another item to group them; Alt with the up or down arrow moves it too. Press the grip to rename it or more.</p>
          </SidebarGroupContent>
        </SidebarGroup>
        <RecentApps />
        <TextSize />
      </SidebarContent>
      {/* One row under a hairline: who you are at the left, the gear at the right. Collapsed, the two marks
          stack and no word is shown. */}
      <SidebarFooter data-slot="account-bar" className="border-t border-sidebar-border p-2 group-data-[collapsible=icon]:px-1">
        <div className="flex items-center gap-[5px] group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-[8px]">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button type="button" data-slot="account-trigger" aria-label="Prism ID and account menu" title={collapsed ? "Prism ID" : undefined}
                className="flex h-[34px] min-w-0 max-w-full items-center gap-[8px] rounded-md pr-[8px] pl-[5px] text-left text-sm text-sidebar-foreground outline-hidden transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                <span aria-hidden="true" className="flex size-[21px] shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
                  <UserRound className="size-[13px]" strokeWidth={2.25} />
                </span>
                <span className="truncate font-medium group-data-[collapsible=icon]:hidden">Prism ID</span>
                <ChevronDown aria-hidden="true" className="-ml-[3px] size-[13px] shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" strokeWidth={2.5} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side={collapsed ? "right" : "top"} align="start" sideOffset={8}
              className="w-[calc(233px-13px)] p-[5px]">
              <DropdownMenuLabel className="flex items-center gap-[8px] px-[8px] py-[8px] font-normal">
                <span aria-hidden="true" className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
                  <UserRound className="size-[16px]" strokeWidth={2.25} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">Prism ID</span>
                  <span className="block text-xs leading-snug text-muted-foreground">One ID for every Prism app, no password</span>
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onSelect={openPrismId}>
                  <KeyRound />Devices and recovery
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setHelpDialog({ open: true })}>
                  <HelpCircle />Help
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <span aria-hidden="true" className="flex-1 group-data-[collapsible=icon]:hidden" />
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" data-slot="settings-trigger" aria-label="Open settings" onClick={openSettings}
                className="flex size-[34px] shrink-0 items-center justify-center rounded-md text-sidebar-foreground/70 outline-hidden transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:size-8">
                <Settings className="size-[18px]" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side={collapsed ? "right" : "top"} hidden={isMobile}>Settings <span className="ml-1 opacity-60">{MOD} ,</span></TooltipContent>
          </Tooltip>
        </div>
        <HelpDialog />
      </SidebarFooter>
      <SidebarRail />
      <SearchPalette open={searching} onOpenChange={setSearching} allApps={byRecency} onSelectApp={openApp}
        onSelectChat={(chatId, appId) => selectChat({ chatId, appId })} onNewApp={newApp} />
      <CommandDialog open={picking !== null} onOpenChange={(on) => !on && setPicking(null)} title={picking?.startsWith("@") ? "Change app" : `Add to ${layout.groups.find((g) => `+${g.id}` === picking)?.title ?? "sidebar"}`}
        description="Choose a page or an app" className="sm:max-w-md">
        <CommandInput placeholder={picking?.startsWith("@") ? "Find an app" : "Find a page or an app"} />
        <CommandList>
          <CommandEmpty>Nothing by that name.</CommandEmpty>
          {!picking?.startsWith("@") && tucked.length > 0 && (
            <CommandGroup heading="Foundry">
              {tucked.filter((item) => item.to !== THEATER).map((item) => <CommandItem key={item.to} value={item.title} onSelect={() => choose(item.to, item.title)}><item.icon />{item.title}</CommandItem>)}
            </CommandGroup>
          )}
          <CommandGroup heading="Your apps">
            {byRecency.map((a) => <CommandItem key={`a${a.id}`} value={`${a.name} #a${a.id}`} onSelect={() => choose({ app: a.id }, a.name)}><Mark kind={kindOf(a.name)} />{a.name}</CommandItem>)}
          </CommandGroup>
          <CommandGroup heading="Prism apps">
            {prism.map((a) => <CommandItem key={a.holo.sha256} value={`${a.name} ${a.address} #${a.holo.sha256}`} onSelect={() => choose({ holo: a.holo.sha256 }, a.name, kindOf(`${a.name} ${a.purpose}`))}>
              <Mark kind={kindOf(`${a.name} ${a.purpose}`)} />{a.name}<span className="ml-auto truncate text-xs text-muted-foreground">holo://{a.address}</span></CommandItem>)}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </Sidebar>
    {/* Mounted only while open: on the build screen, whose page changes on every edit, it costs nothing. */}
    {settingsOpen && <SettingsOverlay open onOpenChange={setSettingsOpen} />}
    </>
  );
}

const MOD = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

// Settings over the page, as a desktop app keeps it: centred, the sections at the left and one at a time at the
// right. The page itself is upstream's settings screen as the build patches it (loaded with its own chunk, as
// its route is), so every control and its storage are unchanged; the sections are read from what it draws,
// never listed twice, and the search runs over upstream's own index of settings.
const SettingsPage = lazy(() => import("@/pages/settings"));
const SECTION_MARKS: Record<string, LucideIcon> = {
  "general-settings": SlidersHorizontal,
  "workflow-settings": Workflow,
  "ai-settings": Sparkles,
  telemetry: Activity,
  integrations: Plug,
  "agent-permissions": ShieldCheck,
  advanced: Wrench,
  experiments: FlaskConical,
  "danger-zone": TriangleAlert,
};
type Section = { id: string; title: string };

function SettingsOverlay({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [pane, setPane] = useState<HTMLDivElement | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const flash = useRef<HTMLElement | null>(null);
  // A link inside Settings leads to another page: the overlay steps aside for it.
  const href = useLocation({ select: (l) => l.href });
  const openedAt = useRef(href);
  useEffect(() => { if (href !== openedAt.current) onOpenChange(false); }, [href]); // eslint-disable-line react-hooks/exhaustive-deps
  // The sections are the cards the settings page draws, each with its id and its title, in order.
  useEffect(() => {
    if (!pane) return;
    const read = () => {
      const found = [...pane.querySelectorAll<HTMLElement>('[data-slot="card"][id]')].map((card) => ({
        id: card.id,
        title: card.querySelector('[data-slot="card-title"]')?.textContent?.trim() || card.id,
      }));
      setSections((was) => (was.map((s) => s.id).join() === found.map((s) => s.id).join() ? was : found));
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(pane, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [pane]);
  const shown = active && sections.some((s) => s.id === active) ? active : sections[0]?.id ?? null;
  const q = query.trim().toLowerCase();
  const matches = q
    ? SETTINGS_SEARCH_INDEX.filter((item) =>
        sections.some((s) => s.id === item.sectionId) &&
        [item.label, item.description, item.sectionLabel, ...item.keywords].some((w) => w.toLowerCase().includes(q)))
    : [];
  const go = (sectionId: string, settingId?: string) => {
    setActive(sectionId);
    setQuery("");
    requestAnimationFrame(() => {
      const target = settingId ? pane?.querySelector<HTMLElement>(`[id="${settingId}"]`) : null;
      if (!target) { pane?.scrollTo({ top: 0 }); return; }
      target.scrollIntoView({ block: "center" });
      flash.current?.removeAttribute("data-found");
      target.setAttribute("data-found", "");
      flash.current = target;
      setTimeout(() => target.removeAttribute("data-found"), 1600);
    });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} data-slot="settings-overlay" aria-describedby={undefined}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="flex h-[min(550px,85vh)] w-[min(890px,90vw)] max-w-none gap-0 overflow-hidden border-[color-mix(in_srgb,var(--popover-foreground)_12%,transparent)] bg-[color-mix(in_srgb,var(--popover)_97%,transparent)]! p-0 text-popover-foreground shadow-[0_34px_89px_-21px_rgb(0_0_0/0.6)] backdrop-blur-[28px] sm:max-w-none max-md:h-dvh max-md:w-screen max-md:flex-col max-md:rounded-none max-md:border-0">
        <nav aria-label="Settings sections" className="flex w-[233px] shrink-0 flex-col gap-[8px] border-r bg-muted/40 p-[13px] max-md:w-full max-md:border-r-0 max-md:border-b">
          {/* On a phone the close sits before the title: the page's own switches hold the top right corner. */}
          <div className="flex items-center gap-[5px] px-[5px] pt-[5px] pb-[5px] max-md:-ml-[8px]">
            <button type="button" aria-label="Close settings" onClick={() => onOpenChange(false)}
              className="flex size-[34px] items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground md:hidden">
              <X className="size-4" />
            </button>
            <DialogTitle className="text-base font-semibold">Settings</DialogTitle>
          </div>
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[8px] size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search settings" aria-label="Search settings"
              className="h-[34px] pl-[29px] text-sm" />
          </div>
          {q ? (
            <div className="flex min-h-0 flex-col gap-px overflow-y-auto max-md:max-h-[34vh]">
              {matches.length === 0 && <p className="px-[8px] py-[8px] text-sm text-muted-foreground">No setting matches.</p>}
              {matches.map((item) => (
                <button key={item.id} type="button" onClick={() => go(item.sectionId, item.id)}
                  className="flex flex-col rounded-md px-[8px] py-[5px] text-left hover:bg-accent">
                  <span className="truncate text-sm">{item.label}</span>
                  <span className="truncate text-xs text-muted-foreground">{item.sectionLabel}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex min-h-0 flex-col gap-px overflow-y-auto max-md:flex-row max-md:overflow-x-auto max-md:overflow-y-hidden">
              {sections.length === 0 && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[34px] w-full" />)}
              {sections.map((s) => {
                const Mark = SECTION_MARKS[s.id] ?? SlidersHorizontal;
                const on = s.id === shown;
                return (
                  <button key={s.id} type="button" title={s.title} aria-current={on ? "page" : undefined} onClick={() => go(s.id)}
                    className={`flex h-[34px] shrink-0 items-center gap-[8px] rounded-md px-[8px] text-left text-sm transition-colors hover:bg-accent ${on ? "bg-accent font-medium" : ""} ${s.id === "danger-zone" ? "text-destructive" : on ? "text-foreground" : "text-muted-foreground"}`}>
                    <Mark aria-hidden="true" className="size-4 shrink-0" />
                    <span className="truncate">{s.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>
        <div className="relative flex min-w-0 flex-1 flex-col">
          <button type="button" aria-label="Close settings" onClick={() => onOpenChange(false)}
            className="absolute top-[13px] right-[13px] z-10 flex size-[34px] items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground max-md:hidden">
            <X className="size-4" />
          </button>
          {/* Only the chosen section is drawn; the tools Foundry docks under General stay with General. */}
          {shown && (
            <style>{`[data-settings-pane] [data-slot="card"][id]:not([id="${shown}"]){display:none}${shown === "general-settings" ? "" : `[data-settings-pane] div:has(> #general-settings) > :not([data-slot="card"]){display:none!important}`}`}</style>
          )}
          <div ref={setPane} data-settings-pane=""
            className="min-h-0 flex-1 overflow-y-auto px-[34px] py-[21px] max-md:px-[13px] [&>div]:overflow-visible [&>div]:p-0 [&>div>div>p:first-child]:hidden [&_[data-slot=card]]:gap-[21px] [&_[data-slot=card]]:rounded-none [&_[data-slot=card]]:border-0 [&_[data-slot=card]]:bg-transparent [&_[data-slot=card]]:py-0 [&_[data-slot=card]]:shadow-none [&_[data-slot=card-content]]:px-0 [&_[data-slot=card-header]]:border-b [&_[data-slot=card-header]]:px-0 [&_[data-slot=card-header]]:pr-[34px] [&_[data-slot=card-header]]:pb-[13px] [&_[data-slot=card-title]]:text-base [&_[data-found]]:rounded-md [&_[data-found]]:ring-2 [&_[data-found]]:ring-ring [&_[data-found]]:ring-offset-[5px] [&_[data-found]]:ring-offset-background">
            <Suspense fallback={<div className="flex flex-col gap-[13px]"><Skeleton className="h-[21px] w-[144px]" /><Skeleton className="h-[55px] w-full" /><Skeleton className="h-[55px] w-full" /></div>}>
              <SettingsPage />
            </Suspense>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// The user's apps, starred first, then the most recently changed; the open app shows its recent chats.
// Text size: one choice for every screen of Foundry. Every size is in rem, so the root's size scales it all; the
// browser keeps it and index.html paints it before the first frame. The three letters show the sizes they choose.
const TEXT_SIZES = [[14, "Small", 11], [16, "Default", 13], [18, "Large", 16]] as const;
function TextSize() {
  const [px, setPx] = useState(() => { try { return Number(localStorage.getItem("foundry.text.v1")) || 16; } catch { return 16; } });
  const choose = (n: number) => { setPx(n); document.documentElement.style.fontSize = `${n}px`; try { localStorage.setItem("foundry.text.v1", String(n)); } catch {} };
  return <div data-slot="text-size" className="mt-auto flex items-center justify-between gap-2 px-[13px] pt-[8px] pb-[13px] group-data-[collapsible=icon]:hidden"><span className="text-sm text-sidebar-foreground/70">Text size</span><div role="radiogroup" aria-label="Text size" className="flex h-[30px] items-center gap-[2px] rounded-full bg-sidebar-accent/70 p-[3px]">{TEXT_SIZES.map(([n, name, glyph]) => <button key={n} type="button" role="radio" aria-checked={px === n} aria-label={name} title={name} onClick={() => choose(n)} style={{ fontSize: glyph }} className="flex h-[24px] w-[30px] items-center justify-center rounded-full font-semibold leading-none text-sidebar-foreground/55 outline-hidden transition-[color,background-color,box-shadow] duration-200 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring aria-checked:bg-sidebar aria-checked:text-sidebar-foreground aria-checked:shadow-[0_1px_3px_rgb(0_0_0/0.25)]">A</button>)}</div></div>;
}

function RecentApps() {
  const { apps } = useLoadApps();
  const openApp = useOpenApp();
  const selectedAppId = useAtomValue(selectedAppIdAtom);
  const selectedChatId = useAtomValue(selectedChatIdAtom);
  const { chats } = useChats(selectedAppId);
  const { selectChat } = useSelectChat();
  const shown = useMemo(
    () =>
      [...apps]
        .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || +new Date(b.updatedAt) - +new Date(a.updatedAt))
        .slice(0, RECENT_APPS),
    [apps],
  );
  if (!shown.length) return null;
  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>Your apps</SidebarGroupLabel>
      <SidebarMenu>
        {shown.map((app) => (
          <SidebarMenuItem key={app.id}>
            <SidebarMenuButton isActive={app.id === selectedAppId} onClick={() => openApp(app.id)}>
              <span className="truncate">{app.name}</span>
            </SidebarMenuButton>
            {app.isFavorite && (
              <SidebarMenuBadge>
                <Star className="size-3" />
              </SidebarMenuBadge>
            )}
            {app.id === selectedAppId && chats.length > 0 && (
              <SidebarMenuSub>
                {chats.slice(0, RECENT_CHATS).map((chat) => (
                  <SidebarMenuSubItem key={chat.id}>
                    <SidebarMenuSubButton
                      asChild
                      isActive={chat.id === selectedChatId}
                    >
                      <button type="button" className="w-full" onClick={() => selectChat({ chatId: chat.id, appId: app.id })}>
                        <span className="truncate">{chat.title || "New chat"}</span>
                      </button>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            )}
          </SidebarMenuItem>
        ))}
        {apps.length > shown.length && (
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="text-sidebar-foreground/70">
              <Link to="/apps">
                <span>All apps ({apps.length})</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}

// An app's window is an isolated holospace: the Prism shell's page, on its own origin, in embed mode (no bar of its
// own). It fetches the app, checks its bytes against the address it was asked for and runs it; this page reads nothing
// of it and hears only its { holospace } reports, its theme request and the apps it opens, from that frame alone.
const SHELL = new URL("https://hologram-technologies.github.io/holospace-shell/space.html");
const STORE = "https://uor-foundation.github.io/prism-app-store/";
// The Prism registry (UOR-Foundation/prism-registry): every app made with `npx prism-code@latest init`, rebuilt from
// source, verified and addressed by BLAKE3. Same origin as this page, so no connect-src change.
const INDEX = "https://uor-foundation.github.io/prism-registry/index/";
// Messenger names its current holo in holo.json ({ sha256, url }); until it is published, its first published holo.
const MESSENGER = "https://hologram-technologies.github.io/holo-messenger/";
const MESSENGER_HOLO = { sha256: "0567f84562e45fd3c49be800eaa88a1e8c9858c9583710ca886ff692275b0cc9", url: `${MESSENGER}app.holo` };
type Holo = { sha256: string; url: string };
type Listed = { name: string; address: string; owner: string; purpose: string; fingerprint: string; live?: string; repository?: string; holo: Holo; examples: { passed: number; total: number } };
type Space = { name?: string; address?: string; link?: string; verdict?: "wait" | "good" | "bad"; label?: string; ide?: "none" | "closed" | "open" };
// What a window opens: the shell's address, and what the address bar shows of it before the holospace reports.
type Opened = { src: string; space: Space };
const spaceAtom = atom<Space>({});
const reloadAtom = atom(0);
// The toolbar's IDE control: each press asks the holospace in the window to open or close its IDE on the running app.
const ideAtom = atom(0);
// The IDE control reached for: the shown window boots its IDE out of sight (holospaceHostIde "warm"), so the press is
// instant. Once the IDE has been opened on this visit, every app shown next has its IDE booted so too.
const ideWarmAtom = atom(0);
let ideUsed = false;
const isHolo = (h: Holo | undefined): h is Holo => /^[0-9a-f]{64}$/.test(h?.sha256 ?? "") && !!h?.url?.startsWith("https://");
const opening = (holo: Holo, space: Space): Opened => ({ src: `${SHELL.href}#${new URLSearchParams({ app: `sha256:${holo.sha256}`, holo: holo.url, embed: "1" })}`, space });
// Every app the Prism index lists with its holo named, read once per page. The holospace judges each as it opens it.
// The pointer is asked for past the browser's cache: the registry replaces its snapshot and drops the old one, so a
// pointer kept for minutes names a snapshot that is gone (404), and nothing listed would open.
let listing: Promise<Listed[]> | null = null;
function listed(): Promise<Listed[]> {
  listing ??= fetch(`${INDEX}current.json`, { cache: "no-cache" }).then((r) => r.json()).then((p) => fetch(INDEX + p.path)).then((r) => r.json())
    .then((index) => (index.apps as Listed[]).filter((a) => isHolo(a.holo)))
    .catch((error) => { listing = null; throw error; });
  return listing;
}
// The holospace reports its content address; the bar names an app by its readable slug, as the frame does
// ("Prism App Store" is holo://prism-app-store). A listed app's slug comes from the index instead.
const slugOf = (name?: string) => name?.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || undefined;
const lookOf = () => (document.documentElement.dataset.holoImmersive === "on" ? "immersive" : document.documentElement.dataset.holoPalette === "light" ? "light" : "dark");

// The window shows the holospace once the app's own page has drawn (its report says shown), or once it is refused,
// so nothing half-built or white is ever seen; until then a quiet ring. A shell that never says shown is shown at 8 s.
// Reload, while the window is shown, opens the same address in a fresh document. A window kept while another page
// shows (Messenger's) runs on, but tells the address bar nothing and opens nothing until it is shown again.
// The visitor's one Prism ID, for the app in a holospace window (holospace-shell's servePrism): the app's own session,
// which the holospace names https://<name>.holospace.invalid and the frame signs for no other name, data signed with
// that session's key, a session checked, the app's own workspace key (derived for it, never this page's), and this
// page's Prism ID panel. The keys never leave this page's frame.
type PrismFrame = HTMLElement & { detailsFor(app: string, title: string, keys: string[], why?: string): Promise<unknown>; sessionFor(app: string): Promise<unknown>; signFor(app: string, data: Uint8Array): Promise<unknown>; workspaceFor(app: string): Promise<Uint8Array>; panels(): Promise<{ verifySession(session: unknown, options: unknown): Promise<unknown> }> };
type PrismAsk = { holospacePrism: number; op: string; app: string; data: Uint8Array; session: unknown; options: unknown; keys: string[]; why?: string; title?: string };
const PRISM_OPS: Record<string, (frame: PrismFrame, m: PrismAsk) => unknown> = {
  session: (frame, m) => frame.sessionFor(m.app), sign: (frame, m) => frame.signFor(m.app, m.data),
  verify: async (frame, m) => (await frame.panels()).verifySession(m.session, m.options), workspace: (frame, m) => frame.workspaceFor(m.app), details: (frame, m) => frame.detailsFor(m.app, m.title ?? "", m.keys, m.why), panel: () => openPrismId(),
};
function answerPrism(to: Window, m: PrismAsk, name?: string) {
  if (name) m = { ...m, title: name };   // the app a request for details names: this window's own name for it, else the holospace's
  const reply = (r: object) => to.postMessage({ holospacePrism: m.holospacePrism, ...r }, SHELL.origin);
  if (!Object.hasOwn(PRISM_OPS, m.op) || !window.__prismFrame) return reply({ ok: false, error: "prism.request" });
  dispatchEvent(new Event("scroll"));   // the app is being used: the frame, which loads its Prism ID on the visitor's first move on this page, takes it as one
  window.__prismFrame().then((frame) => PRISM_OPS[m.op](frame as PrismFrame, m)).then((value) => reply({ ok: true, value: value ?? null }), (e) => reply({ ok: false, error: e?.code ?? e?.name ?? "refused" }));
}
function HolospaceWindow({ opened, failure, title, shown = true, name }: { opened: Opened | null; failure: string | null; title: string; shown?: boolean; name?: string }) {
  const navigate = useNavigate();
  const setSpace = useSetAtom(spaceAtom);
  const reloads = useAtomValue(reloadAtom);
  const seen = useRef(reloads);
  const [fresh, setFresh] = useState(0);
  useEffect(() => { if (seen.current !== reloads) { seen.current = reloads; if (shown) setFresh((n) => n + 1); } }, [reloads, shown]);
  const frame = useRef<HTMLIFrameElement>(null);
  const ideAsks = useAtomValue(ideAtom);
  const handled = useRef(ideAsks);
  useEffect(() => {
    if (ideAsks === handled.current) return;
    handled.current = ideAsks;
    if (shown) { ideUsed = true; frame.current?.contentWindow?.postMessage({ holospaceHostIde: "toggle" }, SHELL.origin); }
  }, [ideAsks, shown]);
  const warmAsks = useAtomValue(ideWarmAtom);
  const warmIde = () => frame.current?.contentWindow?.postMessage({ holospaceHostIde: "warm" }, SHELL.origin);
  useEffect(() => { if (warmAsks && shown) warmIde(); }, [warmAsks, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const id = opened && `${opened.src}|${fresh}`;
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const ready = !!id && readyFor === id;
  useEffect(() => { if (ready && shown && ideUsed) { const t = setTimeout(warmIde, 800); return () => clearTimeout(t); } }, [ready, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const [said, setSaid] = useState<{ id: string | null; r?: Space }>({ id: null });
  const r = said.id === id ? said.r : undefined;
  useEffect(() => {
    if (shown) setSpace({ ...opened?.space, verdict: "wait", ...(r && { verdict: r.verdict, label: r.label, ide: r.ide, name: r.name ?? opened?.space.name, address: opened?.space.address ?? slugOf(r.name) }) });
  }, [shown, opened, r, setSpace]);
  useEffect(() => {
    const tell = () => frame.current?.contentWindow?.postMessage({ holospaceHostTheme: lookOf() }, SHELL.origin);
    const hear = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== SHELL.origin) return;
      if (e.data?.holospace?.shown || e.data?.holospace?.verdict === "bad") setReadyFor(id);
      if (e.data?.holospaceAsks === "theme") tell();
      if (Number.isSafeInteger(e.data?.holospacePrism) && !("ok" in e.data)) answerPrism(e.source as Window, e.data, name);
      // An app the running one opens (the App Store's Open): a listed app, by its holo's SHA-256, opens in the App
      // Store's window, so the toolbar's back returns to where it was opened from.
      const opens = /^sha256:([0-9a-f]{64})$/.exec(e.data?.holospaceOpens?.app ?? "")?.[1];
      if (opens && shown) navigate({ to: "/store", search: { app: opens } as never });
      if (e.data?.holospace) setSaid({ id, r: e.data.holospace });
    };
    const watch = new MutationObserver(tell);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-holo-palette", "data-holo-immersive"] });
    addEventListener("message", hear);
    return () => { watch.disconnect(); removeEventListener("message", hear); };
  }, [id, shown, navigate]);
  return (
    <div className="relative min-h-0 flex-1">
      {failure && <p className="absolute inset-0 grid place-items-center p-8 text-center text-muted-foreground">{failure} Reload to try again.</p>}
      {!ready && !failure && <span aria-hidden="true" className="absolute top-1/2 left-1/2 size-5 -translate-1/2 animate-spin rounded-full border-2 border-foreground/15 border-t-foreground/60" />}
      {/* The frame is light-scheme, as the holospace page is (its scheme is the default): a browser paints an opaque
          ground behind a frame whose page differs in scheme, which in Immersive hid the photo behind a white page. */}
      {opened && <iframe ref={frame} key={id} src={opened.src} onLoad={() => setTimeout(() => setReadyFor(id), 8000)} title={title} allow="fullscreen; clipboard-write"
        className={`absolute inset-0 size-full border-0 bg-transparent transition-opacity duration-300 [color-scheme:light] ${ready ? "opacity-100" : "opacity-0"}`} />}
    </div>
  );
}

// Every app runs in a window of its own, named by its content address: its holo's SHA-256, as the Prism index names it
// ("store" and "messenger" for the App Store and Messenger). The four last used are kept alive while another shows, as
// Messenger always was, so going back to one is instant and finds it as it was left: its holospace is not opened,
// fetched or judged again. A window is found once per name, however it is reached (the sidebar, the App Store's Open,
// the address bar). Reaching for an app (the pointer on its sidebar item) opens its window hidden, so a click finds
// it ready. Messenger, once opened, is always kept, so it stays online. The routes themselves draw nothing.
let messengerAt: Promise<Holo> | null = null;
const messengerHolo = () => (messengerAt ??= fetch(`${MESSENGER}holo.json`).then((r) => r.json())
  .then((h) => ({ sha256: h.sha256, url: new URL(h.url, MESSENGER).href })).then((h) => (isHolo(h) ? h : MESSENGER_HOLO), () => MESSENGER_HOLO));
const KEPT = 4;
const warmAtom = atom<string | null>(null);
const found = new Map<string, Promise<Opened>>();
const windowOf = (key: string) => {
  if (!found.has(key)) found.set(key, (key === "messenger" ? messengerHolo().then((h) => opening(h, { address: "messenger" }))
    : key === "store" ? fetch(STORE).then((r) => r.text()).then((page) => ({ src: `${SHELL.href}#${new URL(/url=([^"]+)"/.exec(page)![1].replaceAll("&amp;", "&")).hash.slice(1)}&embed=1`, space: { link: STORE } }))
    : listed().then((all) => { const a = all.find((x) => x.holo.sha256 === key); if (!a) throw new Error(`no listed app ${key}`); return opening(a.holo, { name: a.name, address: a.address, link: a.live }); }))
    .catch((error) => { found.delete(key); throw error; }));
  return found.get(key)!;
};
export const StorePage = () => null;
export const MessengerPage = () => null;
export function HolospaceWindows() {
  const isActive = useIsActive();
  const app = useLocation({ select: (l) => (l.search as { app?: string }).app });
  const want = isActive("/messenger") ? "messenger" : isActive("/store") ? app ?? "store" : null;
  const warm = useAtomValue(warmAtom);
  const [recent, setRecent] = useState<string[]>([]);
  const [opened, setOpened] = useState<Record<string, Opened>>({});
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => { if (want) setRecent((r) => [want, ...r.filter((k) => k !== want)]); }, [want]);
  useEffect(() => { if (warm) setRecent((r) => (r.includes(warm) ? r : [...r, warm])); }, [warm]);
  const live = [...recent.filter((k) => k === "messenger"), ...recent.filter((k) => k !== "messenger").slice(0, KEPT)];
  useEffect(() => {
    for (const key of live) if (!opened[key]) windowOf(key).then((o) => setOpened((all) => ({ ...all, [key]: o })), () => setFailed(key));
  }, [live.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {live.filter((key) => opened[key]).map((key) => (
        <div key={key} className={`absolute inset-0 flex ${key === want ? "" : "invisible"}`}>
          <HolospaceWindow opened={opened[key]} failure={null} title={key === "messenger" ? "Messenger" : key === "store" ? "App Store" : "Prism app"} shown={key === want} name={key === "messenger" ? "Messenger" : undefined} />
        </div>
      ))}
      {want && !opened[want] && (failed === want
        ? <p className="absolute inset-0 grid place-items-center p-8 text-center text-muted-foreground">{want === "store" ? "The App Store could not be reached." : "This app is not in the Prism index."} Reload to try again.</p>
        : <span aria-hidden="true" className="absolute top-1/2 left-1/2 size-5 -translate-1/2 animate-spin rounded-full border-2 border-foreground/15 border-t-foreground/60" />)}
    </>
  );
}

const hueOf = (fp: string) => parseInt(fp.slice(0, 4), 16) % 360;
const initials = (name: string) => { const w = name.match(/\p{L}+/gu) ?? ["?"]; return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); };
const toolButton = "inline-flex size-[34px] shrink-0 items-center justify-center rounded-full text-foreground/80 outline-hidden transition-[background-color,color,transform] hover:bg-foreground/10 hover:text-foreground active:scale-[.92] focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[18px]";

// The page each section is, named in the address bar while it shows no app (FoundryExperience theaterInSidebar:
// the header names the page).
const TITLES: [string, string][] = [
  ["/store", "App Store"],
  ["/messenger", "Messenger"],
  ["/apps", "Apps"],
  ["/templates", "Templates"],
  ["/library", "Library"],
  ["/theater", "Theater"],
  ["/plugins", "Plugins"],
  ["/settings", "Settings"],
];

// The address bar. At rest it shows holo:// and the open app's address with the verdict's shield, as the frame
// does; elsewhere it names the page, and on Home it is the search. On focus it finds apps by name, maker, address
// or purpose; arrow keys choose, Enter opens in the App Store's window, Escape puts it back. Ctrl or Cmd L focuses
// it. The Prism index is read only once the visitor asks for it here, never when a page merely loads.
function AddressBar() {
  const navigate = useNavigate();
  const isActive = useIsActive();
  const space = useAtomValue(spaceAtom);
  const at = (isActive("/store") || isActive("/messenger")) && space.address ? space.address : null;
  const page = at ? undefined : TITLES.find(([p]) => isActive(p))?.[1];
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState<Listed[]>([]);
  const [pick, setPick] = useState(0);
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") { e.preventDefault(); field.current?.focus(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const q = query.trim().replace(/^holo:\/\//i, "").toLowerCase();
  const picks = (q ? all.filter((a) => [a.name, a.owner, a.address, a.purpose].some((f) => String(f).toLowerCase().includes(q))) : all).slice(0, 7);
  const go = (a: Listed) => { field.current?.blur(); navigate({ to: "/store", search: { app: a.holo.sha256 } as never }); };
  const shield = space.verdict === "good" ? "text-[var(--success)]" : space.verdict === "bad" ? "text-[var(--destructive)]" : "text-muted-foreground";
  return (
    <form role="search" autoComplete="off" className="relative mx-2 min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); if (picks[pick]) go(picks[pick]); }}>
      <div className="flex h-9 items-center gap-2.5 rounded-full border border-foreground/15 bg-foreground/[.04] pr-1 pl-3 transition-[background-color,border-color,box-shadow] duration-150 hover:border-foreground/25 focus-within:border-foreground/35 focus-within:bg-popover focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--foreground)_8%,transparent),0_8px_24px_rgb(0_0_0/.25)]">
        {at && !editing
          ? <ShieldCheck aria-label={space.label} className={`size-4 shrink-0 ${shield}`} strokeWidth={2} />
          : <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} />}
        <div className="relative h-full min-w-0 flex-1">
          <input ref={field} type="text" role="combobox" aria-label="Search Prism apps, or paste a holo address" aria-autocomplete="list" aria-expanded={editing}
            aria-controls="address-picks" aria-activedescendant={editing && picks.length ? `address-pick-${pick}` : undefined}
            placeholder={page && !editing ? "" : "Search Prism apps"} spellCheck={false} autoCapitalize="none" enterKeyHint="go"
            value={editing ? query : at ? `holo://${at}` : ""}
            onFocus={(e) => { listed().then(setAll, () => {}); setEditing(true); setQuery(at ? `holo://${at}` : ""); setPick(0); requestAnimationFrame(() => e.target.select()); }}
            onBlur={() => setTimeout(() => setEditing(false), 120)}
            onChange={(e) => { setQuery(e.target.value); setPick(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && picks.length) { e.preventDefault(); setPick((pick + 1) % picks.length); }
              else if (e.key === "ArrowUp" && picks.length) { e.preventDefault(); setPick((pick - 1 + picks.length) % picks.length); }
              else if (e.key === "Escape") { e.preventDefault(); e.currentTarget.blur(); }
            }}
            className={`absolute inset-0 w-full bg-transparent p-0 text-sm font-medium outline-none placeholder:text-muted-foreground ${at && !editing ? "text-transparent" : ""}`} />
          {at && !editing && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center truncate text-sm">
              <span className="text-muted-foreground">holo://</span><span className="font-semibold">{at}</span>
            </span>
          )}
          {page && !editing && <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center truncate text-sm font-medium">{page}</span>}
        </div>
        {at && space.link && (
          <button type="button" aria-label="Copy link" title="Copy link" className={`${toolButton} size-7 [&_svg]:size-[15px]`}
            onClick={() => navigator.clipboard.writeText(space.link!).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }, () => {})}>
            <Share2 aria-hidden="true" />
          </button>
        )}
      </div>
      {copied && <span role="status" className="absolute top-[calc(100%+6px)] right-0 rounded-full border bg-popover px-2.5 py-1 text-sm">Link copied</span>}
      {editing && (
        <ul id="address-picks" role="listbox" className="absolute inset-x-0 top-[calc(100%+6px)] z-50 grid max-h-[60vh] gap-0.5 overflow-auto rounded-xl border bg-popover p-1.5 shadow-xl backdrop-blur-xl">
          {picks.length ? picks.map((a, i) => (
            <li key={a.holo.sha256} id={`address-pick-${i}`} role="option" aria-selected={i === pick} onPointerEnter={() => setPick(i)}
              onPointerDown={(e) => { e.preventDefault(); go(a); }}
              className="grid cursor-pointer grid-cols-[28px_1fr_auto] items-center gap-2.5 rounded-lg px-2 py-1.5 aria-selected:bg-accent">
              <span aria-hidden="true" className="grid size-7 place-items-center rounded-lg text-xs font-semibold text-white"
                style={{ background: `linear-gradient(145deg,hsl(${hueOf(a.fingerprint)} 50% 55%),hsl(${(hueOf(a.fingerprint) + 22) % 360} 55% 38%))` }}>{initials(a.name)}</span>
              <span className="grid min-w-0">
                <span className="truncate text-sm font-semibold">{a.name}</span>
                <span className="truncate text-sm text-muted-foreground">{a.purpose.split(/(?<=\.)\s/)[0]}</span>
              </span>
              <span className="text-sm text-muted-foreground max-md:hidden">holo://{a.address}</span>
            </li>
          )) : <li className="p-2.5 text-sm text-muted-foreground">{all.length ? `No Prism app matches "${q}"` : "Reading the Prism index…"}</li>}
        </ul>
      )}
    </form>
  );
}

// The site header, as a browser draws its toolbar: the sidebar, back, reload, then the address bar across the rest.
// Its right end is left clear for the appearance switch the page shell keeps at the top right.
export function SiteHeader() {
  const { toggleSidebar } = useSidebar();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const isActive = useIsActive();
  const inWindow = isActive("/store") || isActive("/messenger");
  const [reloads, setReloads] = useAtom(reloadAtom);
  const space = useAtomValue(spaceAtom);
  const setIde = useSetAtom(ideAtom);
  const setIdeWarm = useSetAtom(ideWarmAtom);
  // Reload opens the App Store's or Messenger's window again in a fresh holospace; anywhere else it reloads the page.
  const reload = () => (inWindow ? setReloads((n) => n + 1) : location.reload());
  return (
    <header className="relative z-20 flex h-(--header-height) shrink-0 items-center border-b bg-background/60 pr-[80px] backdrop-blur-xl backdrop-saturate-150 md:pr-[75px] lg:pr-[77px]">
      <div className="flex w-full min-w-0 items-center gap-1 px-2.5 lg:px-3">
        <button type="button" data-slot="sidebar-trigger" data-mobile-menu="" aria-label="Menu" onClick={toggleSidebar} className={`${toolButton} md:hidden`}>
          <Menu aria-hidden="true" />
        </button>
        <SidebarTrigger className={`${toolButton} hidden md:inline-flex`} />
        <Separator orientation="vertical" className="mx-1.5 data-[orientation=vertical]:h-5 max-md:hidden" />
        <button type="button" aria-label="Back" title="Back" disabled={!canGoBack} onClick={() => router.history.back()} className={toolButton}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <button type="button" aria-label="Reload" title="Reload" onClick={reload} className={toolButton}>
          <RotateCw key={reloads} aria-hidden="true" className={reloads ? "animate-[spin_.5s_cubic-bezier(.3,.7,.3,1)_1]" : undefined} />
        </button>
        <AddressBar />
        {/* Prism IDE, embedded: audit and edit the code of the app running in the window, in its own holospace. */}
        {/* Always in the bar: it acts once the window runs an app whose holospace offers the IDE. */}
        <button type="button" aria-label="Prism IDE: audit and edit this app's code" title="Prism IDE: audit and edit this app's code" aria-pressed={space.ide === "open"}
          disabled={!(inWindow && space.ide && space.ide !== "none")}
          onPointerEnter={() => setIdeWarm((n) => n + 1)} onFocus={() => setIdeWarm((n) => n + 1)}
          onClick={() => setIde((n) => n + 1)} className={`${toolButton} aria-pressed:bg-foreground/15 aria-pressed:text-foreground`}>
          <CodeXml aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

// A phone's way around: Home, Apps and Library in a floating bar at the foot of the page, as the sidebar's
// own links (the menu at the top left keeps everything else). The build screen has its own bar, so this one
// is drawn on every other screen, and only below the tablet width.
const TABS = NAV.filter((n) => n.to === "/" || n.to === "/apps" || n.to === "/library");
export function MobileTabBar() {
  const isActive = useIsActive();
  return (
    <nav data-slot="mobile-tabs" aria-label="Main" className="md:hidden">
      {TABS.map((tab) => {
        const on = isActive(tab.to, tab.exact);
        return (
          <Link key={tab.to} to={tab.to} aria-label={tab.title} title={tab.title} aria-current={on ? "page" : undefined} data-active={on ? "" : undefined}>
            <tab.icon aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}

// The shell's one search (Ctrl or Cmd K, and Search under Home): a centred palette, as the kit's command dialog
// draws it. The apps and chats are already in memory, so it filters as you type, with no debounce and no round
// trip. Recent ones show before a query; New app is always one choice away.
const SEARCH_TABS = ["All", "Apps", "Chats"] as const;
const RECENT_FOUND = 6;

function SearchPalette({ open, onOpenChange, onSelectApp, allApps, disableShortcut, onSelectChat, onNewApp }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectApp: (appId: number) => void;
  allApps: AppSearchResult[];
  disableShortcut?: boolean;
  onSelectChat?: (chatId: number, appId: number) => void;
  onNewApp?: () => void;
}) {
  const [tab, setTab] = useState<(typeof SEARCH_TABS)[number]>("All");
  const [query, setQuery] = useState("");
  const { chats } = useChats(null);
  useEffect(() => {
    if (disableShortcut) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onOpenChange(!open); }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange, disableShortcut]);
  // Opening starts clean: an empty query shows the recent ones.
  useEffect(() => { if (open) { setQuery(""); setTab("All"); } }, [open]);
  const searching = query.trim() !== "";
  const names = new Map(allApps.map((a) => [a.id, a.name]));
  const apps = tab === "Chats" ? [] : searching ? allApps : allApps.slice(0, RECENT_FOUND);
  const recent = [...chats].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const found = !onSelectChat || tab === "Apps" ? [] : searching ? recent : recent.slice(0, RECENT_FOUND);
  const then = (act: () => void) => () => { onOpenChange(false); act(); };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Search" description="Find an app or a chat" className="sm:max-w-xl" data-testid="app-search-dialog">
      <CommandInput placeholder={onSelectChat ? "Search apps and chats" : "Search apps"} value={query} onValueChange={setQuery} data-testid="app-search-input" />
      {onSelectChat && (
        <div className="flex gap-1 border-b px-3 py-2" role="tablist" aria-label="Search in">
          {SEARCH_TABS.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground aria-selected:bg-accent aria-selected:text-foreground">
              {t}
            </button>
          ))}
        </div>
      )}
      {/* A fixed height, so the box never jumps while the results change under the cursor. */}
      <CommandList className="h-[min(55vh,24rem)] max-h-none" data-testid="app-search-list">
        <CommandEmpty>No results</CommandEmpty>
        {apps.length > 0 && (
          <CommandGroup heading={searching ? "Apps" : "Recent apps"}>
            {apps.map((app) => (
              <CommandItem key={`a${app.id}`} value={`${app.name} #a${app.id}`} onSelect={then(() => onSelectApp(app.id))} data-testid={`app-search-item-${app.id}`}>
                <LayoutGrid />
                <span className="truncate">{app.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {found.length > 0 && (
          <CommandGroup heading={searching ? "Chats" : "Recent chats"}>
            {found.map((chat) => (
              <CommandItem key={`c${chat.id}`} value={`${chat.title || "New chat"} ${names.get(chat.appId) ?? ""} #c${chat.id}`} onSelect={then(() => onSelectChat?.(chat.id, chat.appId))}>
                <MessageSquare />
                <span className="truncate">{chat.title || "New chat"}</span>
                {names.get(chat.appId) !== chat.title && <span className="ml-auto truncate text-xs text-muted-foreground">{names.get(chat.appId)}</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {onNewApp && tab === "All" && (
          <CommandGroup heading="Actions">
            <CommandItem value="New app #new" onSelect={then(onNewApp)}>
              <CirclePlus />
              <span>New app</span>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
