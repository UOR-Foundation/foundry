// hologram-forge (ours, not upstream's; see VENDORED.md): the shell's sidebar and site header, in place of
// src/components/app-sidebar.tsx (hologram.screens.mjs; it is compiled at that path, so its imports
// resolve as upstream's did). The structure is shadcn's dashboard-01 block: an
// inset sidebar that collapses to icons, a primary action, the main navigation, the user's apps, and
// one account row at the foot (Prism ID and its menu at the left, the gear that opens Settings over the page at
// the right), and More, which holds the items the visitor tucks away (Edit sidebar). The visitor arranges the
// items: drag one to move it, or Alt with an arrow key. Every part is the kit's shadcn/ui component; upstream's
// hooks and atoms supply the data and the navigation, so the screens behind it are unchanged. The site header is
// a browser's toolbar: back, reload, and an address bar that finds any Prism app and opens it in the App Store's
// window, an isolated holospace (StorePage).
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Blocks,
  ChevronDown,
  CirclePlus,
  CodeXml,
  Ellipsis,
  FlaskConical,
  HelpCircle,
  House,
  KeyRound,
  LayoutGrid,
  Menu,
  MessageSquare,
  MonitorPlay,
  Plug,
  RotateCw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  TriangleAlert,
  UserRound,
  Workflow,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, useCanGoBack, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { atom, useAtom, useAtomValue, useSetAtom } from "jotai";
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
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
  { title: "Search", to: SEARCH, icon: Search },
  { title: "Apps", to: "/apps", icon: LayoutGrid },
  { title: "Library", to: "/library", icon: BookOpen },
  { title: "Theater", to: "/theater", icon: MonitorPlay },
  { title: "Templates", to: "/templates", icon: Store },
  { title: "Plugins", to: "/plugins", icon: Blocks },
];
const byTo = (to: string) => NAV.find((n) => n.to === to)!;
// The visitor's sidebar: its order, and what waits under More. Home always stays; it can move, never hide. Home
// and the App Store are shown at first, the rest wait under More. Theater sits right after Library and goes where
// Library goes (FoundryExperience theaterInSidebar): it is not moved, shown or hidden on its own. The choice is a
// convenience of this browser, so it lives in localStorage and a page without it shows the defaults.
const SIDEBAR_KEY = "holo.sidebar.v3";
const THEATER = "/theater";
const afterLibrary = (to: string) => (to === "/library" ? [to, THEATER] : [to]);
const withTheater = (hidden: string[]) => [...hidden.filter((to) => to !== "/" && to !== THEATER), ...(hidden.includes("/library") ? [THEATER] : [])];
const DEFAULT_LAYOUT = { order: NAV.map((n) => n.to), hidden: NAV.map((n) => n.to).filter((to) => to !== "/" && to !== "/store") };
type Layout = typeof DEFAULT_LAYOUT;
function readLayout(): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(SIDEBAR_KEY) ?? "null");
    const known = (list: unknown): string[] => (Array.isArray(list) ? list.filter((to) => NAV.some((n) => n.to === to)) : []);
    return saved ? { order: [...new Set([...known(saved.order), ...DEFAULT_LAYOUT.order])], hidden: withTheater(known(saved.hidden)) } : DEFAULT_LAYOUT;
  } catch { return DEFAULT_LAYOUT; }
}
// Drag: a press becomes a drag after 4 px, so a click is still a click. As the item passes another's middle the
// list reorders under it, and every item slides from where it was (FLIP), so the list always shows where it lands.
// Letting go keeps the order; Escape puts it back.
function useReorder(ids: string[], commit: (ids: string[]) => void) {
  const [live, setLive] = useState<string[] | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const tops = useRef(new Map<string, number>());
  const drag = useRef<{ id: string; y0: number; started: boolean } | null>(null);
  const order = live ?? ids;
  useLayoutEffect(() => {
    for (const el of list.current?.querySelectorAll<HTMLElement>("[data-nav]") ?? []) {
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
      const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-nav]") ?? [])].filter((el) => el.dataset.nav !== d.id);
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
      setLive((was) => { if (keep && was) commit(was); return null; });
    };
    const up = () => end(true);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && drag.current?.started) end(false); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("keydown", key);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("keydown", key); };
  }, [commit]);
  const handle = (id: string) => ({
    "data-nav": id,
    "data-lifted": live && drag.current?.id === id ? "" : undefined,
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
  const [editing, setEditing] = useState(false);
  const keep = (next: Layout) => { setLayout(next); try { localStorage.setItem(SIDEBAR_KEY, JSON.stringify(next)); } catch {} };
  const toggle = (to: string) => keep({ ...layout, hidden: withTheater(layout.hidden.includes(to) ? layout.hidden.filter((t) => t !== to) : [...layout.hidden, to]) });
  const shown = layout.order.filter((to) => !layout.hidden.includes(to) && to !== THEATER);
  const tucked = layout.order.filter((to) => layout.hidden.includes(to) && to !== THEATER).flatMap(afterLibrary).map(byTo);
  // What the list now shows is the order kept; items tucked under More, and Theater, keep their places.
  const reorder = useReorder(shown, (now) => { let i = 0; keep({ ...layout, order: layout.order.map((to) => (layout.hidden.includes(to) || to === THEATER ? to : now[i++])) }); });
  const open = (item: Nav) => (item.to === SEARCH ? { onClick: () => setSearching(true) } : {});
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
            <SidebarMenu ref={reorder.list} data-dragging={reorder.dragging ? "" : undefined} aria-describedby="reorder-help"
              className="data-[dragging]:cursor-grabbing data-[dragging]:select-none [&_[data-lifted]>*]:scale-[1.03] [&_[data-lifted]>*]:bg-popover [&_[data-lifted]>*]:shadow-lg [&_[data-lifted]]:z-10">
              {reorder.order.flatMap(afterLibrary).map(byTo).map((item) => (
                <SidebarMenuItem key={item.to} {...(item.to === THEATER ? {} : reorder.handle(item.to))}>
                  <SidebarMenuButton asChild={item.to !== SEARCH} tooltip={tip(item.title)} isActive={item.to !== SEARCH && isActive(item.to, item.exact)} {...open(item)}
                    className="transition-[transform,box-shadow,background-color] duration-150">
                    {item.to === SEARCH ? <><item.icon /><span>{item.title}</span></> : <Link to={item.to}><item.icon /><span>{item.title}</span></Link>}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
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
                    <DropdownMenuItem onSelect={() => setEditing(true)}>Edit sidebar…</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            </SidebarMenu>
            <p id="reorder-help" className="sr-only">Drag an item to move it, or press Alt with the up or down arrow.</p>
          </SidebarGroupContent>
        </SidebarGroup>
        <RecentApps />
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
                <DropdownMenuItem onSelect={openSettings}>
                  <Settings />Settings
                  <DropdownMenuShortcut>{MOD} ,</DropdownMenuShortcut>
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
            <TooltipContent side={collapsed ? "right" : "top"} hidden={isMobile}>Settings</TooltipContent>
          </Tooltip>
        </div>
        <HelpDialog />
      </SidebarFooter>
      <SidebarRail />
      <SearchPalette open={searching} onOpenChange={setSearching} allApps={byRecency} onSelectApp={openApp}
        onSelectChat={(chatId, appId) => selectChat({ chatId, appId })} onNewApp={newApp} />
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit sidebar</DialogTitle>
            <DialogDescription>Choose which items appear in your sidebar, and drag them there to reorder. The rest stay under More.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col">
            {layout.order.map(byTo).map((item) => (
              <label key={item.to} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-accent has-[:disabled]:cursor-default has-[:disabled]:opacity-60">
                <Checkbox checked={!layout.hidden.includes(item.to)} disabled={item.to === "/" || item.to === THEATER} onCheckedChange={() => toggle(item.to)} />
                <item.icon className="size-4 text-muted-foreground" />
                {item.title}
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => keep(DEFAULT_LAYOUT)}>Reset to default</Button>
            <Button onClick={() => setEditing(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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

// The App Store's window is an isolated holospace: the Prism shell's page, on its own origin, in embed mode (no
// bar of its own). It fetches the app, checks its bytes against the address it was asked for and runs it; this
// page reads nothing of it and hears only its { holospace } reports and its theme request, from that frame alone.
const SHELL = new URL("https://hologram-technologies.github.io/holospace-shell/space.html");
const STORE = "https://uor-foundation.github.io/prism-app-store/";
// The Prism registry (UOR-Foundation/prism-registry): every app made with `npx prism-code@latest init`, rebuilt from
// source, verified and addressed by BLAKE3. Same origin as this page, so no connect-src change.
const INDEX = "https://uor-foundation.github.io/prism-registry/index/";
type Listed = { name: string; address: string; owner: string; purpose: string; fingerprint: string; live?: string; holo: { sha256: string; url: string }; examples: { passed: number; total: number } };
type Space = { name?: string; address?: string; link?: string; verdict?: "wait" | "good" | "bad"; label?: string; ide?: "none" | "closed" | "open" };
const spaceAtom = atom<Space>({});
const reloadAtom = atom(0);
// The toolbar's IDE control: each press asks the holospace in the window to open or close its IDE on the running app.
const ideAtom = atom(0);
// Every app the Prism index lists with its holo named, read once per page. The holospace judges each as it opens it.
let listing: Promise<Listed[]> | null = null;
function listed(): Promise<Listed[]> {
  listing ??= fetch(`${INDEX}current.json`).then((r) => r.json()).then((p) => fetch(INDEX + p.path)).then((r) => r.json())
    .then((index) => (index.apps as Listed[]).filter((a) => /^[0-9a-f]{64}$/.test(a.holo?.sha256 ?? "") && a.holo.url?.startsWith("https://")))
    .catch((error) => { listing = null; throw error; });
  return listing;
}
// The holospace reports its content address; the bar names an app by its readable slug, as the frame does
// ("Prism App Store" is holo://prism-app-store). A listed app's slug comes from the index instead.
const slugOf = (name?: string) => name?.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || undefined;
const lookOf = () => (document.documentElement.dataset.holoImmersive === "on" ? "immersive" : document.documentElement.dataset.holoPalette === "light" ? "light" : "dark");

// /store opens the App Store itself, at the address its published page names (it is rebuilt hourly, so never a
// kept one); /store?app=<sha256> opens that listed app instead. Reload opens the same address in a fresh document.
export function StorePage() {
  const app = useLocation({ select: (l) => (l.search as { app?: string }).app });
  const navigate = useNavigate();
  const reloads = useAtomValue(reloadAtom);
  const setSpace = useSetAtom(spaceAtom);
  const frame = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // The window shows the holospace once the app's own page has drawn (its report says shown), or once it is refused,
  // so nothing half-built or white is ever seen; until then a quiet ring. A shell that never says shown is shown at 8 s.
  const [ready, setReady] = useState(false);
  const ideAsks = useAtomValue(ideAtom);
  const handled = useRef(ideAsks);
  useEffect(() => {
    if (ideAsks === handled.current) return;
    handled.current = ideAsks;
    frame.current?.contentWindow?.postMessage({ holospaceHostIde: "toggle" }, SHELL.origin);
  }, [ideAsks]);
  useEffect(() => {
    let live = true;
    setSrc(null); setFailed(false); setReady(false); setSpace({ verdict: "wait" });
    const where = app
      ? listed().then((all) => {
        const a = all.find((x) => x.holo.sha256 === app);
        if (!a) throw new Error(`no listed app ${app}`);
        if (live) setSpace({ name: a.name, address: a.address, link: a.live, verdict: "wait" });
        return new URLSearchParams({ app: `sha256:${a.holo.sha256}`, holo: a.holo.url });
      })
      : fetch(STORE).then((r) => r.text()).then((page) => new URLSearchParams(new URL(/url=([^"]+)"/.exec(page)![1].replaceAll("&amp;", "&")).hash.slice(1)));
    where.then((hash) => { hash.set("embed", "1"); if (live) setSrc(`${SHELL.href}#${hash}`); }, () => live && setFailed(true));
    return () => { live = false; };
  }, [app, setSpace]);
  useEffect(() => {
    const tell = () => frame.current?.contentWindow?.postMessage({ holospaceHostTheme: lookOf() }, SHELL.origin);
    const hear = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== SHELL.origin) return;
      if (e.data?.holospace?.shown || e.data?.holospace?.verdict === "bad") setReady(true);
      if (e.data?.holospaceAsks === "theme") tell();
      // An app the running one opens (the App Store's Open): a listed app, by its holo's SHA-256, opens in this window,
      // so the toolbar's back returns to where it was opened from.
      const opens = /^sha256:([0-9a-f]{64})$/.exec(e.data?.holospaceOpens?.app ?? "")?.[1];
      if (opens) navigate({ to: "/store", search: { app: opens } as never });
      const r = e.data?.holospace;
      if (r) setSpace((s) => ({ ...s, verdict: r.verdict, label: r.label, ide: r.ide ?? s.ide, name: r.name ?? s.name, address: s.address ?? slugOf(r.name), link: s.link ?? (app ? undefined : STORE) }));
    };
    const watch = new MutationObserver(tell);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-holo-palette", "data-holo-immersive"] });
    addEventListener("message", hear);
    return () => { watch.disconnect(); removeEventListener("message", hear); };
  }, [app, setSpace, navigate]);
  return (
    <div className="relative min-h-0 flex-1">
      {failed && <p className="absolute inset-0 grid place-items-center p-8 text-center text-muted-foreground">{app ? "This app is not in the Prism index." : "The App Store could not be reached."} Reload to try again.</p>}
      {!ready && !failed && <span aria-hidden="true" className="absolute top-1/2 left-1/2 size-5 -translate-1/2 animate-spin rounded-full border-2 border-foreground/15 border-t-foreground/60" />}
      {/* The frame is light-scheme, as the holospace page is (its scheme is the default): a browser paints an opaque
          ground behind a frame whose page differs in scheme, which in Immersive hid the photo behind a white page. */}
      {src && <iframe ref={frame} key={`${src}|${reloads}`} src={src} onLoad={() => setTimeout(() => setReady(true), 8000)} title={app ? "Prism app" : "App Store"} allow="fullscreen; clipboard-write"
        className={`absolute inset-0 size-full border-0 bg-transparent transition-opacity duration-300 [color-scheme:light] ${ready ? "opacity-100" : "opacity-0"}`} />}
    </div>
  );
}

const hueOf = (fp: string) => parseInt(fp.slice(0, 4), 16) % 360;
const initials = (name: string) => { const w = name.match(/\p{L}+/gu) ?? ["?"]; return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); };
const toolButton = "inline-flex size-[34px] shrink-0 items-center justify-center rounded-full text-foreground/80 outline-hidden transition-[background-color,color,transform] hover:bg-foreground/10 hover:text-foreground active:scale-[.92] focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[18px]";

// The page each section is, named in the address bar while it shows no app (FoundryExperience theaterInSidebar:
// the header names the page).
const TITLES: [string, string][] = [
  ["/store", "App Store"],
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
  const at = isActive("/store") && space.address ? space.address : null;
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
  const inStore = useIsActive()("/store");
  const [reloads, setReloads] = useAtom(reloadAtom);
  const space = useAtomValue(spaceAtom);
  const setIde = useSetAtom(ideAtom);
  // Reload opens the App Store's window again in a fresh holospace; anywhere else it reloads the page.
  const reload = () => (inStore ? setReloads((n) => n + 1) : location.reload());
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
          disabled={!(inStore && space.ide && space.ide !== "none")}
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
