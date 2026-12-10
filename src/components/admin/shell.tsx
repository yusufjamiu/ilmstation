import { GrantedList } from "@/components/admin/granted-list";
import { PromoCodesAdmin } from "@/components/admin/promo-codes";
import { VisitorsPanel } from "@/components/admin/visitors";
import { RamadanCountries } from "@/components/admin/ramadan-countries";
import { LiveLanguagesAdmin } from "@/components/admin/languages-live";
import { FlyersSection } from "./flyers";
import { Image as FlyerIcon } from "lucide-react";
import { AboutSection } from "@/components/about";
import { Info as AboutIcon } from "lucide-react";
import { LegalSection } from "@/components/legal";
import { Scale as LegalIcon } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpenCheck, CalendarDays, CreditCard, ExternalLink, HandHeart, LayoutDashboard, LogOut, MapPin, Megaphone,
  Flag, Gift, GraduationCap, Landmark, LibraryBig, Menu, MoonStar, Palette, Quote, Zap, Volume2, Languages, Crown as CrownIcon, Gamepad2, MessagesSquare, Settings, ShieldCheck, Trophy, Tv, Users, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme";
import { cn } from "@/lib/utils";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { seedAdmins, seedReports, seedSponsors, type Admin, type AdminRole, type Report, type Sponsor } from "./data";
import { useAdminStore } from "./store";
import { Dashboard } from "./dashboard";
import { UsersSection } from "./users";
import { ContentSection } from "./content";
import { LibrarySection } from "./library";
import { StudySection } from "./study";
import { RamadanSection } from "./ramadan";
import { CardsSection } from "./cards";
import { WisdomSection } from "./wisdom";
import { HadithSection } from "./hadith";
import { FeedbackSection } from "./feedback";
import { XpSection } from "./xp";
import { AdhanSection } from "./adhan";
import { LanguagesSection } from "./languages";
import { PremiumSection } from "./premium";
import { KidGamesSection } from "./kid-games";
import { QuranAudioSection } from "./quran-audio";
import { ReelsSection } from "./reels";
import { WaitlistSection } from "./waitlist";
import { EventsSection } from "./events";
import { CentresSection } from "./centres";
import { CommunitySection } from "./community";
import { SponsorsSection } from "./sponsors";
import { BillingSection } from "./billing";
import { AnnouncementsSection, SettingsSection } from "./settings";
import type { WorldTab } from "@/game/Admin";
const WorldAdmin = lazy(() => import("@/game/Admin"));

export const sections = ["dashboard", "feedback", "users", "study", "library", "ramadan", "cards", "wisdom", "hadith", "xp", "adhan", "languages", "premium", "kidGames", "quranAudio", "reels", "content", "events", "centres", "community", "sponsors", "billing", "world-overview", "world-players", "world-rentals", "world-prices", "world-notice", "world-reports", "world-ads", "world-award", "world-mssn", "world-nasheeds", "world-sponsored", "world-races", "world-content", "world-fresh", "announcements", "flyers", "about", "legal", "waitlist", "settings"] as const;
export type Section = (typeof sections)[number];

