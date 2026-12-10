/** Kur hiçbir kaynaktan alınamazsa kullanılacak varsayılan USD/TRY kuru. */
const FALLBACK_USD_TRY = 44

/**
 * Mağazanın kullandığı USD/TRY kurunu döner.
 * Önce backend'in kurunu kullanır (admin'deki manuel kur dahil); böylece statik yedek fiyatlar
 * da API fiyatlarıyla aynı kurdan hesaplanır. Backend'e ulaşılamazsa dış servise, o da olmazsa
 * sabit varsayılan kura düşer.
 */
export async function getUsdTryRate(): Promise<number> {
  const backendRate = await fetchRate(`${process.env.NEXT_PUBLIC_API_URL}/exchange-rate`, (data) =>
    (data as { usdTryRate?: number })?.usdTryRate,
  )
  if (backendRate) return backendRate

  const publicRate = await fetchRate("https://open.er-api.com/v6/latest/USD", (data) => {
    const body = data as { result?: string; rates?: Record<string, number> }
    return body?.result === "success" ? body.rates?.TRY : undefined
  })
  return publicRate ?? FALLBACK_USD_TRY
}

/**
 * Verilen adresten kuru okur; geçersiz yanıt veya hata durumunda null döner.
 */
async function fetchRate(url: string, pick: (data: unknown) => number | undefined): Promise<number | null> {
  try {
    const response = await fetch(url, { cache: "no-store" })
    if (!response.ok) return null
    const rate = Number(pick(await response.json()))
    return Number.isFinite(rate) && rate > 0 ? rate : null
  } catch {
    return null
  }
}

/**
 * USD fiyatı, verilen kur ile TL'ye çevirir ve en yakın 100'e yuvarlar.
 * Backend'deki `usdAmountToDisplayTry` ile aynı formül olmalıdır.
 */
export function usdToTry(usdPrice: number, usdTryRate: number): number {
  return Math.round((usdPrice * usdTryRate) / 100) * 100
}
