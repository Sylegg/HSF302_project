export type ServiceCategory = 'racket' | 'drink_ball';

function normalizedName(name: string) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

function validImageUrl(imageUrl?: string | null) {
  const value = imageUrl?.trim() ?? '';
  return /^\/api\/v1\/uploads\/services\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i
    .test(value) ? value : undefined;
}

export function getServiceCategory(name: string, type?: string | null): ServiceCategory {
  const normalized = normalizedName(name);
  if (/\b(ball|bong|nuoc|water|suoi|revive|sport|sports|dien giai|the thao)\b/.test(normalized)) {
    return 'drink_ball';
  }
  if (['rental', 'rent'].includes((type ?? '').toLowerCase()) || /\b(vot|racket)\b/.test(normalized)) {
    return 'racket';
  }
  return 'drink_ball';
}

export function getServiceImage(name: string, type?: string | null, imageUrl?: string | null): string {
  const uploaded = validImageUrl(imageUrl);
  if (uploaded) return uploaded;

  const normalized = normalizedName(name);
  if (/\b(ball|bong)\b/.test(normalized)) return '/pickleball-ball.jpg';
  if (/\b(revive|sport|sports|dien giai|the thao|isotonic|electrolyte)\b/.test(normalized)) {
    return '/sports-drink.jpg';
  }
  if (/\b(nuoc|water|suoi)\b/.test(normalized)) return '/water-bottle.jpg';
  if (/\b(vot|racket)\b/.test(normalized) || ['rental', 'rent'].includes((type ?? '').toLowerCase())) {
    return '/racket-carbon.jpg';
  }
  return '/pickleball-ball.jpg';
}
