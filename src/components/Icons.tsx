export function IconCart({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 6h15l-1.5 9h-12z" />
      <path d="M6 6 5 3H2" />
      <circle cx="9" cy="20" r="1.4" fill="currentColor" />
      <circle cx="18" cy="20" r="1.4" fill="currentColor" />
    </svg>
  );
}
export function IconBolt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13 2 4 14h7l-1 8 10-14h-7l0-6z" />
    </svg>
  );
}
export function IconDrop({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2s7 8 7 13a7 7 0 1 1-14 0c0-5 7-13 7-13z" />
    </svg>
  );
}
export function IconPen({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20h4l10-10-4-4L4 16v4z" />
      <path d="m14 6 4 4" />
    </svg>
  );
}
export function IconSun({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
export function IconBag({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 8h12l1 13H5L6 8z" />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" />
    </svg>
  );
}
export function IconWrench({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M14 7a4 4 0 0 0 5 5L13 18l-3-3 6-8z" />
    </svg>
  );
}
export function IconUtensils({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M7 3v10M5 3v6a2 2 0 0 0 4 0V3M17 3v18" />
    </svg>
  );
}
export function IconHeart({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 20s-7-4.4-9-8.5C1.4 8.2 3.4 5 6.6 5 8.4 5 9.8 6 10.5 7.3 11.2 6 12.6 5 14.4 5 17.6 5 19.6 8.2 18 11.5 16 15.6 12 20 12 20z" />
    </svg>
  );
}
export function IconLeaf({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M5 19c8-1 14-8 14-16-8 0-15 6-16 14 3-2 6-2 8-1-3 1-5 2-6 3z" />
    </svg>
  );
}
export function IconHospital({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20V8l8-4 8 4v12" />
      <path d="M12 10v6M9 13h6" />
    </svg>
  );
}
export function IconPill({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)" />
    </svg>
  );
}
export function IconBed({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 18V8M3 14h18v4M7 14V11h6v3" />
    </svg>
  );
}
export function IconCar({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 16 6 9h12l2 7M6 16h12M7 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
    </svg>
  );
}
export function IconStar({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="m12 2 2.9 6.6L22 9.3l-5 4.7 1.4 7-6.4-3.6L5.6 21 7 14 2 9.3l7.1-.7z" />
    </svg>
  );
}

export const CATEGORY_ICONS = {
  cart: IconCart,
  bolt: IconBolt,
  drop: IconDrop,
  pen: IconPen,
  sun: IconSun,
  bag: IconBag,
  wrench: IconWrench,
  utensils: IconUtensils,
  heart: IconHeart,
  leaf: IconLeaf,
  star: IconStar,
  hospital: IconHospital,
  pill: IconPill,
  bed: IconBed,
  car: IconCar,
};

export type IconKey = keyof typeof CATEGORY_ICONS;
export const ICON_OPTIONS = Object.keys(CATEGORY_ICONS) as IconKey[];

export function CategoryGlyph({
  icon,
  image,
  color,
  compact,
}: {
  icon: string;
  image?: string;
  color?: string;
  compact?: boolean;
}) {
  const box = compact ? "h-8 w-8 rounded-xl" : "h-11 w-11 rounded-2xl";
  if (image) {
    return (
      <span className={`${box} bg-cover bg-center`} style={{ backgroundImage: `url(${image})` }} />
    );
  }
  const Icon = CATEGORY_ICONS[icon as IconKey] ?? IconBag;
  return (
    <span className={`grid ${box} place-items-center text-white`} style={{ background: color || "#0F6B4C" }}>
      <Icon className={compact ? "h-4 w-4" : "h-5 w-5"} />
    </span>
  );
}
