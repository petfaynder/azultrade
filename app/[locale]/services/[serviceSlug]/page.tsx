import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  Globe,
  BarChart,
  Landmark,
  Users,
  ChevronRight,
  Star,
  TrendingUp,
  ShieldCheck,
  Factory,
  ClipboardList,
  Award,
  Truck,
  Ship,
  Plane,
  Warehouse,
  FileBadge,
  FileText,
  Banknote,
  CheckCircle,
  ShieldAlert,
  Wrench,
  LifeBuoy,
  BookUser,
  Settings,
  Lightbulb,
  Search,
  Package,
  Palette,
} from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config"

interface ServiceSubpageDef {
  title: string
  metaTitle: string
  metaDescription: string
  heroGradient: string
  heroSubColor: string
  accentText: string
  accentBgLight: string
  accentHeading: string
  btnClass: string
  HeroIcon: React.ComponentType<{ className?: string }>
  heroHeading: string
  heroSubtitle: string
  metrics: Array<{ Icon: React.ComponentType<{ className?: string }>; value: string; label: string }>
  pillarsHeading: string
  pillars: Array<{ Icon: React.ComponentType<{ className?: string }>; title: string; desc: string }>
  caseStudyTitle: string
  caseChallenge: string
  caseSolution: string
  caseResult: string
  faqs: Array<{ q: string; a: string }>
  ctaTitle: string
  ctaSubtitle: string
  ctaBtnLabel: string
}