const nav: { id: Section; label: string; icon: typeof Users; group: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Overview" },
  { id: "users", label: "Users", icon: Users, group: "App" },
  { id: "study", label: "Study", icon: GraduationCap, group: "App" },
  { id: "library", label: "Library", icon: LibraryBig, group: "App" },
  { id: "ramadan", label: "Ramadan", icon: MoonStar, group: "App" },
  { id: "cards", label: "Card designs", icon: Palette, group: "App" },
  { id: "wisdom", label: "Daily Wisdom", icon: Quote, group: "App" },
  { id: "hadith", label: "Riyad as-Salihin", icon: Quote, group: "App" },
  { id: "xp", label: "XP rewards", icon: Zap, group: "App" },
  { id: "adhan", label: "Adhan", icon: Volume2, group: "App" },
  { id: "languages", label: "Languages", icon: Languages, group: "App" },
  { id: "premium", label: "Premium", icon: CrownIcon, group: "App" },
  { id: "kidGames", label: "Games & quizzes", icon: Gamepad2, group: "App" },
  { id: "quranAudio", label: "Quiz reciters", icon: Gamepad2, group: "App" },
  { id: "waitlist", label: "Waitlist", icon: Users, group: "Platform" },
  { id: "feedback", label: "Feedback", icon: Quote, group: "Overview" },
  { id: "reels", label: "Reels", icon: FlyerIcon, group: "Platform" },
  { id: "flyers", label: "Flyers", icon: FlyerIcon, group: "Platform" },
  { id: "about", label: "About page", icon: AboutIcon, group: "Platform" },
  { id: "legal", label: "Legal pages", icon: LegalIcon, group: "Platform" },
  { id: "content", label: "Quiz content", icon: BookOpenCheck, group: "App" },
  { id: "billing", label: "Plans & billing", icon: CreditCard, group: "App" },
  { id: "events", label: "Events & pricing", icon: CalendarDays, group: "Web" },
  { id: "centres", label: "Centres", icon: MapPin, group: "Web" },
  { id: "sponsors", label: "Sponsorships", icon: HandHeart, group: "Web" },
  { id: "world-overview", label: "Overview", icon: LayoutDashboard, group: "IlmWorld" },
  { id: "world-players", label: "Players", icon: Users, group: "IlmWorld" },
  { id: "world-rentals", label: "Who rents what", icon: Landmark, group: "IlmWorld" },
  { id: "world-prices", label: "Prices", icon: CreditCard, group: "IlmWorld" },
  { id: "world-notice", label: "In-game message", icon: Megaphone, group: "IlmWorld" },
  { id: "world-reports", label: "Reports", icon: Flag, group: "IlmWorld" },
  { id: "world-ads", label: "Adverts", icon: Tv, group: "IlmWorld" },
  { id: "world-award", label: "Weekly award", icon: Trophy, group: "IlmWorld" },
  { id: "world-mssn", label: "Student questions", icon: MessagesSquare, group: "IlmWorld" },
  { id: "world-nasheeds", label: "Nasheeds", icon: Volume2, group: "IlmWorld" },
  { id: "world-sponsored", label: "Sponsored quizzes", icon: Gift, group: "IlmWorld" },
  { id: "world-races", label: "Races", icon: Flag, group: "IlmWorld" },
  { id: "world-content", label: "World content", icon: BookOpenCheck, group: "IlmWorld" },
  { id: "world-fresh", label: "Fresh start", icon: Settings, group: "IlmWorld" },
  { id: "community", label: "Community", icon: MessagesSquare, group: "App + Web" },
  { id: "announcements", label: "Announcements", icon: Megaphone, group: "App + Web" },
  { id: "settings", label: "Settings", icon: Settings, group: "Platform" },
];

/** Which sections each admin role can open. Frontend-only: a real build enforces this on the server. */
const access: Record<AdminRole, Section[]> = {
  owner: [...sections],
  admin: sections.filter((s) => s !== "world-fresh"),
  editor: ["dashboard", "study", "library", "ramadan", "cards", "wisdom", "hadith", "content", "events", "centres", "sponsors", "world-overview", "world-notice", "world-award", "world-mssn", "world-nasheeds", "world-sponsored", "world-races", "world-content", "announcements"],
  moderator: ["dashboard", "users", "community", "world-overview", "world-players", "world-reports", "world-ads", "announcements"],
  support: ["dashboard", "users", "billing"],
};

const worldTab: Partial<Record<Section, WorldTab>> = {
  "world-overview": "overview", "world-players": "players", "world-rentals": "rentals", "world-prices": "prices",
  "world-notice": "notice", "world-reports": "reports", "world-ads": "ads", "world-award": "award",
  "world-mssn": "mssn", "world-nasheeds": "nasheeds", "world-sponsored": "sponsored", "world-races": "races",
  "world-content": "content", "world-fresh": "fresh",
};

export type AdminSession = { id: string; name: string; role: AdminRole };
type Session = AdminSession | null;

export const isAdminRole = (r: unknown): r is AdminRole => typeof r === "string" && r in access;

/** The /admin route has already checked Firebase (signed in + listed in "admins"). */
export function AdminApp({ session, section, onNavigate }: { session: AdminSession; section: Section; onNavigate: (s: Section) => void }) {
  const logout = async () => { await signOut(auth); window.location.href = "/app"; };
  return <Shell session={session} section={section} onNavigate={onNavigate} onLogout={logout} />;
}

