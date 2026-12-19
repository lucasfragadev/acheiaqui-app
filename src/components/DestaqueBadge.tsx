import { Crown, Star, Zap } from "lucide-react";

interface DestaqueBadgeProps {
  tipoDestaque: string | null;
  className?: string;
}

export function DestaqueBadge({
  tipoDestaque,
  className = "",
}: DestaqueBadgeProps) {
  if (tipoDestaque === "nenhum" || !tipoDestaque) return null;

  const getBadgeConfig = () => {
    switch (tipoDestaque) {
      case "premium":
        return {
          icon: Crown,
          text: "Exclusivo",
        };
      case "geral":
        return {
          icon: Star,
          text: "Destaque",
        };
      case "categoria":
        return {
          icon: Zap,
          text: "Bem avaliado",
        };
      default:
        return null;
    }
  };

  const config = getBadgeConfig();
  if (!config) return null;

  const { icon: Icon, text } = config;

  return (
    <div
      className={`inline-flex h-6 items-center gap-1 rounded-full border border-gold-deep/70 bg-gold-gradient px-2 text-[11px] font-semibold leading-none text-brand-shadow shadow-gold-sm ${className}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span className="whitespace-nowrap">{text}</span>
    </div>
  );
}
