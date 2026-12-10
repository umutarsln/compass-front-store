import dynamic from "next/dynamic"
import { Footer } from "@/components/footer"
import { HeroSection } from "@/components/home/hero-section"
import { getUsdTryRate } from "@/lib/exchange-rate"
import { transformProductList, type FrontendProduct } from "@/lib/product-transformer"
import { getStaticFrontendProducts } from "@/lib/static-product-details"
import { getHeroSlides } from "@/services/hero-slides"
import { getProducts } from "@/services/products"
import { buildHomeStructuredData } from "@/lib/structured-data"

/** Framer Motion içeren alt bölümler hero sonrası lazy yüklenir. */
const IndexSections = dynamic(
  () => import("@/components/home/index-sections").then((mod) => mod.IndexSections),
  {
    loading: () => (
      <div aria-hidden className="min-h-[50vh] animate-pulse bg-muted/30" />
    ),
  },
)

/** Ürün fiyatları kur ve admin değişikliklerine göre güncellensin diye sayfa 5 dakikada bir yenilenir. */
export const revalidate = 300

const FEATURED_PRODUCT_LIMIT = 6
const FEATURED_PRODUCTS_PER_CATEGORY_LIMIT = 3
const FEATURED_CATEGORY_ORDER = ["Plotter Folyo Kesici", "Dijital Baskı", "Etiket Kesim", "Fiber Markalama"] as const

/**
 * Ana sayfa ürünlerini, ürün sayfası ve detay sayfasıyla aynı kaynaktan (API) alır;
 * fiyatlar böylece her yerde aynı USD tutarı, kur ve yuvarlamayla gelir.
 * API'ye ulaşılamazsa statik kataloğa düşer.
 */
async function getHomeProducts(): Promise<FrontendProduct[]> {
  try {
    const response = await getProducts({ orderBy: "created_at_desc", limit: 50 })
    const products = transformProductList(response.products)
    if (products.length > 0) return products
  } catch (err) {
    console.warn("Ana sayfa ürünleri API'den alınamadı, statik liste kullanılıyor.", err)
  }
  return getStaticFrontendProducts(await getUsdTryRate())
}

/**
 * Ana sayfadaki öne çıkan ürünleri kategori sırasına göre gruplar.
 */
function getOrderedFeaturedProducts(products: FrontendProduct[]) {
  const orderedProducts = FEATURED_CATEGORY_ORDER.flatMap((category) =>
    products.filter((product) => product.category === category).slice(0, FEATURED_PRODUCTS_PER_CATEGORY_LIMIT),
  )
  const orderedProductIds = new Set(orderedProducts.map((product) => product.id))
  const remainingProducts = products.filter((product) => !orderedProductIds.has(product.id))

  return [...orderedProducts, ...remainingProducts].slice(0, FEATURED_PRODUCT_LIMIT)
}

/**
 * Ana sayfa - Forge Index UI
 * Ürünler API'den gelir; API yoksa statik katalog kullanılır.
 */
export default async function HomePage() {
  const [products, heroSlides] = await Promise.all([getHomeProducts(), getHeroSlides()])
  const featuredProducts = getOrderedFeaturedProducts(products)
  const structuredData = buildHomeStructuredData()

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <main>
        <HeroSection heroSlides={heroSlides} />
        <IndexSections featuredProducts={featuredProducts} />
      </main>
      <Footer />
    </>
  )
}