function Shell({ session, section, onNavigate, onLogout }: { session: NonNullable<Session>; section: Section; onNavigate: (s: Section) => void; onLogout: () => void }) {
  const [menu, setMenu] = useState(false);
  const [reports] = useAdminStore<Report[]>("reports", seedReports);
  const [sponsors] = useAdminStore<Sponsor[]>("sponsors", seedSponsors);
  const [admins] = useAdminStore<Admin[]>("admins", seedAdmins);
  const name = admins.find((a) => a.id === session.id)?.name ?? session.name;
  const allowed = access[session.role];
  const current = allowed.includes(section) ? section : "dashboard";
  const badges: Partial<Record<Section, number>> = {
    community: reports.filter((r) => r.status === "open").length,
    sponsors: sponsors.filter((s) => s.status === "new").length,
  };
  const go = (s: Section) => { onNavigate(s); setMenu(false); window.scrollTo({ top: 0 }); };
  const items = nav.filter((n) => allowed.includes(n.id));
  const groups = [...new Set(items.map((n) => n.group))];

  const sidebar = <nav aria-label="Admin sections" className="grid gap-4 p-3">
    {groups.map((g) => <div key={g}>
      <p className="px-2 pb-1 text-[11px] font-bold uppercase text-muted-foreground">{g}</p>
      {items.filter((n) => n.group === g).map(({ id, label, icon: Icon }) => <button key={id} onClick={() => go(id)} aria-current={current === id ? "page" : undefined}
        className={cn("flex w-full items-center gap-2 px-2 py-2 text-left text-sm font-semibold", current === id ? "border-2 border-foreground bg-primary shadow-brutal-sm" : "border-2 border-transparent hover:bg-muted")}>
        <Icon className="size-4 shrink-0" /><span className="flex-1">{label}</span>
        {!!badges[id] && <span className="min-w-5 border-2 border-foreground bg-background px-1 text-center text-[11px] tabular-nums">{badges[id]}</span>}
      </button>)}
    </div>)}
  </nav>;

  const brand = <div className="flex items-center gap-2 border-b-2 border-foreground px-4 py-4"><span className="grid size-9 shrink-0 place-items-center bg-foreground font-serif text-xl text-background">I</span><span className="min-w-0"><strong className="block font-serif text-xl font-normal leading-none">IlmStation</strong><small className="text-xs font-bold uppercase text-muted-foreground">Admin</small></span></div>;

  return <div className="min-h-screen bg-background text-foreground">
    <div className="mx-auto flex max-w-[1600px] gap-5 px-3 py-3 sm:px-5 sm:py-5">
      <aside className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-60 shrink-0 overflow-y-auto border-2 border-foreground bg-card lg:block">{brand}{sidebar}</aside>
      {menu && <div className="fixed inset-0 z-40 bg-foreground/40 lg:hidden" onClick={() => setMenu(false)}>
        <aside className="h-full w-72 max-w-[85vw] overflow-y-auto border-r-2 border-foreground bg-background" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between pr-3">{brand}<Button size="icon" variant="outline" aria-label="Close menu" onClick={() => setMenu(false)}><X /></Button></div>{sidebar}
        </aside>
      </div>}
      <div className="min-w-0 flex-1">
        <header className="mb-6 flex items-center gap-2">
          <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}><Menu /></Button>
          <span className="hidden items-center gap-1 border-2 border-foreground bg-muted px-2 py-1 text-xs font-bold uppercase sm:flex"><ShieldCheck className="size-4" /> Sample data</span>
          <div className="ml-auto flex items-center gap-2">
            <Button asChild variant="outline" className="hidden md:inline-flex"><Link to="/">Website <ExternalLink /></Link></Button>
            <Button asChild variant="outline" className="hidden md:inline-flex"><Link to="/app">App <ExternalLink /></Link></Button>
            <ThemeToggle />
            <span className="hidden text-right text-sm leading-tight sm:block"><b className="block">{name}</b><span className="text-xs capitalize text-muted-foreground">{session.role}</span></span>
            <Button variant="outline" size="icon" aria-label="Sign out" onClick={onLogout}><LogOut /></Button>
          </div>
        </header>
        <main className="pb-12">
          {current === "dashboard" && <><VisitorsPanel /><Dashboard go={go} /></>}
          {current === "users" && <UsersSection />}
          {current === "study" && <StudySection />}
          {current === "library" && <LibrarySection />}
          {current === "ramadan" && <><RamadanCountries /><RamadanSection /></>}
          {current === "cards" && <CardsSection />}
          {current === "wisdom" && <WisdomSection />}
          {current === "hadith" && <HadithSection />}
          {current === "feedback" && <FeedbackSection />}
          {current === "xp" && <XpSection />}
          {current === "adhan" && <AdhanSection />}
          {current === "languages" && <><LiveLanguagesAdmin /><div className="mt-6"><LanguagesSection /></div></>}
          {current === "premium" && <><PremiumSection /><GrantedList /><PromoCodesAdmin /></>}
          {current === "kidGames" && <KidGamesSection />}
          {current === "quranAudio" && <QuranAudioSection />}
          {current === "reels" && <ReelsSection />}
          {current === "waitlist" && <WaitlistSection />}
          {current === "legal" && <LegalSection />}
          {current === "about" && <AboutSection />}
          {current === "flyers" && <FlyersSection />}
          {current === "content" && <ContentSection />}
          {current === "events" && <EventsSection />}
          {current === "centres" && <CentresSection />}
          {current === "community" && <CommunitySection />}
          {current === "sponsors" && <SponsorsSection />}
          {current === "billing" && <BillingSection />}
          {current.startsWith("world-") && <Suspense fallback={<p>Loading…</p>}><WorldAdmin key={current} only={worldTab[current]} /></Suspense>}
          {current === "announcements" && <AnnouncementsSection />}
          {current === "settings" && <SettingsSection role={session.role} />}
        </main>
      </div>
    </div>
  </div>;
}
