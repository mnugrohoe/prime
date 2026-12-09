import {
  ArrowDownLeftIcon, ArrowRightLeftIcon, ArrowUpRightIcon, BabyIcon, BanknoteIcon, BedIcon, BikeIcon, BookOpenIcon, BriefcaseIcon, Building2Icon,
  BusIcon, CalendarClockIcon, CarIcon, CoffeeIcon, CoinsIcon, CreditCardIcon, DogIcon, DropletsIcon, DumbbellIcon, FileTextIcon, FilmIcon,
  FlameIcon, FuelIcon, Gamepad2Icon, GiftIcon, GraduationCapIcon, HammerIcon, HandCoinsIcon, HandHeartIcon, HandHelpingIcon, HandshakeIcon,
  HeartHandshakeIcon, HeartPulseIcon, HouseIcon, LandmarkIcon, LaptopIcon, LightbulbIcon, MoonIcon, MusicIcon, PackageIcon, PiggyBankIcon,
  PillIcon, PlaneIcon, ReceiptIcon, ScaleIcon, ScissorsIcon, ShieldCheckIcon, ShirtIcon, ShoppingBagIcon, ShoppingCartIcon, SmartphoneIcon,
  SofaIcon, SparklesIcon, SquareParkingIcon, StarIcon, StethoscopeIcon, StoreIcon, TagIcon, TrendingDownIcon, TrendingUpIcon, TvIcon,
  UsersIcon, UtensilsIcon, WalletIcon, WifiIcon, WrenchIcon, ZapIcon, type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import type { TransactionType } from "@/lib/domain";
import { categoryIcon, type CategoryIconKey } from "./category.icons";

// The drawings of the category icons (category.icons.ts holds the keys and the defaults).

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

/** A category's icon in a soft round chip. Decorative: the name always stands beside it. */
export function CategoryIcon({
  category,
  size = "md",
  className,
}: {
  category: { name: string; type: TransactionType; icon?: string | null };
  size?: "sm" | "md";
  className?: string;
}) {
  const Icon = categoryIconComponents[categoryIcon(category)];
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary",
        size === "sm" ? "size-6 [&_svg]:size-3.5" : "size-8 [&_svg]:size-4",
        className,
      )}
    >
      <Icon />
    </span>
  );
}
