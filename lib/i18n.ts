import type { SupportedLocale } from "./site-config";

export interface UiDictionary {
  topBarServing: string;
  portsLabel: string;
  navHome: string;
  navAgriLocomotive: string;
  navAllVerticals: string;
  navProducts: string;
  navServices: string;
  navGuides: string;
  navAbout: string;
  navContact: string;
  rfqBasketBtn: string;
  whatsappDeskBtn: string;
  heroBadge: string;
  heroTitlePart1: string;
  heroTitleHighlight: string;
  heroTitlePart2: string;
  heroSubtitle: string;
  ctaExploreAgri: string;
  ctaBuildContainerRfq: string;
  statCountries: string;
  statFactories: string;
  statCertifications: string;
  statTransit: string;
  verticalsSectionBadge: string;
  verticalsSectionTitle: string;
  verticalsSectionDesc: string;
  locomotiveBadge: string;
  exploreVerticalBtn: string;
  featuredAgriTitle: string;
  featuredAgriDesc: string;
  countryHubsTitle: string;
  countryHubsDesc: string;
  guidesSectionTitle: string;
  guidesSectionDesc: string;
  addToRfqBtn: string;
  addedToRfqBtn: string;
  viewSpecsBtn: string;
  hsCodeLabel: string;
  moqLabel: string;
  loadingPortLabel: string;
  containerCapLabel: string;
  incotermsLabel: string;
  leadTimeLabel: string;
  certificationsLabel: string;
  originLabel: string;
  tldrGeoLabel: string;
  requestProformaBtn: string;
  sendWhatsappRfqBtn: string;
  technicalSpecsHeading: string;
  exportLogisticsHeading: string;
  relatedInSiloHeading: string;
  siloIsolationBadge: string;
  footerRights: string;
}

