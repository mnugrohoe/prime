"use client";

import {
  ArrowDownLeftIcon, ArrowRightLeftIcon, ArrowUpRightIcon, BabyIcon, BanknoteIcon, BedIcon, BikeIcon, BookOpenIcon, BriefcaseIcon, Building2Icon,
  BusIcon, CalendarClockIcon, CarIcon, CoffeeIcon, CoinsIcon, CreditCardIcon, DogIcon, DropletsIcon, DumbbellIcon, FileTextIcon, FilmIcon,
  FlameIcon, FuelIcon, Gamepad2Icon, GiftIcon, GraduationCapIcon, HammerIcon, HandCoinsIcon, HandHeartIcon, HandHelpingIcon, HandshakeIcon,
  HeartHandshakeIcon, HeartPulseIcon, HouseIcon, LandmarkIcon, LaptopIcon, LightbulbIcon, MoonIcon, MusicIcon, PackageIcon, PiggyBankIcon,
  PillIcon, PlaneIcon, ReceiptIcon, ScaleIcon, ScissorsIcon, ShieldCheckIcon, ShirtIcon, ShoppingBagIcon, ShoppingCartIcon, SmartphoneIcon,
  SofaIcon, SparklesIcon, SquareParkingIcon, StarIcon, StethoscopeIcon, StoreIcon, TagIcon, TrendingDownIcon, TrendingUpIcon, TvIcon,
  UsersIcon, UtensilsIcon, WalletIcon, WifiIcon, WrenchIcon, ZapIcon, type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { cn } from "cn";
import type { TransactionType } from "@/lib/domain";
import { categoryIcon, isSuggestedIcon, type CategoryIconKey } from "./category.icons";

// The drawings of the category icons (category.icons.ts holds the names and the defaults). The suggested
// set draws at once; any other lucide name loads its own small file the first time it shows, so lucide's
// list of every icon reaches the browser only when one is used or the picker searches.

export const categoryIconComponents: Record<CategoryIconKey, LucideIcon> = {
  utensils: UtensilsIcon, "shopping-cart": ShoppingCartIcon, coffee: CoffeeIcon, house: HouseIcon, zap: ZapIcon, wifi: WifiIcon,
  "hand-helping": HandHelpingIcon, wrench: WrenchIcon, hammer: HammerIcon, sofa: SofaIcon, lightbulb: LightbulbIcon, droplets: DropletsIcon,
  flame: FlameIcon, bed: BedIcon, fuel: FuelIcon, "square-parking": SquareParkingIcon, bus: BusIcon, car: CarIcon, bike: BikeIcon,
  plane: PlaneIcon, baby: BabyIcon, "graduation-cap": GraduationCapIcon, users: UsersIcon, "heart-handshake": HeartHandshakeIcon,
  stethoscope: StethoscopeIcon, pill: PillIcon, "heart-pulse": HeartPulseIcon, dog: DogIcon, dumbbell: DumbbellIcon, shirt: ShirtIcon,
  sparkles: SparklesIcon, scissors: ScissorsIcon, "gamepad-2": Gamepad2Icon, tv: TvIcon, film: FilmIcon, music: MusicIcon,
  "book-open": BookOpenIcon, smartphone: SmartphoneIcon, laptop: LaptopIcon, "shopping-bag": ShoppingBagIcon, gift: GiftIcon,
  "hand-heart": HandHeartIcon, moon: MoonIcon, star: StarIcon, landmark: LandmarkIcon, "file-text": FileTextIcon, receipt: ReceiptIcon,
  "calendar-clock": CalendarClockIcon, "credit-card": CreditCardIcon, "trending-down": TrendingDownIcon, "trending-up": TrendingUpIcon,
  briefcase: BriefcaseIcon, store: StoreIcon, banknote: BanknoteIcon, wallet: WalletIcon, "piggy-bank": PiggyBankIcon, coins: CoinsIcon,
  "hand-coins": HandCoinsIcon, "shield-check": ShieldCheckIcon, "arrow-right-left": ArrowRightLeftIcon, "arrow-up-right": ArrowUpRightIcon,
  "arrow-down-left": ArrowDownLeftIcon, scale: ScaleIcon, handshake: HandshakeIcon, "building-2": Building2Icon, package: PackageIcon, tag: TagIcon,
};

const DynamicIcon = dynamic(() => import("lucide-react/dynamic").then((m) => m.DynamicIcon), { ssr: false, loading: () => <TagIcon /> });

/** Any lucide icon by name; until a loaded one arrives, the tag stands in. */
export function IconByName({ name, className }: { name: string; className?: string }) {
  if (isSuggestedIcon(name)) {
    const Icon = categoryIconComponents[name];
    return <Icon aria-hidden className={className} />;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- lucide types its names as a union of 2,000+
  return <DynamicIcon name={name as any} aria-hidden className={className} fallback={() => <TagIcon aria-hidden className={className} />} />;
}

/**
 * A category's icon (owner 2026-12-10). It reads as part of the name: the name's color and size, no tint of
 * its own ("treat the icon like the category's text"). `tile` is for a row that runs two lines, a name over
 * a bar: a neutral square the height of both lines, so the eye finds the category before the numbers.
 * Decorative: the name always stands beside it.
 */
export function CategoryIcon({
  category,
  variant = "inline",
  className,
}: {
  category: { name: string; type: TransactionType; icon?: string | null };
  variant?: "inline" | "tile";
  className?: string;
}) {
  const name = categoryIcon(category);
  if (variant === "tile") {
    return (
      <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted [&_svg]:size-5", className)}>
        <IconByName name={name} />
      </span>
    );
  }
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center [&_svg]:size-[1.1em]", className)}>
      <IconByName name={name} />
    </span>
  );
}
