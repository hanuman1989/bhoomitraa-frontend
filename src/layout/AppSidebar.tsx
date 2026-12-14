"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/utils";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSidebar } from "../context/SidebarContext";
import {
  BoxCubeIcon,
  CalenderIcon,
  ChevronDownIcon,
  GridIcon,
  HorizontaLDots,
  ListIcon,
  PageIcon,
  PieChartIcon,
  PlugInIcon,
  TableIcon,
  UserCircleIcon,
  GroupIcon,
  LocationPinIcon,
  KnowledgeSourcesIcon,
  LeafIcon,
  AgricultureIcon,
  SowingIcon,
  SeedIcon,
  ChartNoAxesColumnIncreasingIcon,
  FlaskConicalIcon,
} from "../icons/index";
import SidebarWidget from "./SidebarWidget";

type NavItem = {
  key: string;
  icon: React.ReactNode;
  path?: string;
  new?: boolean;
  target?: string;
  subItems?: {
    key: string;
    path: string;
    pro?: boolean;
    new?: boolean;
    target?: string;
    disabled?: boolean;
  }[];
};

const navItems: NavItem[] = [
  {
    icon: <GridIcon />,
    key: "dashboard",
    path: "/admin/dashboard",
  },
  {
    icon: <GroupIcon />,
    key: "adminUser",
    path: "/admin/admin-users",
  },
  {
    icon: <UserCircleIcon />,
    key: "farmersManagement",
    path: "/admin/farmers",
  },
  {
    icon: <LocationPinIcon />,
    key: "regionManagement",
    subItems: [{ key: "regions", path: "/admin/regions" }],
  },
  {
    icon: <KnowledgeSourcesIcon />,
    key: "knowledgeSources",
    path: "/admin/knowledge-sources",
  },
  {
    icon: <LeafIcon />,
    key: "cropManager",
    subItems: [
      { key: "cropCategory", path: "/admin/crop-categories" },
      { key: "crops", path: "/admin/crops" },
      { key: "cropVarieties", path: "/admin/crop-varieties" },
      { key: "cropStages", path: "/admin/crop-stages" },
      { key: "stageTimelines", path: "/admin/crop-stage-timelines" },
      { key: "activityCategories", path: "/admin/activity-categories" },
      { key: "cropActivityTemplates", path: "/admin/crop-activity-templates" },
      {
        key: "cropActivityTimelineBuilder",
        path: "/admin/crop-activity-timeline-builders",
      },
    ],
  },
  {
    icon: <AgricultureIcon />,
    key: "farmManager",
    subItems: [
      { key: "farm", path: "/admin/farms" },

      { key: "farmerSmartTimeline", path: "/admin/farmer-smart-timeline" },
    ],
  },
  {
    icon: <FlaskConicalIcon />,
    key: "soilManagement",
    subItems: [
      { key: "soilAssessmentTypes", path: "/admin/soil-assessment-types" },
      { key: "soilProblems", path: "/admin/soil-problems" },
      { key: "soilProblemRules", path: "/admin/soil-problem-rules" },
      { key: "soilTreatments", path: "/admin/soil-treatments" },
      { key: "soilTestStandards", path: "/admin/soil-test-standards" },
    ],
  },
  {
    icon: <SowingIcon />,
    key: "sowingMethods",
    subItems: [
      { key: "sowingMethodsList", path: "/admin/sowing-methods" },
      { key: "cropFieldLayouts", path: "/admin/crop-field-layouts" },
    ],
  },
  {
    icon: <SeedIcon />,
    key: "seedsManager",
    subItems: [{ key: "seeds", path: "/admin/seeds" }],
  },
  {
    icon: <CalenderIcon />,
    key: "seasons",
    subItems: [{ key: "seasonManager", path: "/admin/seasons" }],
  },
  {
    icon: <FlaskConicalIcon />,
    key: "fertilizersManager",
    subItems: [
      {
        key: "fertilizerRecommendations",
        path: "/admin/fertilizer-recommendations",
      },
      { key: "fertilizers", path: "/admin/fertilizers" },
    ],
  },
  {
    icon: <ChartNoAxesColumnIncreasingIcon />,
    key: "yieldAdvisoryManager",
    subItems: [
      { key: "cropYieldBenchmarks", path: "/admin/crop-yield-benchmarks" },
    ],
  },
];

