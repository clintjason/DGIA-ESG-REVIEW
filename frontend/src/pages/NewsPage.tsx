import { useMemo, useState, useEffect, useRef } from "react";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  ArrowRight,
  Search,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  X,
  Layers,
  Briefcase,
  ArrowUpDown,
  Zap,
  Clock
} from "lucide-react";
import { useNews } from "@/hooks/useNews";
import { cn, getLocalized } from "@/lib/utils";
import { resolveImageUrl } from "@/lib/image";
import api from "@/services/api";
import { toast } from "react-hot-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";
import { PILLARS } from "@/lib/pillars";

const IMAGE_FALLBACK =
  "https://placehold.co/800x400/e2e8f0/94a3b8?text=Article";

const PAGE_SIZE = 6;

// ---------------------------------------------------------------------------
// Format taxonomy (5 rubriques requested by supervisor).
// ---------------------------------------------------------------------------
export type NewsFormat =
  | "all"
  | "breve"
  | "analyse"
  | "enquete"
  | "interview"
  | "communique";

const FORMATS: {
  value: NewsFormat;
  label: string;
  badgeClass: string;
  readLabel: (min: number) => string;
}[] = [
  {
    value: "all",
    label: "Tout",
    badgeClass: "bg-foreground/80 text-background",
    readLabel: (_m) => `Lecture ${_m} min`,
  },
  {
    value: "breve",
    label: "Brèves",
    badgeClass: "bg-[hsl(var(--brand-emerald)/0.8)] text-white",
    readLabel: (_m) => `Flash ${_m} min`,
  },
  {
    value: "analyse",
    label: "Analyses",
    badgeClass: "bg-[hsl(var(--brand-emerald))] text-white",
    readLabel: (_m) => `Lecture ${_m} min`,
  },
  {
    value: "enquete",
    label: "Enquêtes",
    badgeClass:
      "bg-[hsl(var(--brand-gold))] text-[hsl(var(--brand-gold-foreground))]",
    readLabel: (_m) => `Enquête ${_m} min`,
  },
  {
    value: "interview",
    label: "Interviews",
    badgeClass: "bg-[hsl(var(--brand-gold)/0.9)] text-[hsl(var(--brand-gold-foreground))]",
    readLabel: (_m) => `Entretien ${_m} min`,
  },
  {
    value: "communique",
    label: "Communiqués",
    badgeClass: "bg-[hsl(var(--brand-deep))] text-white",
    readLabel: (_m) => `Communiqué`,
  },
];

// ---------------------------------------------------------------------------
// Theme taxonomy (sub-categories).
// ---------------------------------------------------------------------------
const THEMES: { value: string; label: string }[] = [
  { value: "all", label: "Tous les thèmes" },
  { value: "finance-durable", label: "Finance" },
  { value: "mines-energie", label: "Énergie" },
  { value: "climat", label: "Climat" },
  { value: "social", label: "Social" },
  { value: "infrastructure", label: "Infrastructure" },
  { value: "agro-industrie", label: "Agro" },
];

function NewsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { format: routeFormat } = useParams();

  const initialFormat: NewsFormat = (routeFormat as NewsFormat) || "all";

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [sector, setSector] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // NEW: format + theme filters from the supervisor brief.
  const [format, setFormat] = useState<NewsFormat>(initialFormat);
  const [theme, setTheme] = useState<string>("all");
  const contentRef = useRef<HTMLDivElement>(null);

  // Sync when the route param changes
  useEffect(() => {
    if (routeFormat) {
      setFormat(routeFormat as NewsFormat);
    } else {
      setFormat("all");
    }
    setPage(1);
  }, [routeFormat]);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [page, format, theme]);

  const CATEGORIES = [
    { value: "all", label: "Catégories" },
    { value: "analyse", label: "Analyses" },
    { value: "rapport", label: "Rapports" },
    { value: "actualite", label: "Actualités" },
    { value: "communique", label: "Communiqués" },
  ];

  const SECTORS = [
    { value: "all", label: "Tous les secteurs" },
    { value: "finance", label: "ESG & Finance" },
    { value: "tech", label: "Tech & Durable" },
    { value: "energy", label: "Énergie & Bio" },
    { value: "governance", label: "RSE & Gouvernance" },
    { value: "leadership", label: "Leadership & Impact" },
  ];

  const SORT_OPTIONS = [
    { value: "newest", label: "Plus récents" },
    { value: "popular", label: "Plus populaires" },
    { value: "title", label: "Titre" },
  ];

  // Fetch data
  const { data: newsData, isLoading } = useNews({ page: 1, limit: 100 }); // Increase limit to allow client-side filtering
  const news = newsData?.data || [];

  const filtered = useMemo(() => {
    let list = [...news];
    
    // 1. Format Filter (Rubriques)
    if (format !== "all") {
      list = list.filter((n: any) => n.format === format);
    }

    // 2. Theme Filter (Sub-categories/Tags from top bar)
    if (theme !== "all") {
      list = list.filter((n: any) => {
        const catSlug = typeof n.category === 'object' ? n.category?.slug : n.category;
        return catSlug === theme;
      });
    }

    // 3. Sector Filter
    if (sector !== "all") {
      list = list.filter((n: any) => n.sector === sector);
    }

    // 4. Category Filter (Type of content from dropdown)
    if (category !== "all") {
      list = list.filter((n: any) => {
        const catSlug = typeof n.category === 'object' ? n.category?.slug : n.category;
        return (catSlug || "actualite") === category;
      });
    }
    
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((n: any) =>
        getLocalized(n.title, lang).toLowerCase().includes(q) ||
        getLocalized(n.excerpt, lang).toLowerCase().includes(q)
      );
    }
    if (dateFrom)
      list = list.filter(
        (n: any) =>
          new Date(n.publishedAt || n.createdAt) >= new Date(dateFrom)
      );
    if (dateTo)
      list = list.filter(
        (n: any) =>
          new Date(n.publishedAt || n.createdAt) <= new Date(dateTo)
      );

    list.sort((a: any, b: any) => {
      if (sortBy === "newest") {
        return (
          new Date(b.publishedAt || b.createdAt).getTime() -
          new Date(a.publishedAt || a.createdAt).getTime()
        );
      }
      if (sortBy === "popular") {
        return (b.views || 0) - (a.views || 0);
      }
      if (sortBy === "title") {
        return getLocalized(a.title, lang).localeCompare(
          getLocalized(b.title, lang)
        );
      }
      return 0;
    });
    return list;
  }, [news, format, theme, sector, category, search, dateFrom, dateTo, sortBy, lang]);

  const featured = useMemo(() => {
    return [...filtered]
      .sort((a: any, b: any) => {
        const viewDiff = (b.views || 0) - (a.views || 0);
        if (viewDiff !== 0) return viewDiff;
        return new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime();
      })
      .slice(0, 5);
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const resetFilters = () => {
    setSearch("");
    setCategory("all");
    setSector("all");
    setDateFrom("");
    setDateTo("");
    setSortBy("newest");
    setSortDir("desc");
    setFormat("all");
    setTheme("all");
    setPage(1);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsSubmitting(true);
    try {
      await api.post("/newsletter/subscribe", { email });
      toast.success(t("home.newsletter.success", "Merci ! Vous êtes inscrit à la newsletter."));
      setEmail("");
    } catch {
      toast.error(t("home.newsletter.error", "Impossible d'inscrire cet email."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen news-bg text-foreground">
      {/* Hero — updated SEO H1 + sub-title (supervisor brief) */}
      <section className="relative bg-primary overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_hsl(var(--brand-emerald)/0.3),transparent_70%)]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-5 h-5 text-accent" />
              <span className="text-xs font-bold uppercase tracking-widest text-white">
                Intelligence Éditoriale
              </span>
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold text-primary-foreground tracking-tight mb-4">
              <span className="h1-golden-glow">
                L'actualité RSE et ESG en Afrique, chaque jour.
              </span>
            </h1>
            <p className="text-lg text-white/80 max-w-2xl">
              Dépêches, reportages et brèves sur la durabilité à travers les
              54 pays du continent.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Format bar (rubriques principales) */}
      <div ref={contentRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div
          role="tablist"
          aria-label="Formats d'articles"
          className="flex items-center gap-2 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-thin"
        >
          {FORMATS.map((f) => {
            const active = format === f.value;
            return (
              <button
                key={f.value}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFormat(f.value);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 h-10 px-4 rounded-full text-xs font-black uppercase tracking-[0.14em] border transition-all",
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-md"
                    : "bg-[hsl(var(--primary)/0.04)] border-primary/10 text-foreground/80 hover:bg-white hover:border-[hsl(var(--brand-emerald)/0.4)] hover:text-primary hover:shadow-sm",
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Theme bar (sous-catégories) */}
        <div
          aria-label="Thématiques"
          className="mt-2 flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        >
          <span className="shrink-0 text-[10px] font-black uppercase tracking-[0.18em] text-muted-foreground pr-1">
            Thèmes :
          </span>
          {THEMES.map((t) => {
            const active = theme === t.value;
            return (
              <button
                key={t.value}
                onClick={() => {
                  setTheme(t.value);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 h-8 px-3 rounded-full text-[11px] font-bold transition-all border",
                  active
                    ? "bg-[hsl(var(--brand-gold)/0.18)] border-[hsl(var(--brand-gold)/0.6)] text-foreground"
                    : "bg-transparent border-transparent text-muted-foreground hover:text-primary hover:bg-[hsl(var(--brand-emerald)/0.08)]",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* "Browse by Theme" widget — links to the 6 pillar hubs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        <div className="rounded-2xl border border-primary/10 bg-white/40 backdrop-blur-xl shadow-[0_10px_40px_-20px_rgba(13,77,51,0.15)] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[11px] font-black uppercase tracking-[0.18em] text-foreground">
              Parcourir par thématique
            </h2>
            <Link
              to="/thematiques"
              className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary hover:text-[hsl(var(--brand-emerald))] transition-colors"
            >
              Voir le portail →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <Link
                  key={p.slug}
                  to={`/thematiques/${p.slug}`}
                  className={cn(
                    "group flex items-center gap-2 rounded-xl border bg-white/60 hover:bg-white px-2.5 py-2 text-[11px] font-bold transition-all hover:shadow-md hover:border-brand-emerald/30",
                    p.color.border,
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex items-center justify-center w-7 h-7 rounded-lg shrink-0",
                      p.color.soft,
                    )}
                  >
                    <Icon className={cn("w-3.5 h-3.5", p.color.text)} />
                  </span>
                  <span className="truncate text-foreground group-hover:text-primary">
                    {p.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div ref={contentRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 relative z-30">
        {/* PREMIUM FILTER BAR */}
        <div className="relative rounded-[2rem] p-1 shadow-2xl backdrop-blur-3xl bg-white/10 border border-white/20">
          <div className="absolute inset-0 rounded-[2rem] bg-gradient-to-br from-white/20 to-white/5 pointer-events-none" />
          
          <div className="relative bg-white/40 rounded-[1.9rem] border border-white/40 p-2 sm:p-2.5 flex flex-wrap lg:flex-nowrap items-center gap-3 shadow-inner overflow-hidden">
            
            {/* Search Input - Compacted */}
            <div className="relative flex-1 min-w-[200px] lg:max-w-[24%] group">
              <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                <Search className="w-4 h-4 text-brand-gold group-focus-within:scale-110 transition-transform" />
              </div>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher..."
                className="w-full h-11 pl-11 pr-10 rounded-xl text-xs bg-white border border-white/50 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/20 focus:border-brand-gold/40 transition-all placeholder:text-muted-foreground/60"
              />
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 shrink-0">
               <Select value={sortBy} onValueChange={(v) => { setSortBy(v); setPage(1); }}>
                  <SelectTrigger className="h-11 w-32 rounded-xl bg-white border-white/50 shadow-sm text-[10px] font-bold px-3">
                    <SelectValue placeholder="Tri" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-white/40 shadow-xl">
                    {SORT_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
               </Select>
            </div>

            <div className="w-px h-6 bg-white/30 hidden lg:block mx-0.5 shrink-0" />

            {/* Sector & Category Dropdowns - Compacted */}
            <div className="flex items-center gap-2 shrink-0">
               <Select value={sector} onValueChange={(v) => { setSector(v); setPage(1); }}>
                  <SelectTrigger className="h-11 w-36 rounded-xl bg-white border-white/50 shadow-sm text-[10px] font-bold px-3">
                    <SelectValue placeholder="Secteurs" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-white/40 shadow-xl">
                    {SECTORS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
               </Select>

               <Select value={category} onValueChange={(v) => { setCategory(v); setPage(1); }}>
                  <SelectTrigger className="h-11 w-32 rounded-xl bg-white border-white/50 shadow-sm text-[10px] font-bold px-3">
                    <SelectValue placeholder="Catégories" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-white/40 shadow-xl">
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
               </Select>
            </div>

            <div className="w-px h-6 bg-white/30 hidden lg:block mx-1 shrink-0" />

            {/* View Toggle - Compacted */}
            <div className="flex items-center bg-white/60 p-1 rounded-xl border border-white/40 shrink-0">
               <button 
                  onClick={() => setViewMode("grid")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all",
                    viewMode === "grid" ? "bg-brand-gold text-brand-dark shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
               >
                 <Layers className="w-3.5 h-3.5" />
                 Cartes
               </button>
               <button 
                  onClick={() => setViewMode("list")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all",
                    viewMode === "list" ? "bg-brand-gold text-brand-dark shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
               >
                 <Filter className="w-3.5 h-3.5" />
                 Liste
               </button>
            </div>

            <div className="w-px h-6 bg-white/30 hidden lg:block mx-1 shrink-0" />

            {/* Reset Button - Integrated */}
            <button 
               onClick={resetFilters}
               className="h-11 px-4 rounded-xl bg-white/60 border border-white/50 shadow-sm text-[9px] font-black uppercase tracking-widest text-[#FF9800] hover:bg-brand-gold hover:text-white transition-all flex items-center gap-2 shrink-0 group ml-auto"
            >
               <ArrowUp className="w-3 h-3 rotate-45 group-hover:rotate-0 transition-transform" />
               Réinitialiser
            </button>
          </div>
        </div>
      </div>

      {/* Featured Carousel */}
      {!isLoading && featured.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
          <FeaturedCarousel articles={featured} lang={lang} autoPlayMs={6000} />
        </div>
      )}

      {/* Articles Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-80 bg-muted animate-pulse rounded-xl"
              />
            ))}
          </div>
        ) : paginated.length > 0 ? (
          <>
            <div className={cn(
              "grid gap-8",
              viewMode === "grid" ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3" : "grid-cols-1"
            )}>
              {paginated.map((article: any, idx: number) => {
                // Determine format badge if it exists in the data
                const fmtValue = article.format || "all";
                const fmt = FORMATS.find(f => f.value === fmtValue) || FORMATS[0];
                const readingTime = article.readingTime || 5;

                return (
                  <motion.div
                    key={article._id}
                    initial={{ opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: false, margin: "-50px" }}
                    transition={{
                      delay: idx * 0.06,
                      duration: 0.6,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <Link
                      to={`/news/${article.slug}`}
                      className="group card-gold block bg-card rounded-2xl overflow-hidden h-full flex flex-col relative"
                    >
                      {/* Golden corners for elevation effect */}
                      <div className="corner corner-tl" />
                      <div className="corner corner-tr" />
                      <div className="corner corner-bl" />
                      <div className="corner corner-br" />
                      
                      <div className={cn("relative bg-muted overflow-hidden", viewMode === "grid" ? "aspect-video" : "h-56")}>
                        <img
                          src={
                            resolveImageUrl(article.imageUrl) || IMAGE_FALLBACK
                          }
                          alt={getLocalized(article.title, lang)}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = IMAGE_FALLBACK;
                          }}
                        />
                        {/* Format Badge Overlay */}
                        {article.format && (
                           <span
                           className={cn(
                             "absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[10px] font-black uppercase tracking-[0.14em] shadow-md backdrop-blur-sm",
                             fmt.badgeClass,
                           )}
                         >
                           {fmt.label}
                         </span>
                        )}
                      </div>
                      <div className="p-6 flex-1 flex flex-col">
                        <div className="flex items-center justify-between mb-2">
                           {article.sector && (
                            <span className="text-[9px] font-black uppercase tracking-widest text-primary group-hover:text-accent transition-colors">
                                {getLocalized(article.sector as any, lang)}
                            </span>
                           )}
                           <span className="flex items-center gap-1 text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                                {fmtValue === 'breve' ? <Zap className="w-2.5 h-2.5 text-sky-600" /> : <Clock className="w-2.5 h-2.5" />}
                                {fmt.readLabel(readingTime)}
                           </span>
                        </div>
                        <h3 className="text-lg font-extrabold text-foreground group-hover:text-accent transition-colors line-clamp-2 mb-3 leading-snug">
                          {getLocalized(article.title, lang)}
                        </h3>
                        <p className="text-sm text-foreground/70 line-clamp-2 mb-6 leading-relaxed flex-1">
                          {getLocalized(article.excerpt, lang)}
                        </p>
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-black">
                          <span className="flex items-center gap-1 group-hover:text-primary transition-colors">
                            <Calendar className="w-3 h-3" />
                            {new Date(
                              article.publishedAt || article.createdAt,
                            ).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US")}
                          </span>
                          <ArrowRight className="w-4 h-4 text-primary group-hover:text-[hsl(var(--brand-emerald))] group-hover:translate-x-1.5 transition-all duration-300" />
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <Pagination className="mt-12">
                <PaginationContent className="gap-2">
                  <PaginationItem>
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="h-10 px-4 rounded-md border-2 border-accent/40 bg-card text-sm font-semibold flex items-center gap-1 hover:bg-accent hover:text-accent-foreground hover:border-accent disabled:opacity-40 disabled:pointer-events-none transition-all"
                    >
                      <ChevronLeft className="w-4 h-4" /> {t("common.previous", "Précédent")}
                    </button>
                  </PaginationItem>

                  {Array.from({ length: totalPages }).map((_, i) => {
                    const p = i + 1;
                    const active = p === currentPage;
                    return (
                      <PaginationItem key={p}>
                        <button
                          onClick={() => setPage(p)}
                          className={cn(
                            "h-10 w-10 rounded-md text-sm font-bold transition-all border-2",
                            active
                              ? "bg-accent text-accent-foreground border-accent shadow-lg"
                              : "bg-card border-border hover:border-accent",
                          )}
                        >
                          {p}
                        </button>
                      </PaginationItem>
                    );
                  })}

                  <PaginationItem>
                    <button
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={currentPage === totalPages}
                      className="h-10 px-4 rounded-md border-2 border-accent/40 bg-card text-sm font-semibold flex items-center gap-1 hover:bg-accent hover:text-accent-foreground hover:border-accent disabled:opacity-40 disabled:pointer-events-none transition-all"
                    >
                      {t("common.next", "Suivant")} <ChevronRight className="w-4 h-4" />
                    </button>
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </>
        ) : (
          <div className="text-center py-20 bg-muted/20 rounded-3xl border border-dashed border-border">
            <BookOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">{t("common.no_results", "Aucun résultat")}</p>
          </div>
        )}

        {/* Compact Newsletter CTA */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false }}
          transition={{ duration: 0.6 }}
          className="mt-12 relative overflow-hidden rounded-2xl border-2 border-accent/40 shadow-xl"
          style={{
            background:
              "linear-gradient(115deg, hsl(var(--brand-dark)) 0%, hsl(220 40% 12%) 55%, hsl(260 35% 18%) 100%)",
          }}
        >
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-accent/30 rounded-full blur-[80px]" />
          <div className="absolute -bottom-12 -left-12 w-56 h-56 bg-[hsl(var(--brand-emerald))]/30 rounded-full blur-[80px]" />
          <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-1 h-4 bg-accent" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">
                  Newsletter
                </span>
              </div>
              <h3 className="text-xl md:text-2xl font-extrabold tracking-tight text-white mb-1">
                {t("home.newsletter.title", "Restez informé")}
              </h3>
              <p className="text-sm text-white/60">
                {t("home.newsletter.subtitle", "Une sélection éditoriale livrée chaque semaine.")}
              </p>
            </div>
            <form
              onSubmit={handleSubscribe}
              className="flex flex-col sm:flex-row gap-2 w-full md:w-auto md:min-w-0 lg:min-w-[420px]"
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("home.newsletter.placeholder", "votre@email.com")}
                className="flex-1 px-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-white/40 text-sm focus:outline-none focus:ring-2 focus:ring-accent transition-all"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-accent text-accent-foreground font-black uppercase tracking-widest text-xs rounded-lg hover:brightness-110 transition-all active:scale-95 shadow-lg shrink-0 disabled:opacity-50"
              >
                {isSubmitting ? "..." : t("home.newsletter.subscribe", "S'inscrire")}
              </button>
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default NewsPage;