const SERVICE_SUBPAGES: Record<string, ServiceSubpageDef> = {
  "global-market-access": {
    title: "Global Market Access",
    metaTitle: "Global Market Access | Azul Global Trade",
    metaDescription:
      "Unlock new international markets with Azul Global Trade. We provide expert export consultancy, market analysis, and regulatory compliance for seamless global expansion.",
    heroGradient: "bg-gradient-to-r from-blue-800 to-sky-600",
    heroSubColor: "text-blue-200",
    accentText: "text-blue-600",
    accentBgLight: "bg-blue-50",
    accentHeading: "text-blue-700",
    btnClass: "bg-blue-600 hover:bg-blue-700",
    HeroIcon: Globe,
    heroHeading: "Unlock the World with Our Global Market Access",
    heroSubtitle:
      "We are your strategic partner in navigating the complexities of international trade. Our expert export consultancy turns global challenges into profitable opportunities.",
    metrics: [
      { Icon: TrendingUp, value: "50+", label: "Countries Reached" },
      { Icon: Users, value: "200+", label: "Global Partners" },
      { Icon: Landmark, value: "1,000+", label: "Customs Cleared" },
      { Icon: Star, value: "99%", label: "Client Satisfaction" },
    ],
    pillarsHeading: "Why Partner with Azul for Market Expansion?",
    pillars: [
      {
        Icon: BarChart,
        title: "Data-Driven Strategy",
        desc: "We leverage in-depth market research and analysis to build a targeted, effective market entry strategy for your products.",
      },
      {
        Icon: Landmark,
        title: "Regulatory Mastery",
        desc: "Our team expertly handles all customs, compliance, and import regulations, ensuring a smooth, delay-free process.",
      },
      {
        Icon: Users,
        title: "Extensive Network",
        desc: "Gain access to our established network of distributors, buyers, and partners in over 50 countries worldwide.",
      },
    ],
    caseStudyTitle: "Case Study: European Agricultural Machinery Market Entry",
    caseChallenge:
      "A leading regional distributor wanted to import certified Turkish agricultural and industrial machinery into competitive EU markets with full regulatory compliance.",
    caseSolution:
      "Azul Global Trade conducted a comprehensive market analysis, verified CE/TUV conformity documentation, and managed door-to-door consolidated logistics.",
    caseResult:
      "Within the first year, the partner secured three major distribution channels, leading to a 40% increase in total regional machinery sales.",
    faqs: [
      {
        q: "Which markets do you specialize in?",
        a: "While we have a global reach, we have particularly strong networks in the European Union, Middle East, East & North Africa, CIS, and the Americas.",
      },
      {
        q: "How do you handle import regulations and tariffs?",
        a: "Our team stays up-to-date with the latest trade policies and HS Code schedules for each destination country, handling all paperwork and customs procedures.",
      },
      {
        q: "What kind of products do you work with?",
        a: "We work across agricultural machinery, industrial equipment, food products, and construction/stone processing equipment from verified Turkish producers.",
      },
    ],
    ctaTitle: "Ready to Take Your Business Global?",
    ctaSubtitle: "Let's discuss how our global market access solutions can help you achieve your export ambitions.",
    ctaBtnLabel: "Contact Our Experts",
  },
  "quality-assurance": {
    title: "Quality Assurance",
    metaTitle: "Quality Assurance Services | Azul Global Trade",
    metaDescription:
      "Ensure product excellence with our rigorous quality assurance and control services. We offer supplier vetting, production inspection, and certification for Turkish exports.",
    heroGradient: "bg-gradient-to-r from-green-800 to-teal-600",
    heroSubColor: "text-green-200",
    accentText: "text-green-600",
    accentBgLight: "bg-green-50",
    accentHeading: "text-green-700",
    btnClass: "bg-green-600 hover:bg-green-700",
    HeroIcon: ShieldCheck,
    heroHeading: "Uncompromising Quality, Guaranteed.",
    heroSubtitle:
      "Our rigorous quality assurance is the cornerstone of our promise to you. We ensure every product meets the highest international standards of excellence.",
    metrics: [
      { Icon: ClipboardList, value: "5,000+", label: "Inspections Conducted" },
      { Icon: Factory, value: "500+", label: "Vetted Suppliers" },
      { Icon: TrendingUp, value: "<0.5%", label: "Defect Rate" },
      { Icon: Award, value: "100+", label: "Certifications Managed" },
    ],
    pillarsHeading: "Our Commitment to Excellence",
    pillars: [
      {
        Icon: Factory,
        title: "Supplier Vetting",
        desc: "We partner only with top-tier Turkish manufacturers who pass our stringent evaluation for quality, reliability, and ethical practices.",
      },
      {
        Icon: ClipboardList,
        title: "In-Process Inspection",
        desc: "Our experts conduct multi-stage inspections during production to ensure standards are met from raw material to final product.",
      },
      {
        Icon: Award,
        title: "Certification & Compliance",
        desc: "We verify that all products hold necessary certifications (ISO, CE, etc.) required for your specific market.",
      },
    ],
    caseStudyTitle: "Case Study: Multi-Stage Pre-Shipment Inspection Reduces Defects",
    caseChallenge:
      "An international importer experienced inconsistent quality from unvetted direct sourcing, leading to customer returns and delays.",
    caseSolution:
      "We implemented a multi-stage inspection plan: vetting raw materials, conducting in-process checks, and performing a Final Random Inspection (FRI) before container loading.",
    caseResult:
      "The defect rate dropped below 0.5%, saving an estimated $50,000 in potential warranty losses and boosting customer satisfaction.",
    faqs: [
      {
        q: "Can I request a custom inspection plan?",
        a: "Absolutely. We create bespoke quality assurance checklists tailored to your product's technical specifications.",
      },
      {
        q: "What happens if a product fails inspection?",
        a: "If any issues are found, we immediately rectify them before loading. No shipment departs until it meets agreed-upon quality standards.",
      },
      {
        q: "Do you provide detailed inspection reports?",
        a: "Yes, after each inspection stage you receive a comprehensive report with photographs, test measurements, and our engineering assessment.",
      },
    ],
    ctaTitle: "Demand the Best for Your Business",
    ctaSubtitle:
      "Don't leave quality to chance. Partner with us to ensure every product you import from Turkey meets your highest expectations.",
    ctaBtnLabel: "Request a Quality Consultation",
  },
  "logistics-excellence": {
    title: "Logistics Excellence",
    metaTitle: "Logistics Excellence | Azul Global Trade",
    metaDescription:
      "Streamline your supply chain with our end-to-end export logistics services from Turkey, including freight forwarding, customs clearance, and container consolidation.",
    heroGradient: "bg-gradient-to-r from-purple-800 to-indigo-600",
    heroSubColor: "text-purple-200",
    accentText: "text-purple-600",
    accentBgLight: "bg-purple-50",
    accentHeading: "text-purple-700",
    btnClass: "bg-purple-600 hover:bg-purple-700",
    HeroIcon: Truck,
    heroHeading: "Seamless Logistics, Delivered.",
    heroSubtitle:
      "From factory floor to your doorstep, we orchestrate a flawless logistics journey, ensuring your goods arrive on time, every time.",
    metrics: [
      { Icon: Ship, value: "10,000+", label: "Containers Shipped" },
      { Icon: Plane, value: "99.8%", label: "On-Time Delivery" },
      { Icon: FileBadge, value: "100%", label: "Customs Compliance" },
      { Icon: Warehouse, value: "15+", label: "Global Hubs" },
    ],
    pillarsHeading: "Our Comprehensive Logistics Services",
    pillars: [
      {
        Icon: Ship,
        title: "Ocean Freight",
        desc: "Cost-effective and reliable sea transport for full container (FCL) and less-than-container (LCL) loads to all major global ports.",
      },
      {
        Icon: Plane,
        title: "Air Freight",
        desc: "Fast and secure air cargo solutions for time-sensitive shipments and critical spare parts.",
      },
      {
        Icon: FileBadge,
        title: "Customs Clearance",
        desc: "Expert handling of all customs documentation and procedures to prevent delays and ensure smooth border crossings.",
      },
    ],
    caseStudyTitle: "Case Study: Multi-Supplier Container Consolidation",
    caseChallenge:
      "An international buyer needed equipment from three separate factories across Turkey for a single project, risking high freight and triple customs fees.",
    caseSolution:
      "We coordinated pickups from all three factories, consolidated the cargo into a single 40ft High Cube container, and issued one unified export declaration.",
    caseResult:
      "The client saved over 25% in total shipping costs and received the consolidated container two days ahead of schedule.",
    faqs: [
      {
        q: "Do you handle door-to-door shipping?",
        a: "Yes, we offer complete FOB, CIF, and door-to-door logistics from pickup in Turkey to final delivery at your facility.",
      },
      {
        q: "Can you consolidate shipments from multiple suppliers?",
        a: "Absolutely. Consolidating products from multiple Turkish factories into a single container is one of our core strengths.",
      },
      {
        q: "Is my shipment insured?",
        a: "We offer comprehensive marine and overland cargo insurance options to protect your investment throughout transit.",
      },
    ],
    ctaTitle: "Get Your Shipment Moving",
    ctaSubtitle:
      "Ready for a hassle-free logistics experience? Contact us for a customized shipping quote for your next import from Turkey.",
    ctaBtnLabel: "Request a Shipping Quote",
  },
  "export-documentation": {
    title: "Export Documentation",
    metaTitle: "Export Documentation Services | Azul Global Trade",
    metaDescription:
      "Navigate international trade with confidence. We provide meticulous export documentation services, including L/C management and customs paperwork.",
    heroGradient: "bg-gradient-to-r from-yellow-700 to-orange-500",
    heroSubColor: "text-yellow-200",
    accentText: "text-yellow-600",
    accentBgLight: "bg-yellow-50",
    accentHeading: "text-yellow-700",
    btnClass: "bg-yellow-600 hover:bg-yellow-700",
    HeroIcon: FileText,
    heroHeading: "Flawless Documentation for Seamless Trade",
    heroSubtitle:
      "Accurate paperwork is the key to successful exports. Our experts manage every detail, ensuring your shipments clear customs without a hitch.",
    metrics: [
      { Icon: CheckCircle, value: "100%", label: "Document Accuracy" },
      { Icon: Banknote, value: "$50M+", label: "in L/C Transactions" },
      { Icon: TrendingUp, value: "0", label: "Fines or Penalties" },
      { Icon: ShieldAlert, value: "48-Hour", label: "Document Turnaround" },
    ],
    pillarsHeading: "Our Documentation Expertise",
    pillars: [
      {
        Icon: CheckCircle,
        title: "Accuracy & Compliance",
        desc: "Meticulous preparation of EUR.1, ATR, Certificate of Origin, Commercial Invoice, and Packing List for destination customs.",
      },
      {
        Icon: Banknote,
        title: "Letter of Credit (L/C)",
        desc: "Expert management of complex L/C transactions to secure payments and satisfy international banking requirements.",
      },
      {
        Icon: ShieldAlert,
        title: "Risk Mitigation",
        desc: "Proper documentation eliminates demurrage, customs penalties, delays, and banking discrepancies.",
      },
    ],
    caseStudyTitle: "Case Study: Zero-Discrepancy Letter of Credit Settlement",
    caseChallenge:
      "An importer entering a new trade corridor required a confirmed Letter of Credit (L/C) structure with strict documentary compliance.",
    caseSolution:
      "Our trade finance specialists prepared all shipping, inspection, and origin documents to match every L/C clause with zero discrepancies.",
    caseResult:
      "Documents were accepted by the advising and issuing banks on first presentation, clearing customs immediately upon vessel arrival.",
    faqs: [
      {
        q: "Why is a Certificate of Origin / EUR.1 important?",
        a: "It determines preferential customs duty rates under bilateral trade agreements and is mandatory for customs clearance.",
      },
      {
        q: "How long does the documentation process take?",
        a: "We prepare and verify the complete export dossier before vessel departure so original/telex documents are ready right on time.",
      },
      {
        q: "Can you handle specialized inspection certificates (SGS / PVoC / Phytosanitary)?",
        a: "Yes, we coordinate third-party pre-shipment inspections (SGS, Bureau Veritas, Intertek) and phytosanitary/health certificates.",
      },
    ],
    ctaTitle: "Don't Let Paperwork Slow You Down",
    ctaSubtitle:
      "Focus on your business, and let us handle the complexities of export documentation. Contact us for a consultation.",
    ctaBtnLabel: "Get Documentation Support",
  },
  "technical-support": {
    title: "Technical Support",
    metaTitle: "Technical Support & After-Sales | Azul Global Trade",
    metaDescription:
      "Receive expert technical support for your imported Turkish products. We offer installation guidance, troubleshooting, and spare parts to ensure optimal performance.",
    heroGradient: "bg-gradient-to-r from-red-700 to-pink-600",
    heroSubColor: "text-red-200",
    accentText: "text-red-600",
    accentBgLight: "bg-red-50",
    accentHeading: "text-red-700",
    btnClass: "bg-red-600 hover:bg-red-700",
    HeroIcon: Wrench,
    heroHeading: "Your Partner, Beyond the Purchase",
    heroSubtitle:
      "Our relationship doesn't end at the sale. We provide dedicated, ongoing technical support to ensure your continued success with our products.",
    metrics: [
      { Icon: LifeBuoy, value: "24hr", label: "Avg. Response Time" },
      { Icon: TrendingUp, value: "98%", label: "Issues Resolved First-Contact" },
      { Icon: Settings, value: "10,000+", label: "Spare Parts in Stock" },
      { Icon: Star, value: "4.9/5", label: "Support Rating" },
    ],
    pillarsHeading: "Our Pillars of Support",
    pillars: [
      {
        Icon: BookUser,
        title: "Product Training",
        desc: "Comprehensive operator training and commissioning guidance for correct installation, operation, and maintenance.",
      },
      {
        Icon: LifeBuoy,
        title: "Responsive Troubleshooting",
        desc: "Our engineering support desk rapidly diagnoses and resolves technical questions via remote video or on-site assistance.",
      },
      {
        Icon: Settings,
        title: "Spare Parts & Maintenance",
        desc: "Reliable air-express and container supply of genuine OEM wear parts to maximize machinery uptime.",
      },
    ],
    caseStudyTitle: "Case Study: Rapid OEM Spare Parts Dispatch Minimizes Downtime",
    caseChallenge:
      "A high-output industrial machine required an urgent drivetrain component mid-season to keep a production line running.",
    caseSolution:
      "Our technical desk diagnosed the issue remotely via video call within 1 hour and dispatched the genuine OEM part by air express the same day.",
    caseResult:
      "The component arrived within 48 hours, restoring full production and saving weeks of potential seasonal downtime.",
    faqs: [
      {
        q: "What are your support hours?",
        a: "Standard engineering support operates 9:00 AM - 6:00 PM (GMT+3), with 24/7 WhatsApp escalation for urgent operations.",
      },
      {
        q: "Is technical support included with my purchase?",
        a: "Yes, all exported machinery includes full manufacturer warranty coverage, operator manuals, and remote commissioning support.",
      },
      {
        q: "How quickly can I get spare parts?",
        a: "Recommended wear-parts kits ship inside your initial container, and additional parts dispatch via DHL/air cargo within 24–72 hours.",
      },
    ],
    ctaTitle: "We're Here to Help You Succeed",
    ctaSubtitle: "Have a technical question or need assistance with a product? Our expert team is ready to help.",
    ctaBtnLabel: "Contact Technical Support",
  },
  "custom-solutions": {
    title: "Custom Solutions & Private Label",
    metaTitle: "Custom Solutions & Private Label | Azul Global Trade",
    metaDescription:
      "Bring your unique product vision to life. We offer custom sourcing, private label manufacturing, and bespoke packaging solutions from top Turkish producers.",
    heroGradient: "bg-gradient-to-r from-indigo-800 to-blue-600",
    heroSubColor: "text-indigo-200",
    accentText: "text-indigo-600",
    accentBgLight: "bg-indigo-50",
    accentHeading: "text-indigo-700",
    btnClass: "bg-indigo-600 hover:bg-indigo-700",
    HeroIcon: Lightbulb,
    heroHeading: "Your Vision, Manufactured.",
    heroSubtitle:
      "Go beyond the standard catalog. We specialize in turning your unique ideas into market-ready products through our extensive network of Turkish manufacturers.",
    metrics: [
      { Icon: Search, value: "100+", label: "Custom Projects" },
      { Icon: Palette, value: "50+", label: "Private Label Brands" },
      { Icon: TrendingUp, value: "6 months", label: "Avg. Idea-to-Market" },
      { Icon: Package, value: "1M+", label: "Custom Units Shipped" },
    ],
    pillarsHeading: "Tailor-Made Export Solutions",
    pillars: [
      {
        Icon: Search,
        title: "Custom Sourcing",
        desc: "Have a specific specification in mind? We match you with the ideal certified Turkish factory to engineer and produce it.",
      },
      {
        Icon: Palette,
        title: "Private Labeling & OEM",
        desc: "Build your regional brand with custom RAL paint colors, laser-cut dealer nameplates, or retail private-label packaging.",
      },
      {
        Icon: Package,
        title: "Bespoke Packaging",
        desc: "Export-grade crating, SKD containerization, or retail packaging tailored to your market standards.",
      },
    ],
    caseStudyTitle: "Case Study: Regional Dealership Launches Private-Label Lineup",
    caseChallenge:
      "A regional distributor wanted to launch its own branded product lineup without building factories from scratch.",
    caseSolution:
      "We sourced certified Turkish OEM partners, managed sample sign-off, custom branding, and consolidated container shipments.",
    caseResult:
      "The branded lineup launched in under 6 months and became a top-selling regional line in its very first quarter.",
    faqs: [
      {
        q: "What is the minimum order quantity (MOQ) for custom/OEM products?",
        a: "MOQs depend on the product category—for heavy machinery, OEM dealer colors and nameplates often start from a single 40ft container.",
      },
      {
        q: "Can I make technical modifications to an existing product?",
        a: "Yes, we work directly with factory engineering teams to adapt voltage, hydraulic fittings, capacities, or packaging.",
      },
      {
        q: "Is our brand confidentiality protected?",
        a: "Yes, we operate under strict NDA and manufacturer confidentiality protocols to protect your dealership and supply chain.",
      },
    ],
    ctaTitle: "Have a Unique Product Idea?",
    ctaSubtitle:
      "Let's make it happen. Contact our custom solutions team to explore the possibilities of manufacturing in Turkey.",
    ctaBtnLabel: "Discuss Your Project",
  },
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; serviceSlug: string }>
}): Promise<Metadata> {
  const { locale, serviceSlug } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const def = SERVICE_SUBPAGES[serviceSlug]
  if (!def) return {}

  const alternates = buildHreflangAlternates(`/services/${serviceSlug}`)
  return {
    title: def.metaTitle,
    description: def.metaDescription,
    alternates: {
      canonical: `${SITE_URL}/${loc}/services/${serviceSlug}`,
      languages: alternates.languages,
    },
    openGraph: {
      title: def.metaTitle,
      description: def.metaDescription,
      url: `${SITE_URL}/${loc}/services/${serviceSlug}`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  }
}

export default async function ServiceSubpage({
  params,
}: {
  params: Promise<{ locale: string; serviceSlug: string }>
}) {
  const { locale, serviceSlug } = await params
  if (!isValidLocale(locale)) notFound()

  const def = SERVICE_SUBPAGES[serviceSlug]
  if (!def) notFound()

  const { HeroIcon } = def

  return (
    <div className="bg-white text-gray-800">
      {/* Hero Section */}
      <section className={`${def.heroGradient} text-white`}>
        <div className="container mx-auto px-6 py-20 text-center">
          <HeroIcon className="mx-auto h-16 w-16 mb-6" />
          <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-4">{def.heroHeading}</h1>
          <p className={`text-lg md:text-xl ${def.heroSubColor} max-w-3xl mx-auto`}>{def.heroSubtitle}</p>
        </div>
      </section>

      {/* Key Metrics Section */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {def.metrics.map((m, idx) => {
              const Icon = m.Icon
              return (
                <div key={idx} className="p-4">
                  <Icon className={`h-12 w-12 mx-auto ${def.accentText} mb-2`} />
                  <p className="text-3xl font-bold">{m.value}</p>
                  <p className="text-gray-600">{m.label}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-16">
        {/* Pillars Section */}
        <section className="mb-20">
          <h2 className="text-3xl font-bold text-center mb-12">{def.pillarsHeading}</h2>
          <div className="grid md:grid-cols-3 gap-8 text-center">
            {def.pillars.map((p, idx) => {
              const Icon = p.Icon
              return (
                <div key={idx} className="p-6 border border-gray-200 rounded-lg hover:shadow-xl transition-shadow">
                  <Icon className={`h-12 w-12 mx-auto ${def.accentText} mb-4`} />
                  <h3 className="text-xl font-semibold mb-2">{p.title}</h3>
                  <p className="text-gray-600">{p.desc}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Case Study Section */}
        <section className={`mb-20 ${def.accentBgLight} rounded-lg p-12`}>
          <h2 className="text-3xl font-bold text-center mb-10">{def.caseStudyTitle}</h2>
          <div className="grid md:grid-cols-3 gap-8 text-left">
            <div>
              <h3 className={`font-bold ${def.accentHeading} text-lg mb-2`}>The Challenge</h3>
              <p className="text-gray-600">{def.caseChallenge}</p>
            </div>
            <div>
              <h3 className={`font-bold ${def.accentHeading} text-lg mb-2`}>Our Solution</h3>
              <p className="text-gray-600">{def.caseSolution}</p>
            </div>
            <div>
              <h3 className={`font-bold ${def.accentHeading} text-lg mb-2`}>The Result</h3>
              <p className="text-gray-600">{def.caseResult}</p>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="max-w-3xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-center mb-8">Frequently Asked Questions</h2>
          <Accordion type="single" collapsible className="w-full">
            {def.faqs.map((faq, idx) => (
              <AccordionItem key={idx} value={`item-${idx + 1}`}>
                <AccordionTrigger>{faq.q}</AccordionTrigger>
                <AccordionContent>{faq.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </div>

      {/* CTA Section */}
      <section className="bg-gray-100">
        <div className="container mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl font-bold mb-4">{def.ctaTitle}</h2>
          <p className="text-gray-600 max-w-2xl mx-auto mb-8">{def.ctaSubtitle}</p>
          <Link
            href={`/${locale}/contact`}
            className={`${def.btnClass} text-white font-bold py-3 px-8 rounded-lg transition-colors inline-flex items-center`}
          >
            {def.ctaBtnLabel} <ChevronRight className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </div>
  )
}