const othersItems: NavItem[] = [];

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname();
  const t = useTranslations("sidebar");

  const renderMenuItems = (
    navItems: NavItem[],
    menuType: "main" | "support" | "others",
  ) => (
    <ul className="flex flex-col gap-1">
      {navItems.map((nav, index) => (
        <li key={nav.key}>
          {nav.subItems ? (
            <button
              onClick={() => handleSubmenuToggle(index, menuType)}
              className={cn(
                "group menu-item cursor-pointer",
                openSubmenu?.type === menuType && openSubmenu?.index === index
                  ? "menu-item-active"
                  : "menu-item-inactive",
                !isExpanded && !isHovered
                  ? "lg:justify-center"
                  : "lg:justify-start",
              )}
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center [&>img]:size-full [&>img]:object-contain [&>svg]:size-full",
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? "menu-item-icon-active"
                    : "menu-item-icon-inactive",
                )}
              >
                {nav.icon}
              </span>
              {(isExpanded || isHovered || isMobileOpen) && (
                <span className="menu-item-text">{t(`items.${nav.key}`)}</span>
              )}
              {nav.new && (isExpanded || isHovered || isMobileOpen) && (
                <span
                  className={cn(
                    "absolute inset-e-10 ms-auto",
                    openSubmenu?.type === menuType &&
                      openSubmenu?.index === index
                      ? "menu-dropdown-badge-active"
                      : "menu-dropdown-badge-inactive",
                    "menu-dropdown-badge",
                  )}
                >
                  {t("badges.new")}
                </span>
              )}
              {(isExpanded || isHovered || isMobileOpen) && (
                <ChevronDownIcon
                  className={cn(
                    "ms-auto h-5 w-5 transition-transform duration-200",
                    openSubmenu?.type === menuType &&
                      openSubmenu?.index === index
                      ? "text-brand-500 rotate-180"
                      : "",
                  )}
                />
              )}
            </button>
          ) : (
            nav.path && (
              <Link
                href={nav.path}
                target={nav.target}
                className={cn(
                  "group menu-item",
                  isActive(nav.path)
                    ? "menu-item-active"
                    : "menu-item-inactive",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center [&>img]:size-full [&>img]:object-contain [&>svg]:size-full",
                    isActive(nav.path)
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive",
                  )}
                >
                  {nav.icon}
                </span>
                {(isExpanded || isHovered || isMobileOpen) && (
                  <span className="menu-item-text">
                    {t(`items.${nav.key}`)}
                  </span>
                )}
              </Link>
            )
          )}
          {nav.subItems && (isExpanded || isHovered || isMobileOpen) && (
            <div
              ref={(el) => {
                subMenuRefs.current[`${menuType}-${index}`] = el;
              }}
              className="overflow-hidden transition-all duration-300"
              style={{
                height:
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? `${subMenuHeight[`${menuType}-${index}`]}px`
                    : "0px",
              }}
            >
              <ul className="ms-9 mt-2 space-y-1">
                {nav.subItems.map((subItem) => (
                  <li key={subItem.key}>
                    {subItem.disabled ? (
                      <span
                        aria-disabled="true"
                        title={t("badges.comingSoon")}
                        className="menu-dropdown-item menu-dropdown-item-inactive cursor-default opacity-50"
                      >
                        {t(`items.${subItem.key}`)}
                      </span>
                    ) : (
                      <Link
                        href={subItem.path}
                        target={subItem.target}
                        className={`menu-dropdown-item ${
                          isActive(subItem.path)
                            ? "menu-dropdown-item-active"
                            : "menu-dropdown-item-inactive"
                        }`}
                      >
                        {t(`items.${subItem.key}`)}
                        <span className="ms-auto flex items-center gap-1">
                          {subItem.new && (
                            <span
                              className={`ms-auto ${
                                isActive(subItem.path)
                                  ? "menu-dropdown-badge-active"
                                  : "menu-dropdown-badge-inactive"
                              } menu-dropdown-badge`}
                            >
                              {t("badges.new")}
                            </span>
                          )}
                          {subItem.pro && (
                            <span
                              className={`ms-auto ${
                                isActive(subItem.path)
                                  ? "menu-dropdown-badge-pro-active"
                                  : "menu-dropdown-badge-pro-inactive"
                              } menu-dropdown-badge-pro`}
                            >
                              {t("badges.pro")}
                            </span>
                          )}
                        </span>
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: "main" | "support" | "others";
    index: number;
  } | null>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {},
  );
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isActive = useCallback(
    (path: string) => path === pathname || pathname.startsWith(`${path}/`),
    [pathname],
  );

  useEffect(() => {
    // Check if the current path matches any submenu item
    let submenuMatched = false;
    ["main", "support", "others"].forEach((menuType) => {
      const items = menuType === "main" ? navItems : othersItems;
      items.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              setOpenSubmenu({
                type: menuType as "main" | "support" | "others",
                index,
              });
              submenuMatched = true;
            }
          });
        }
      });
    });

    // If no submenu item matches, close the open submenu
    if (!submenuMatched) {
      setOpenSubmenu(null);
    }
  }, [pathname, isActive]);

  useEffect(() => {
    // Set the height of the submenu items when the submenu is opened
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const handleSubmenuToggle = (
    index: number,
    menuType: "main" | "support" | "others",
  ) => {
    setOpenSubmenu((prevOpenSubmenu) => {
      if (
        prevOpenSubmenu &&
        prevOpenSubmenu.type === menuType &&
        prevOpenSubmenu.index === index
      ) {
        return null;
      }
      return { type: menuType, index };
    });
  };

  return (
    <aside
      className={`fixed top-0 left-0 z-50 flex h-full flex-col border-r border-gray-200 bg-white px-5 text-gray-900 transition-all duration-300 ease-in-out max-xl:z-999999 xl:mt-0 rtl:right-0 rtl:left-auto rtl:border-r-0 rtl:border-l dark:border-gray-800 dark:bg-gray-900 ${
        isExpanded || isMobileOpen ? "w-72.5" : isHovered ? "w-72.5" : "w-22.5"
      } ${
        isMobileOpen
          ? "translate-x-0"
          : "-translate-x-full rtl:translate-x-full"
      } xl:translate-x-0 xl:rtl:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`flex py-8 ${
          !isExpanded && !isHovered ? "xl:justify-center" : "justify-start"
        }`}
      >
        <Link href="/">
          {isExpanded || isHovered || isMobileOpen ? (
            <>
              <Image
                className="dark:hidden"
                src="/images/logo/horizontal-logo.png"
                alt={t("logo")}
                width={150}
                height={40}
                priority
                style={{ width: "auto", height: "auto" }}
              />
              <Image
                className="hidden dark:block"
                src="/images/logo/horizontal-logo.png"
                alt={t("logo")}
                width={150}
                height={40}
                priority
                style={{ width: "auto", height: "auto" }}
              />
            </>
          ) : (
            <Image
              src="/images/logo/logo-icon.png"
              alt={t("logo")}
              width={32}
              height={32}
              priority
              style={{ width: "auto", height: "auto" }}
            />
          )}
        </Link>
      </div>
      <div className="no-scrollbar flex flex-col overflow-y-auto duration-300 ease-linear">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            <div>
              <h2
                className={`mb-4 flex text-xs leading-5 text-gray-400 uppercase ${
                  !isExpanded && !isHovered
                    ? "xl:justify-center"
                    : "justify-start"
                }`}
              >
                {isExpanded || isHovered || isMobileOpen ? (
                  t("groups.menu")
                ) : (
                  <HorizontaLDots />
                )}
              </h2>
              {renderMenuItems(navItems, "main")}
            </div>
          </div>
        </nav>
      </div>
    </aside>
  );
};

export default AppSidebar;