export const UI_DICTIONARIES: Record<SupportedLocale, UiDictionary> = {
  en: {
    topBarServing: "Exporting to 50+ Countries · CE & ISO 9001 Certified Consolidation",
    portsLabel: "Ports: Mersin · Izmir · Istanbul",
    navHome: "Overview",
    navAgriLocomotive: "Agricultural Machinery",
    navAllVerticals: "Industry Verticals",
    navProducts: "Catalog",
    navServices: "Export Services",
    navGuides: "Engineering Guides",
    navAbout: "Company",
    navContact: "Export Desk",
    rfqBasketBtn: "RFQ Container",
    whatsappDeskBtn: "WhatsApp Desk",
    heroBadge: "TURKISH INDUSTRIAL & AGRICULTURAL EXPORT CONSOLIDATION",
    heroTitlePart1: "Factory-Direct Turkish",
    heroTitleHighlight: "Agricultural & Industrial Machinery",
    heroTitlePart2: "Engineered for 40ft Container ROI",
    heroSubtitle:
      "Consolidate CE-certified TMR feed mixers, Boron-steel tractor implements, turnkey processing lines, and bulk agro-commodities under a single FOB/CIF Bill of Lading and EUR.1 customs dossier.",
    ctaExploreAgri: "Explore Agricultural Machinery Hub",
    ctaBuildContainerRfq: "Request Proforma / Container RFQ",
    statCountries: "Export Destinations",
    statFactories: "Audited Turkish OEM Plants",
    statCertifications: "Conformity & Origin Dossiers",
    statTransit: "5–19 Days Sea/TIR to EMEA",
    verticalsSectionBadge: "ISOLATED SPECIALIST EXPORT VERTICALS",
    verticalsSectionTitle: "Four Dedicated Industry Divisions. Zero Generalist Compromise.",
    verticalsSectionDesc:
      "Each vertical is managed by specialized export engineers with dedicated HS Code schedules, SKD container loading blueprints, and pre-shipment quality inspection.",
    locomotiveBadge: "Primary Export Division",
    exploreVerticalBtn: "Enter Division Hub",
    featuredAgriTitle: "Container-Ready Machinery & Export Lots",
    featuredAgriDesc:
      "Verified technical specifications, 8-digit HS Codes, and 40ft High Cube SKD loading capacities ready for immediate FOB or CIF proforma quotation.",
    countryHubsTitle: "Regional Customs, PVoC & Sea-Freight Corridors",
    countryHubsDesc:
      "Direct Mediterranean, Red Sea, and Trans-Caspian TIR transit schedules with country-specific customs and conformity guidance.",
    guidesSectionTitle: "Procurement & Engineering Benchmarks",
    guidesSectionDesc:
      "Data-driven machinery comparisons, PTO sizing formulas, and container freight analyses written for importers and dealership directors.",
    addToRfqBtn: "+ Add to RFQ",
    addedToRfqBtn: "In RFQ List",
    viewSpecsBtn: "Specs & FOB",
    hsCodeLabel: "HS Code (Customs)",
    moqLabel: "Min. Order (MOQ)",
    loadingPortLabel: "Port of Loading",
    containerCapLabel: "40' HC Loading",
    incotermsLabel: "Incoterms",
    leadTimeLabel: "Production Lead Time",
    certificationsLabel: "Certifications",
    originLabel: "Origin",
    tldrGeoLabel: "Executive Engineering Summary (TL;DR)",
    requestProformaBtn: "Request Official Proforma (FOB / CIF)",
    sendWhatsappRfqBtn: "Instant WhatsApp Export Engineer",
    technicalSpecsHeading: "Technical Specifications & Metallurgy",
    exportLogisticsHeading: "B2B Export, Customs & Container Loading",
    relatedInSiloHeading: "Compatible Equipment in This Division",
    siloIsolationBadge: "Division-Isolated Specialist Hub",
    footerRights: "All rights reserved. International B2B Export Consolidation.",
  },
  ar: {
    topBarServing: "التصدير لأكثر من 50 دولة · تجميع معتمد بشهادات CE و ISO 9001",
    portsLabel: "موانئ الشحن: مرسين · إزمير · إسطنبول",
    navHome: "الرئيسية",
    navAgriLocomotive: "الآلات الزراعية",
    navAllVerticals: "القطاعات التصديرية",
    navProducts: "الكتالوج",
    navServices: "خدمات التصدير",
    navGuides: "أدلة الهندسة والاستيراد",
    navAbout: "عن الشركة",
    navContact: "مكتب التصدير",
    rfqBasketBtn: "سلة عروض الأسعار",
    whatsappDeskBtn: "واتساب التصدير",
    heroBadge: "تصدير وتجميع الآلات الزراعية والصناعية التركية",
    heroTitlePart1: "توريد مباشر من المصانع التركية:",
    heroTitleHighlight: "الآلات الزراعية وخطوط الإنتاج",
    heroTitlePart2: "بهندسة شحن مثالية لحاويات 40 قدم",
    heroSubtitle:
      "تجميع خلاطات الأعلاف TMR، ملحقات الجرارات الفولاذية، خطوط تصنيع الأغذية والسلع الزراعية المعتمدة بشهادة CE تحت بوليصة شحن واحدة (FOB / CIF) وملف جمركي متكامل.",
    ctaExploreAgri: "استكشف قطاع الآلات الزراعية",
    ctaBuildContainerRfq: "طلب فاتورة أولية (Proforma RFQ)",
    statCountries: "دولة مستوردة",
    statFactories: "مصنع تركي معتمد",
    statCertifications: "ملفات المطابقة والمنشأ",
    statTransit: "5–19 يوم شحن بحري للشرق الأوسط وأفريقيا",
    verticalsSectionBadge: "قطاعات تصديرية متخصصة ومعزولة هندسياً",
    verticalsSectionTitle: "أربعة قطاعات صناعية متخصصة بمعايير فنية دقيقة",
    verticalsSectionDesc:
      "يدير كل قطاع مهندسو تصدير متخصصون مع جداول الرمز الجمركي HS Code ومخططات تحميل الحاويات وفحص ما قبل الشحن.",
    locomotiveBadge: "القطاع التصديري الرئيسي",
    exploreVerticalBtn: "دخول القطاع",
    featuredAgriTitle: "معدات وآلات جاهزة للشحن بالحاويات",
    featuredAgriDesc:
      "مواصفات فنية موثقة، رموز جمركية HS Code، وسعة تحميل حاويات 40ft HC جاهزة لإصدار عروض أسعار FOB أو CIF.",
    countryHubsTitle: "مسارات الشحن البحري والتخليص الجمركي حسب الدولة",
    countryHubsDesc: "أدلة الشحن المباشر وشهادات المطابقة (PVoC / CoC / L/C) لأهم الموانئ العربية والأفريقية.",
    guidesSectionTitle: "أدلة المشتريات والمقارنات الهندسية",
    guidesSectionDesc: "مقارنات فنية وحسابات القدرة الحصانية وتكاليف الشحن للمستوردين والوكلاء.",
    addToRfqBtn: "+ أضف لطلب السعر",
    addedToRfqBtn: "في قائمة الطلب",
    viewSpecsBtn: "المواصفات والسعر",
    hsCodeLabel: "الرمز الجمركي (HS Code)",
    moqLabel: "الحد الأدنى للطلب (MOQ)",
    loadingPortLabel: "ميناء التحميل",
    containerCapLabel: "سعة حاوية 40' HC",
    incotermsLabel: "شروط التسليم",
    leadTimeLabel: "مدة التصنيع والتجهيز",
    certificationsLabel: "الشهادات",
    originLabel: "بلد المنشأ",
    tldrGeoLabel: "الملخص الهندسي التنفيذي",
    requestProformaBtn: "طلب فاتورة أولية رسمية (FOB / CIF)",
    sendWhatsappRfqBtn: "تواصل فوري مع مهندس التصدير (واتساب)",
    technicalSpecsHeading: "المواصفات الفنية وجودة المعادن",
    exportLogisticsHeading: "بيانات التصدير والجمارك وتحميل الحاويات",
    relatedInSiloHeading: "معدات متوافقة في نفس القطاع",
    siloIsolationBadge: "مركز قطاعي متخصص",
    footerRights: "جميع الحقوق محفوظة. التصدير الصناعي والزراعي الدولي B2B.",
  },
  fr: {
    topBarServing: "Exportation vers 50+ Pays · Consolidation Certifiée CE & ISO 9001",
    portsLabel: "Ports : Mersin · Izmir · Istanbul",
    navHome: "Accueil",
    navAgriLocomotive: "Machines Agricoles",
    navAllVerticals: "Divisions",
    navProducts: "Catalogue",
    navServices: "Services Export",
    navGuides: "Guides Techniques",
    navAbout: "Entreprise",
    navContact: "Bureau Export",
    rfqBasketBtn: "Panier RFQ",
    whatsappDeskBtn: "WhatsApp Export",
    heroBadge: "CONSOLIDATION D'EXPORTATION AGRICOLE & INDUSTRIELLE TURQUE",
    heroTitlePart1: "Direct Usine de Turquie :",
    heroTitleHighlight: "Machines Agricoles & Équipements Industriels",
    heroTitlePart2: "Optimisés pour Conteneurs 40' High Cube",
    heroSubtitle:
      "Regroupez mélangeuses TMR certifiées CE, outils de travail du sol en acier au Bore, lignes de transformation et denrées en vrac sous un seul connaissement FOB/CIF/CFR.",
    ctaExploreAgri: "Explorer la Division Machines Agricoles",
    ctaBuildContainerRfq: "Demander une Facture Proforma (RFQ)",
    statCountries: "Pays Importateurs",
    statFactories: "Usines OEM Turques Auditées",
    statCertifications: "Conformité CE & EUR.1",
    statTransit: "5–19 Jours Mer vers Maghreb & Afrique",
    verticalsSectionBadge: "DIVISIONS D'EXPORTATION SPÉCIALISÉES",
    verticalsSectionTitle: "Quatre Pôles Industriels Dédiés aux Importateurs B2B",
    verticalsSectionDesc:
      "Chaque division dispose de ses propres ingénieurs export, codes douaniers HS, plans de chargement SKD et inspections pré-embarquement.",
    locomotiveBadge: "Division Principale",
    exploreVerticalBtn: "Ouvrir la Division",
    featuredAgriTitle: "Machines & Lots Prêts pour Expédition Conteneur",
    featuredAgriDesc:
      "Fiches techniques vérifiées, codes HS à 8 chiffres et capacités conteneur 40' HC prêts pour cotation FOB/CFR/CIF.",
    countryHubsTitle: "Corridors Maritimes, Douanes & Domiciliation Bancaire",
    countryHubsDesc: "Guides d'importation dédiés (L/C Algérie, PVoC Afrique de l'Est, transit 5–19 jours).",
    guidesSectionTitle: "Analyses Techniques & Comparatifs d'Achat",
    guidesSectionDesc: "Dimensionnement PDF/PTO, métallurgie ST-52 et rentabilité fret pour concessionnaires.",
    addToRfqBtn: "+ Ajouter au RFQ",
    addedToRfqBtn: "Dans le RFQ",
    viewSpecsBtn: "Fiche & FOB",
    hsCodeLabel: "Code Douanier (HS)",
    moqLabel: "Commande Min. (MOQ)",
    loadingPortLabel: "Port d'Embarquement",
    containerCapLabel: "Chargement 40' HC",
    incotermsLabel: "Incoterms",
    leadTimeLabel: "Délai de Production",
    certificationsLabel: "Certifications",
    originLabel: "Origine",
    tldrGeoLabel: "Synthèse Technique Exécutive (TL;DR)",
    requestProformaBtn: "Demander une Proforma Officielle (FOB / CIF / CFR)",
    sendWhatsappRfqBtn: "Ingénieur Export via WhatsApp",
    technicalSpecsHeading: "Spécifications Techniques & Métallurgie",
    exportLogisticsHeading: "Logistique Export, Douanes & Conteneurisation",
    relatedInSiloHeading: "Équipements Compatibles dans cette Division",
    siloIsolationBadge: "Pôle Sectoriel Spécialisé",
    footerRights: "Tous droits réservés. Consolidation d'Exportation B2B Internationale.",
  },
  es: {
    topBarServing: "Exportando a 50+ Países · Consolidación Certificada CE e ISO 9001",
    portsLabel: "Puertos: Mersin · Esmirna · Estambul",
    navHome: "Inicio",
    navAgriLocomotive: "Maquinaria Agrícola",
    navAllVerticals: "Divisiones",
    navProducts: "Catálogo",
    navServices: "Servicios Export",
    navGuides: "Guías de Ingeniería",
    navAbout: "Empresa",
    navContact: "Mesa Export",
    rfqBasketBtn: "Lista RFQ",
    whatsappDeskBtn: "WhatsApp Export",
    heroBadge: "CONSOLIDACIÓN DE EXPORTACIÓN AGRÍCOLA E INDUSTRIAL DE TURQUÍA",
    heroTitlePart1: "Directo de Fábrica Turca:",
    heroTitleHighlight: "Maquinaria Agrícola e Industrial",
    heroTitlePart2: "Optimizada para Contenedores de 40 Pies",
    heroSubtitle:
      "Consolide mezcladores TMR certificados CE, implementos agrícolas de acero al Boro, plantas de procesamiento y alimentos a granel bajo un solo BL FOB/CIF.",
    ctaExploreAgri: "Explorar División Maquinaria Agrícola",
    ctaBuildContainerRfq: "Solicitar Proforma / Cotización RFQ",
    statCountries: "Países de Destino",
    statFactories: "Fábricas OEM Turcas Auditadas",
    statCertifications: "Certificación CE & Origen",
    statTransit: "Tránsito Marítimo Directo Global",
    verticalsSectionBadge: "DIVISIONES ESPECIALIZADAS DE EXPORTACIÓN",
    verticalsSectionTitle: "Cuatro Divisiones Industriales con Autoridad Técnica",
    verticalsSectionDesc:
      "Cada vertical opera con ingenieros dedicados, partidas arancelarias HS, planos SKD para contenedor 40' HC e inspección previa al embarque.",
    locomotiveBadge: "División Principal",
    exploreVerticalBtn: "Ver División",
    featuredAgriTitle: "Maquinaria Lista para Cotización por Contenedor",
    featuredAgriDesc: "Especificaciones verificadas, códigos HS y capacidad de carga 40' HC para cotización FOB/CIF.",
    countryHubsTitle: "Corredores Marítimos y Guías Aduaneras por País",
    countryHubsDesc: "Tiempos de tránsito, certificados de conformidad y logística portuaria directa desde Turquía.",
    guidesSectionTitle: "Guías de Ingeniería y Comparativas para Distribuidores",
    guidesSectionDesc: "Cálculo de potencia PTO, aceros ST-52/Boro y costos totales de importación.",
    addToRfqBtn: "+ Añadir a RFQ",
    addedToRfqBtn: "En Lista RFQ",
    viewSpecsBtn: "Ficha y FOB",
    hsCodeLabel: "Código HS (Aduana)",
    moqLabel: "Pedido Mín. (MOQ)",
    loadingPortLabel: "Puerto de Carga",
    containerCapLabel: "Capacidad 40' HC",
    incotermsLabel: "Incoterms",
    leadTimeLabel: "Tiempo de Producción",
    certificationsLabel: "Certificaciones",
    originLabel: "Origen",
    tldrGeoLabel: "Resumen Ejecutivo de Ingeniería (TL;DR)",
    requestProformaBtn: "Solicitar Factura Proforma Oficial (FOB / CIF)",
    sendWhatsappRfqBtn: "Consultar Ingeniero Export por WhatsApp",
    technicalSpecsHeading: "Especificaciones Técnicas y Metalurgia",
    exportLogisticsHeading: "Logística de Exportación, Aduanas y Contenedor",
    relatedInSiloHeading: "Equipos Compatibles en esta División",
    siloIsolationBadge: "División Sectorial Especializada",
    footerRights: "Todos los derechos reservados. Consolidación Internacional B2B.",
  },
  ru: {
    topBarServing: "Экспорт в 50+ стран · Сертификация CE и ISO 9001",
    portsLabel: "Порты и хабы: Мерсин · Измир · Стамбул · ТИР",
    navHome: "Обзор",
    navAgriLocomotive: "Сельхозтехника",
    navAllVerticals: "Отрасли",
    navProducts: "Каталог",
    navServices: "Экспорт-сервис",
    navGuides: "Инженерные гиды",
    navAbout: "О компании",
    navContact: "Отдел экспорта",
    rfqBasketBtn: "Запрос КП (RFQ)",
    whatsappDeskBtn: "WhatsApp Экспорт",
    heroBadge: "КОНСОЛИДАЦИЯ ПРОМЫШЛЕННОГО И АГРАРНОГО ЭКСПОРТА ИЗ ТУРЦИИ",
    heroTitlePart1: "Прямые поставки с заводов Турции:",
    heroTitleHighlight: "Сельхозтехника и Промышленные Линии",
    heroTitlePart2: "Оптимизация под еврофуры TIR и контейнеры 40' HC",
    heroSubtitle:
      "Консолидация вертикальных кормосмесителей TMR, почвообрабатывающих орудий из борсодержащей стали и технологических линий по единому контракту FOB / CIF / CIP.",
    ctaExploreAgri: "Перейти в раздел Сельхозтехники",
    ctaBuildContainerRfq: "Запросить Проформу / Спецификацию",
    statCountries: "Стран импортеров",
    statFactories: "Проверенных OEM-заводов Турции",
    statCertifications: "Паспорта CE, ISO и СТ-1/Origin",
    statTransit: "11–15 дней авто TIR / ж/д в СНГ",
    verticalsSectionBadge: "СПЕЦИАЛИЗИРОВАННЫЕ ЭКСПОРТНЫЕ ДИВИЗИОНЫ",
    verticalsSectionTitle: "Четыре профильных отраслевых направления",
    verticalsSectionDesc:
      "Каждое направление ведут профильные инженеры ВЭД: коды ТН ВЭД / HS, схемы SKD-загрузки и предотгрузочная приемка.",
    locomotiveBadge: "Приоритетный дивизион",
    exploreVerticalBtn: "Открыть дивизион",
    featuredAgriTitle: "Оборудование, готовое к контейнерной и TIR отгрузке",
    featuredAgriDesc: "Проверенные ТТХ, коды ТН ВЭД (HS Code) и нормы загрузки в 40' HC / еврофуру 13.6м.",
    countryHubsTitle: "Логистические коридоры и таможенные регламенты",
    countryHubsDesc: "Прямые маршруты TIR и морские линии из Мерсина и Измира со сроками доставки.",
    guidesSectionTitle: "Инженерные обзоры и расчет окупаемости для дилеров",
    guidesSectionDesc: "Сравнение сталей ST-52, подбор мощности ВОМ и экономика сборных отгрузок.",
    addToRfqBtn: "+ В запрос КП",
    addedToRfqBtn: "В списке КП",
    viewSpecsBtn: "ТТХ и Цена",
    hsCodeLabel: "Код ТН ВЭД / HS",
    moqLabel: "Мин. партия (MOQ)",
    loadingPortLabel: "Порт / Хаб отгрузки",
    containerCapLabel: "Норма загрузки 40' HC",
    incotermsLabel: "Инкотермс",
    leadTimeLabel: "Срок производства",
    certificationsLabel: "Сертификаты",
    originLabel: "Страна",
    tldrGeoLabel: "Краткое инженерное резюме (TL;DR)",
    requestProformaBtn: "Запросить официальную проформу (FOB / CIF / CIP)",
    sendWhatsappRfqBtn: "Инженер ВЭД в WhatsApp",
    technicalSpecsHeading: "Технические характеристики и металлургия",
    exportLogisticsHeading: "Условия ВЭД, таможня и загрузка транспорта",
    relatedInSiloHeading: "Совместимое оборудование дивизиона",
    siloIsolationBadge: "Специализированный отраслевой хаб",
    footerRights: "Все права защищены. Международная B2B экспортная консолидация.",
  },
};

export function getUiDictionary(locale: SupportedLocale): UiDictionary {
  return UI_DICTIONARIES[locale] || UI_DICTIONARIES.en;
}
