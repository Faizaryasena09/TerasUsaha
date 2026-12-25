import {
  CakeSlice,
  Coffee,
  Cookie,
  Leaf,
  Soup,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  UtensilsCrossed,
  Cookie,
  Coffee,
  CakeSlice,
  Leaf,
  Soup,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = MAP[name] ?? UtensilsCrossed;
  return <Icon className={className} />;
}
