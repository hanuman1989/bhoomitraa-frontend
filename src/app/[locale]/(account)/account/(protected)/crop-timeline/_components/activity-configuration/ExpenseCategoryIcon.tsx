import type { CSSProperties, ComponentType, SVGProps } from "react";
import {
  BoltIcon,
  BoxIcon,
  DropletsIcon,
  FlaskConicalIcon,
  GroupIcon,
  HarvestingIcon,
  MapFoldIcon,
  MoreDotIcon,
  RupeeIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SproutIcon,
  TractorIcon,
  TruckIcon,
  WarehouseIcon,
} from "@/icons";

const expenseCategoryIcons: Record<
  string,
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  sprout: SproutIcon,
  package: BoxIcon,
  users: GroupIcon,
  tractor: TractorIcon,
  fuel: BoltIcon,
  zap: BoltIcon,
  droplets: DropletsIcon,
  truck: TruckIcon,
  ellipsis: MoreDotIcon,
  "shield-check": ShieldCheckIcon,
  map: MapFoldIcon,
  wheat: HarvestingIcon,
  wrench: SettingsIcon,
  warehouse: WarehouseIcon,
  "flask-conical": FlaskConicalIcon,
};

export default function ExpenseCategoryIcon({
  icon,
  className,
  style,
}: {
  icon: string;
  className?: string;
  style?: CSSProperties;
}) {
  const Icon = expenseCategoryIcons[icon] ?? RupeeIcon;
  return <Icon aria-hidden="true" className={className} style={style} />;
}
