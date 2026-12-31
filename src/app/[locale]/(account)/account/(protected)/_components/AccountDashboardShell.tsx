"use client";
import {
  Suspense,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useMemo,
  startTransition,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useUserAuth } from "@/hooks/useUserAuth";
import useAreaUnits from "@/hooks/useAreaUnits";
import {
  formatArea,
  fromSquareMeters,
  resolvePreferredAreaUnit,
} from "@/lib/areaUnits";
import { useLocale } from "next-intl";
import AccountLanguageSwitcher from "@/components/common/AccountLanguageSwitcher";
import { MenuIcon, PlusIcon, MinusIcon } from "@/icons";
import {
  getFarmerFarmSummary,
  getFarmWorkspace,
} from "@/actions/account/farms";
import type { Farm, FarmSummary, BoundaryDraft } from "@/types/account/farm";
import type {
  CropCycle,
  CropDetail,
  CropMapRecord,
  CropStatus,
} from "@/types/account/farmCrop";
import { getCropMap } from "@/actions/account/farm-crops";
import {
  getIrrigationAsset,
  getIrrigationWorkspace,
} from "@/actions/account/irrigation";
import type { CropInfoAction } from "@/components/common/maps/CropInfoWindow";
import type { FarmInfoAction } from "@/components/common/maps/FarmInfoWindow";
import CropWizardDialog from "../crops/_components/CropWizardDialog";
import CropDetailsDialog from "../crops/_components/CropDetailsDialog";
import CropTimelineDialog from "../crop-timeline/_components/CropTimelineDialog";
import CropDeleteConfirm from "../crops/_components/CropDeleteConfirm";
import { AccountFarmContext } from "./AccountFarmContext";
import AddFarmDialog from "../farms/_components/AddFarmDialog";
import FarmDetailsDialog from "../farms/_components/farmDetails/FarmDetailsDialog";
import BoundaryConfirmDialog from "@/components/common/maps/BoundaryConfirmDialog";
import type { FarmSatelliteSources } from "@/components/common/maps/farmStaticMap";
import DashboardMap from "./DashboardMap";
import { farmLocation, pointsToBoundary } from "./farmGeometry";
import useBoundaryDraw from "./boundaryDraw/useBoundaryDraw";
import useBoundaryDrawShortcuts from "./boundaryDraw/useBoundaryDrawShortcuts";
import BoundaryDrawHint from "./boundaryDraw/BoundaryDrawHint";
import BoundaryDrawToolbar from "./boundaryDraw/BoundaryDrawToolbar";
import AccountSidebar from "./AccountSidebar";
import AccountBottomPanel from "./AccountBottomPanel";
import AccountFloatingActions from "./AccountFloatingActions";
import {
  accountModules,
  accountPathname,
  resolveAccountRoute,
  type AccountNavigationId,
} from "../_config/accountModules";
import {
  dashboardReducer,
  initialDashboardState,
  panelHeightForViewport,
} from "./dashboardState";
import {
  readDashboardSnapshot,
  saveDashboardSnapshot,
  snapshotKey,
} from "./dashboardSnapshot";
import type {
  DashboardFarm,
  DashboardMapHandle,
  FabGroupId,
  FarmDataState,
} from "./dashboardTypes";
import type {
  IrrigationAssetType,
  IrrigationAsset,
  IrrigationGeometry,
  IrrigationMapFeature,
  IrrigationOptions,
} from "@/types/account/irrigation";
import {
  defaultIrrigationLayers,
  geometryPositions,
  irrigationPanelHeight,
  readIrrigationLayers,
  saveIrrigationLayers,
  type IrrigationEditorRequest,
  type IrrigationLayers,
  type IrrigationMapModel,
  type IrrigationMapAction,
} from "../irrigation/_components/irrigationMap";

const emptyFarms: readonly DashboardFarm[] = [];
// Map actions stay below the zoom buttons (80 px down, 65 px tall), or below
// the language switch when there are none.
const FAB_TOP_WITH_ZOOM = 156;
const FAB_TOP = 64;
const noIrrigationAssets: readonly IrrigationMapFeature[] = [];
const getViewport = () => ({
  height: window.visualViewport?.height ?? window.innerHeight,
  width: window.innerWidth,
});
interface BrowserState {
  ready: boolean;
  snapshot: ReturnType<typeof readDashboardSnapshot>;
  viewport: { height: number; width: number };
  ownerId?: number;
}
const emptyWorkspace = {
  ownerId: null,
  farms: [] as Farm[],
  summary: null,
  satellitePreviews: undefined,
  status: "loading" as const,
  summaryUnit: null as string | null,
  summaryError: false,
};

export default function AccountDashboardShell({
  children,
  farmState,
}: {
  children: ReactNode;
  farmState?: FarmDataState;
}) {
  const t = useTranslations("farmerDashboard");
  const tf = useTranslations("farmerFarms");
  const tb = useTranslations("farmerDashboard.boundaryDraw");
  const ti = useTranslations("farmerIrrigation");
  const { user, isAuthenticated, isLoading } = useUserAuth();
  const locale = useLocale();
  const metadata = useAreaUnits();
  const areaUnitLabel = metadata.label;
  const preferredUnit = user?.farmer_profile?.preferred_units ?? null;
  const latestPreference = useRef(preferredUnit);
  useEffect(() => {
    latestPreference.current = preferredUnit;
  }, [preferredUnit]);
  const router = useRouter();
  const pathname = usePathname();
  const route = resolveAccountRoute(pathname);
  const [panelHidden, setPanelHidden] = useState(false);
  // Published by the Irrigation Manager while its page is open.
  const [irrigationModel, setIrrigationModel] =
    useState<IrrigationMapModel | null>(null);
  const irrigationMap =
    route.activeModule === "irrigation" ? irrigationModel : null;
  const [irrigationEditor, setIrrigationEditor] = useState<
    (IrrigationEditorRequest & { id: number }) | null
  >(null);
  const irrigationEditorId = useRef(0);
  // Irrigation layer toggles: a per-farmer preference kept in this browser.
  const [irrigationLayerState, setIrrigationLayerState] = useState<{
    ownerId: number | null;
    layers: IrrigationLayers;
  }>({ ownerId: null, layers: defaultIrrigationLayers });
  const irrigationLayers =
    irrigationLayerState.ownerId === (user?.id ?? null)
      ? irrigationLayerState.layers
      : defaultIrrigationLayers;
  const latestIrrigationLayers = useRef(irrigationLayers);
  useEffect(() => {
    latestIrrigationLayers.current = irrigationLayers;
  });
  const setIrrigationLayers = useCallback(
    (layers: IrrigationLayers) => {
      saveIrrigationLayers(user?.id, layers);
      setIrrigationLayerState({ ownerId: user?.id ?? null, layers });
    },
    [user?.id],
  );
  // Selecting or saving a farm brings back the Farm Boundaries layer.
  const showFarmLayer = useCallback(() => {
    const layers = latestIrrigationLayers.current;
    if (!layers.farms) setIrrigationLayers({ ...layers, farms: true });
  }, [setIrrigationLayers]);
  // Every mapped asset, shown on each page's map like farms and crops. The
  // Irrigation Manager shows its own filtered assets instead.
  const [irrigationAssets, setIrrigationAssets] = useState<{
    ownerId: number | null;
    features: readonly IrrigationMapFeature[];
    status: "loading" | "ready" | "error";
  }>({ ownerId: null, features: noIrrigationAssets, status: "loading" });
  const ownIrrigationAssets = irrigationAssets.ownerId === (user?.id ?? null);
  const dashboardAssets = ownIrrigationAssets
    ? irrigationAssets.features
    : noIrrigationAssets;
  const [irrigationRevision, setIrrigationRevision] = useState(0);
  const refreshIrrigation = useCallback(
    () => setIrrigationRevision((value) => value + 1),
    [],
  );
  // Only explicit Details/Edit actions navigate away from the map infobox.
  const [irrigationRequest, setIrrigationRequest] = useState<{
    id: string;
    action: "details" | "edit";
  } | null>(null);
  const [irrigationPopup, setIrrigationPopup] = useState<{
    id: string;
    ownerId: number;
    pathname: string;
  } | null>(null);
  const [irrigationPopupRevision, setIrrigationPopupRevision] = useState(0);
  const [irrigationPopupResult, setIrrigationPopupResult] = useState<{
    id: string;
    ownerId: number;
    locale: string;
    asset: IrrigationAsset | null;
    options: IrrigationOptions | null;
    status: "ready" | "error";
  } | null>(null);
  const irrigationPopupId =
    irrigationPopup &&
    irrigationPopup.ownerId === user?.id &&
    irrigationPopup.pathname === pathname &&
    route.activeModule !== "irrigation" &&
    dashboardAssets.some((feature) => feature.id === irrigationPopup?.id)
      ? irrigationPopup.id
      : null;
  const popupDetails =
    irrigationPopupResult?.id === irrigationPopupId &&
    irrigationPopupResult?.ownerId === user?.id &&
    irrigationPopupResult?.locale === locale
      ? irrigationPopupResult
      : null;
  const clearIrrigationRequest = useCallback(
    () => setIrrigationRequest(null),
    [],
  );
  // The map gets the whole screen while a location is edited.
  const panelVisible =
    route.mode === "panel" && !panelHidden && !irrigationEditor;
  const mapVisible = route.mode !== "full-page";
  const navigation = useRef({ pathname: accountPathname(pathname), router });
  const pendingFarmFocus = useRef<DashboardFarm | null>(null);
  const restoredUserId = useRef<number | undefined | null>(null);
  // Keep the first server/client render identical and allow route children to render.
  const [browserState, updateBrowserState] = useReducer(
    (current: BrowserState, update: Partial<BrowserState>): BrowserState => ({
      ...current,
      ...update,
    }),
    { ready: false, snapshot: null, viewport: { height: 0, width: 0 } },
  );
  const { snapshot, viewport } = browserState;
  const [state, dispatch] = useReducer(dashboardReducer, initialDashboardState);
  const [mapReady, setMapReady] = useState(false);
  const map = useRef<DashboardMapHandle>(null);
  const [sidebar, setSidebar] = useState<HTMLDivElement | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(0);
  const sidebarRef = useCallback((panel: HTMLDivElement | null) => {
    setSidebar(panel);
    setSidebarWidth(0);
  }, []);
  const [workspaceState, setWorkspace] = useState<{
    ownerId: number | null;
    farms: Farm[];
    summary: FarmSummary | null;
    satellitePreviews?: FarmSatelliteSources;
    status: "loading" | "ready" | "error";
    summaryUnit: string | null;
    summaryError: boolean;
  }>(emptyWorkspace);
  const workspace =
    workspaceState.ownerId === user?.id ? workspaceState : emptyWorkspace;
  const [revision, setRevision] = useState(0);
  const [summaryAttempt, setSummaryAttempt] = useState(0);
  const refreshSummary = useCallback(
    () => setSummaryAttempt((value) => value + 1),
    [],
  );
  const [farmDialog, setFarmDialog] = useState<{
    farm?: Farm;
    boundary?: BoundaryDraft;
    fromDraft?: boolean;
    startStep?: number;
  } | null>(null);
  const [farmDetails, setFarmDetails] = useState<{ id: number } | null>(null);
  const openFarmDetails = useCallback(
    (id: number) => setFarmDetails({ id }),
    [],
  );
  const draw = useBoundaryDraw(user?.id);
  const drawActive = draw.mode !== "idle";
  const [confirmClear, setConfirmClear] = useState(false);
  const panelCollapsedForDraw = useRef(false);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const openFarm = useCallback(
    (farm?: Farm, options: { step?: number } = {}) =>
      setFarmDialog({ farm, startStep: options.step }),
    [],
  );
  const [cropRevision, setCropRevision] = useState(0);
  const refreshCrops = useCallback(
    () => setCropRevision((value) => value + 1),
    [],
  );
  const [cropMap, setCropMap] = useState<{
    ownerId: number | null;
    records: CropMapRecord[];
    status: "loading" | "ready" | "error";
  }>({ ownerId: null, records: [], status: "loading" });
  const [selectedCrop, setSelectedCrop] = useState<CropMapRecord | null>(null);
  const [cropDialog, setCropDialog] = useState<{
    id?: number;
    farmId?: number;
    startStep?: number;
  } | null>(null);
  const [cropDetails, setCropDetails] = useState<{ id: number } | null>(null);
  const [cropTimeline, setCropTimeline] = useState<{
    id: number;
    generate?: boolean;
  } | null>(null);
  const showCropTimeline = useCallback(
    (id: number, options: { generate?: boolean } = {}) =>
      setCropTimeline({ id, generate: options.generate }),
    [],
  );
  const [cropDelete, setCropDelete] = useState<{
    id: number;
    name: string;
    status: CropStatus;
  } | null>(null);
  const openCrop = useCallback(
    (options: { id?: number; farmId?: number; startStep?: number } = {}) =>
      setCropDialog(options),
    [],
  );
  const showCropDetails = useCallback(
    (id: number) => setCropDetails({ id }),
    [],
  );
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    startTransition(async () => {
      const result = await getCropMap();
      if (!active) return;
      setCropMap((current) =>
        result.success && result.data
          ? { ownerId: user.id, records: result.data, status: "ready" }
          : {
              ownerId: user.id,
              records: current.ownerId === user.id ? current.records : [],
              status: "error",
            },
      );
      if (result.success && result.data)
        setSelectedCrop((current) =>
          current && current.status === "active"
            ? (result.data!.find((crop) => crop.id === current.id) ?? null)
            : current,
        );
    });
    return () => {
      active = false;
    };
  }, [user?.id, cropRevision, revision, locale]);
  useEffect(() => {
    if (!user?.id) return;
    const ownerId = user.id;
    let active = true;
    startTransition(async () => {
      const result = await getIrrigationWorkspace({}, ["map"]).catch(
        () => null,
      );
      if (!active) return;
      const collection = result?.map;
      setIrrigationAssets((current) =>
        collection?.success && collection.data
          ? { ownerId, features: collection.data.features, status: "ready" }
          : {
              ownerId,
              // A failed reload keeps the assets already on the map.
              features:
                current.ownerId === ownerId
                  ? current.features
                  : noIrrigationAssets,
              status: "error",
            },
      );
    });
    return () => {
      active = false;
    };
  }, [user?.id, irrigationRevision, locale]);
  useEffect(() => {
    if (!irrigationPopupId || !user?.id) return;
    const id = irrigationPopupId;
    const ownerId = user.id;
    let active = true;
    startTransition(async () => {
      const [result, workspace] = await Promise.all([
        getIrrigationAsset(id).catch(() => null),
        getIrrigationWorkspace({}, ["options"]).catch(() => null),
      ]);
      if (!active) return;
      setIrrigationPopupResult({
        id,
        ownerId,
        locale,
        asset: result?.success ? (result.data ?? null) : null,
        options: workspace?.options?.success
          ? (workspace.options.data ?? null)
          : null,
        status: result?.success && result.data ? "ready" : "error",
      });
    });
    return () => {
      active = false;
    };
  }, [
    irrigationPopupId,
    user?.id,
    locale,
    irrigationRevision,
    irrigationPopupRevision,
  ]);
  useEffect(() => {
    startTransition(() => {
      setIrrigationPopup(null);
      setIrrigationPopupResult(null);
    });
  }, [pathname, user?.id]);
  // A tap whose navigation was overtaken by another route must not open later.
  useEffect(() => {
    if (route.activeModule !== "irrigation")
      startTransition(() => setIrrigationRequest(null));
  }, [route.activeModule]);
  useEffect(() => {
    if (!user?.id || farmState) return;
    let active = true;
    const requestedUnit = latestPreference.current;
    startTransition(async () => {
      try {
        const result = await getFarmWorkspace();
        if (active) {
          const data = result.data;
          if (result.success && data)
            setWorkspace((current) => ({
              ...data,
              ownerId: user.id,
              status: "ready",
              summaryUnit: requestedUnit,
              summaryError: false,
              ...(current.ownerId === user.id &&
              current.summaryUnit === latestPreference.current &&
              requestedUnit !== latestPreference.current
                ? {
                    summary: current.summary,
                    summaryUnit: current.summaryUnit,
                    summaryError: current.summaryError,
                  }
                : {}),
            }));
          else
            setWorkspace((current) => ({
              ...(current.ownerId === user.id ? current : emptyWorkspace),
              ownerId: user.id,
              status: "error",
            }));
        }
      } catch {
        if (active)
          setWorkspace((current) => ({
            ...(current.ownerId === user.id ? current : emptyWorkspace),
            ownerId: user.id,
            status: "error",
          }));
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id, revision, farmState]);
  useEffect(() => {
    if (
      !user?.id ||
      farmState ||
      workspace.status !== "ready" ||
      workspace.summaryUnit === preferredUnit
    )
      return;
    let active = true;
    startTransition(async () => {
      setWorkspace((current) =>
        current.ownerId === user.id && current.summaryError
          ? { ...current, summaryError: false }
          : current,
      );
      const result = await getFarmerFarmSummary().catch(() => null);
      if (!active) return;
      setWorkspace((current) =>
        current.ownerId !== user.id
          ? current
          : result?.success && result.data
            ? {
                ...current,
                summary: result.data,
                summaryUnit: preferredUnit,
                summaryError: false,
              }
            : { ...current, summaryError: true },
      );
    });
    return () => {
      active = false;
    };
  }, [
    user?.id,
    preferredUnit,
    farmState,
    workspace.status,
    workspace.summaryUnit,
    summaryAttempt,
  ]);
  const loadedFarms = useMemo<DashboardFarm[]>(
    () =>
      workspace.farms.map((farm) => ({
        id: farm.id,
        name: farm.name,
        is_active: farm.is_active,
        area: farm.area,
        area_unit: farm.area_unit,
        boundary: farm.boundary ?? null,
        location: farmLocation(farm.latitude, farm.longitude),
        locationLabel: [farm.village, farm.district?.name, farm.state?.name]
          .filter(Boolean)
          .join(", "),
        areaLabel: `${formatArea(farm.area, locale) ?? farm.area} ${areaUnitLabel(farm.area_unit)}`,
        statusLabel: tf(farm.is_active ? "active" : "inactive"),
        activeCropLabel: tf("noActiveCrop"),
      })),
    [workspace.farms, tf, locale, areaUnitLabel],
  );
  const farms = farmState
    ? farmState.status === "ready"
      ? farmState.farms
      : emptyFarms
    : loadedFarms;
  const panelHeight = panelHeightForViewport(
    state,
    viewport.height,
    viewport.width,
  );
  const visiblePanelHeight = panelVisible ? panelHeight : 0;
  const mapSpace = viewport.height - visiblePanelHeight;
  // Map actions sit 16 px above the panel button and stay clear of the zoom
  // buttons and language switch at the top right. When an open group needs
  // the zoom buttons' room, they step aside until it closes.
  const zoomFits = mapSpace >= 280;
  const fabBottom = visiblePanelHeight + (panelHidden ? 48 : 32);
  const fabMaxHeight = Math.max(
    0,
    viewport.height - fabBottom - (zoomFits ? FAB_TOP_WITH_ZOOM : FAB_TOP),
  );
  const [fabHidesZoom, setFabHidesZoom] = useState(false);
  useEffect(() => {
    if (!state.sidebarOpen || !sidebar) return;
    const panel = sidebar;
    const measure = () => setSidebarWidth(panel.getBoundingClientRect().width);
    startTransition(measure);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [state.sidebarOpen, sidebar]);

  // A route change closes an open map action group.
  useEffect(() => {
    dispatch({ type: "fab", group: null });
  }, [pathname]);
  useEffect(() => {
    navigation.current = { pathname: accountPathname(pathname), router };
    if (
      navigation.current.pathname === accountModules["farm-manager"].href &&
      pendingFarmFocus.current
    ) {
      const farm = pendingFarmFocus.current;
      pendingFarmFocus.current = null;
      requestAnimationFrame(() => map.current?.focus(farm));
    }
  }, [pathname, router]);

  useEffect(() => {
    // Strict Mode replays effects; consume each Farmer's one-shot snapshot once.
    if (restoredUserId.current !== user?.id) {
      restoredUserId.current = user?.id;
      const saved = readDashboardSnapshot(user?.id);
      dispatch({
        type: "restore",
        state: saved?.state ?? initialDashboardState,
      });
      updateBrowserState({
        ready: true,
        snapshot: saved,
        ownerId: user?.id,
        viewport: getViewport(),
      });
      try {
        sessionStorage.removeItem(snapshotKey(user?.id));
      } catch {
        /* Storage is optional. */
      }
    }
    function resize() {
      updateBrowserState({ viewport: getViewport() });
    }
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
    };
  }, [user?.id]);
  // DashboardMap reports false only when Google Maps failed to load.
  const [mapFailed, setMapFailed] = useState(false);
  const ready = useCallback((value: boolean) => {
    setMapReady(value);
    setMapFailed(!value);
  }, []);
  const openFabGroup = useCallback(
    (group: FabGroupId | null) => dispatch({ type: "fab", group }),
    [],
  );
  const navigate = useCallback((id: AccountNavigationId) => {
    setPanelHidden(false);
    dispatch({ type: "navigate" });
    const href = accountModules[id].href;
    if (navigation.current.pathname !== href)
      navigation.current.router.push(href);
  }, []);
  const selectFarm = useCallback(
    (id: number) => {
      setIrrigationPopup(null);
      setSelectedCrop(null);
      showFarmLayer();
      dispatch({ type: "select-farm", id });
      const selected = farms.find((farm) => farm.id === id);
      if (selected) {
        if (navigation.current.pathname === accountModules["farm-manager"].href)
          requestAnimationFrame(() => map.current?.focus(selected));
        else pendingFarmFocus.current = selected;
      }
      navigate("farm-manager");
    },
    [farms, navigate, showFarmLayer],
  );
  const clearFarmSelection = useCallback(() => {
    dispatch({ type: "select-farm", id: null });
  }, []);
  const selectCrop = useCallback(
    (record: CropCycle | CropMapRecord) => {
      setIrrigationPopup(null);
      const known = cropMap.records.find((crop) => crop.id === record.id);
      const selected: CropMapRecord =
        "crop_name" in record
          ? record
          : (known ?? {
              id: record.id,
              farm_id: record.farm.id,
              crop_id: record.crop.id,
              crop_name: record.crop.name,
              crop_variety_name: record.crop_variety?.name ?? null,
              crop_color: record.crop.crop_color,
              status: record.status,
              boundary: null,
              latitude: record.latitude,
              longitude: record.longitude,
              cultivated_area: record.cultivated_area,
              area_unit: record.area_unit,
            });
      setSelectedCrop(selected);
      dispatch({ type: "select-farm", id: null });
      navigate("crop-manager");
      requestAnimationFrame(() =>
        map.current?.focus({
          id: selected.id,
          name: selected.crop_name ?? "",
          is_active: true,
          boundary: selected.boundary,
          location: farmLocation(selected.latitude, selected.longitude),
        }),
      );
    },
    [cropMap.records, navigate],
  );
  const selectMapCrop = useCallback(
    (id: number) => {
      const crop = cropMap.records.find((item) => item.id === id);
      if (crop) selectCrop(crop);
    },
    [cropMap.records, selectCrop],
  );
  const selectIrrigationAsset = useCallback(
    (id: string | null) => {
      if (!id || !user?.id) {
        setIrrigationPopup(null);
        return;
      }
      setSelectedCrop(null);
      dispatch({ type: "select-farm", id: null });
      setIrrigationPopup({ id, ownerId: user.id, pathname });
    },
    [user, pathname],
  );
  const locateIrrigation = useCallback(
    (assetType: IrrigationAssetType, geometry: IrrigationGeometry) => {
      const layer = assetType === "source" ? "sources" : "pipelines";
      if (!irrigationLayers[layer])
        setIrrigationLayers({ ...irrigationLayers, [layer]: true });
      const positions = geometryPositions(geometry);
      // Wait for a view change to resize the panel, so the asset isn't behind it.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => map.current?.fit(positions)),
      );
    },
    [irrigationLayers, setIrrigationLayers],
  );
  const irrigationPopupAction = useCallback(
    (action: IrrigationMapAction, id: string) => {
      if (action === "retry") {
        setIrrigationPopupResult(null);
        setIrrigationPopupRevision((value) => value + 1);
      } else if (action === "locate") {
        const feature = dashboardAssets.find((item) => item.id === id);
        if (feature)
          locateIrrigation(feature.properties.asset_type, feature.geometry);
      } else {
        setIrrigationPopup(null);
        setIrrigationRequest({ id, action });
        navigate("irrigation");
      }
    },
    [dashboardAssets, navigate, locateIrrigation],
  );
  const dashboardIrrigation = useMemo<IrrigationMapModel>(
    () => ({
      features: dashboardAssets,
      selectedId: irrigationPopupId,
      selectedAsset: popupDetails?.asset,
      detailsStatus: popupDetails?.status ?? "loading",
      options: popupDetails?.options,
      view: "combined",
      onSelect: selectIrrigationAsset,
      onAction: irrigationPopupAction,
    }),
    [
      dashboardAssets,
      irrigationPopupId,
      popupDetails,
      selectIrrigationAsset,
      irrigationPopupAction,
    ],
  );
  const farmAction = useCallback(
    (action: FarmInfoAction, id: number) => {
      if (action === "planting-crops") openCrop({ farmId: id });
      else if (action === "historical-crops") {
        setPanelHidden(false);
        router.push(`/account/crops?tab=history&farm_id=${id}`);
      } else if (action === "edit-farm") {
        const farm = workspace.farms.find((f) => f.id === id);
        if (farm) openFarm(farm);
      } else if (action === "farm-details") openFarmDetails(id);
    },
    [openCrop, router, workspace.farms, openFarm, openFarmDetails],
  );
  const cropAction = useCallback(
    (action: CropInfoAction, id: number) => {
      const crop =
        cropMap.records.find((item) => item.id === id) ?? selectedCrop;
      if (!crop) return;
      if (action === "edit") openCrop({ id });
      else if (action === "farm") selectFarm(crop.farm_id);
      else if (action === "delete")
        setCropDelete({ id, name: crop.crop_name ?? "", status: crop.status });
      else showCropDetails(id);
    },
    [cropMap.records, selectedCrop, openCrop, selectFarm, showCropDetails],
  );
  const drawUnit = resolvePreferredAreaUnit(preferredUnit, metadata.config);
  const drawArea = fromSquareMeters(draw.area, drawUnit, metadata.config);
  const drawAreaLabel =
    draw.area === null
      ? null
      : `${formatArea(drawArea ?? draw.area, locale)} ${areaUnitLabel(drawArea === null || !drawUnit ? "sqm" : drawUnit)}`;
  function startDraw() {
    dispatch({ type: "fab", group: null });
    // Phones: the panel would cover most of the map while drawing.
    if (viewport.width < 768 && panelVisible) {
      panelCollapsedForDraw.current = true;
      setPanelHidden(true);
    }
    draw.dispatch({ type: "start" });
  }
  function leaveDraw() {
    setConfirmClear(false);
    draw.dispatch({ type: "reset" });
    if (panelCollapsedForDraw.current) {
      panelCollapsedForDraw.current = false;
      setPanelHidden(false);
    }
  }
  function openDraftFarm() {
    const boundary = draw.mode === "drawn" && pointsToBoundary(draw.points);
    if (!boundary) return;
    dispatch({ type: "fab", group: null });
    setFarmDialog({
      boundary: { boundary, boundary_source: "manual", gps_accuracy_m: null },
      fromDraft: true,
    });
  }
  function completeDraw() {
    if (draw.mode === "drawn") openDraftFarm();
    else draw.dispatch({ type: "complete" });
  }
  function undoDraw() {
    draw.dispatch({ type: "undo" });
  }
  function clearDraw() {
    if (draw.points.length >= 3) setConfirmClear(true);
    else leaveDraw();
  }
  useBoundaryDrawShortcuts(
    drawActive &&
      mapVisible &&
      !state.fabGroup &&
      !state.sidebarOpen &&
      !farmDialog &&
      !farmDetails &&
      !confirmClear,
    { complete: completeDraw, undo: undoDraw, clear: clearDraw },
  );
  function saveForLanguageChange() {
    saveDashboardSnapshot(
      user?.id,
      state,
      map.current?.getView() ?? snapshot?.view ?? null,
    );
  }

  useEffect(() => {
    if (!user?.id) return;
    const ownerId = user.id;
    startTransition(() =>
      setIrrigationLayerState({
        ownerId,
        layers: readIrrigationLayers(ownerId),
      }),
    );
  }, [user?.id]);
  // Each Irrigation Manager view has its own panel height. Leaving the module
  // restores the height other modules had.
  const irrigationView = irrigationMap?.view ?? null;
  const layout = useRef({ panelHeight: state.panelHeight, viewport });
  useEffect(() => {
    layout.current = { panelHeight: state.panelHeight, viewport };
  });
  const heightBeforeIrrigation = useRef<{ height: number | null } | null>(null);
  useEffect(() => {
    if (!irrigationView) {
      const saved = heightBeforeIrrigation.current;
      heightBeforeIrrigation.current = null;
      if (saved) dispatch({ type: "resize", height: saved.height });
      return;
    }
    heightBeforeIrrigation.current ??= { height: layout.current.panelHeight };
    if (layout.current.viewport.height)
      dispatch({
        type: "resize",
        height: irrigationPanelHeight(irrigationView, layout.current.viewport),
      });
    // A restored or newly signed-in workspace resets the height, so apply it again.
  }, [irrigationView, user?.id, browserState.ready]);
  // The editor belongs to the open Irrigation Manager.
  useEffect(() => {
    if (!irrigationMap) startTransition(() => setIrrigationEditor(null));
  }, [irrigationMap]);
  function editIrrigationLocation(request: IrrigationEditorRequest) {
    if (drawActive) {
      toast.error(ti("editor.drawActive"));
      return false;
    }
    if (!mapReady) return false;
    irrigationEditorId.current += 1;
    dispatch({ type: "fab", group: null });
    setIrrigationEditor({
      ...request,
      id: irrigationEditorId.current,
      onConfirm: (geometry) => {
        setIrrigationEditor(null);
        request.onConfirm(geometry);
      },
      onCancel: () => {
        setIrrigationEditor(null);
        request.onCancel();
      },
    });
    return true;
  }
  function fitIrrigation() {
    const positions = (irrigationMap?.features ?? dashboardAssets)
      .filter(
        (feature) =>
          irrigationLayers[
            feature.properties.asset_type === "source" ? "sources" : "pipelines"
          ],
      )
      .flatMap((feature) => geometryPositions(feature.geometry));
    if (map.current?.fit(positions)) return;
    if (
      !irrigationMap &&
      ownIrrigationAssets &&
      irrigationAssets.status === "error"
    ) {
      // The message asks the farmer to try again, so this tap reloads them.
      refreshIrrigation();
      toast.error(ti("errors.loadFailed"));
    } else toast(ti("map.noMappedAssets"));
  }

  return (
    <AccountFarmContext.Provider
      value={{
        ...workspace,
        summary:
          workspace.summaryUnit === preferredUnit ? workspace.summary : null,
        summaryStatus:
          workspace.status !== "ready"
            ? workspace.status
            : workspace.summaryUnit === preferredUnit
              ? "ready"
              : workspace.summaryError
                ? "error"
                : "loading",
        refreshSummary,
        selectedFarmId: state.selectedFarmId,
        selectFarm,
        clearFarmSelection,
        openFarm,
        openFarmDetails,
        refresh,
        revision,
        crops: {
          records: cropMap.ownerId === user?.id ? cropMap.records : [],
          status: cropMap.ownerId === user?.id ? cropMap.status : "loading",
          selectedId: selectedCrop?.id ?? null,
          revision: cropRevision,
          refresh: refreshCrops,
          select: selectCrop,
          open: openCrop,
          details: showCropDetails,
          timeline: showCropTimeline,
          remove: setCropDelete,
        },
        irrigation: {
          assets: dashboardAssets,
          refresh: refreshIrrigation,
          requestedId: irrigationRequest?.id ?? null,
          requestedAction: irrigationRequest?.action,
          clearRequest: clearIrrigationRequest,
          publish: setIrrigationModel,
          mapStatus: mapReady ? "ready" : mapFailed ? "error" : "loading",
          editing: Boolean(irrigationEditor),
          editLocation: editIrrigationLocation,
          locate: locateIrrigation,
        },
      }}
    >
      <div
        className="bg-success-50 fixed inset-0 isolate overflow-hidden text-gray-900 dark:bg-gray-950 dark:text-gray-100"
        style={{ height: viewport.height || undefined }}
      >
        <h1 className="sr-only">{t("title")}</h1>
        <div
          className={`absolute inset-0 ${mapVisible ? "" : "pointer-events-none invisible"}`}
          aria-hidden={!mapVisible}
        >
          {browserState.ready ? (
            <DashboardMap
              ref={map}
              farms={farms}
              farmerId={user?.id ?? null}
              profile={user?.farmer_profile}
              authReady={Boolean(user?.id) && isAuthenticated && !isLoading}
              farmsStatus={farmState?.status ?? workspace.status}
              viewport={viewport}
              sidebarWidth={state.sidebarOpen ? sidebarWidth : 0}
              automaticViewportBlocked={
                Boolean(farmDialog) ||
                Boolean(farmDetails) ||
                Boolean(cropDialog) ||
                Boolean(cropDetails) ||
                Boolean(cropTimeline) ||
                Boolean(cropDelete) ||
                Boolean(irrigationEditor) ||
                !mapVisible ||
                (state.sidebarOpen && sidebarWidth === 0)
              }
              selectedFarmId={state.selectedFarmId}
              crops={cropMap.ownerId === user?.id ? cropMap.records : undefined}
              selectedCrop={cropMap.ownerId === user?.id ? selectedCrop : null}
              onSelectCrop={selectMapCrop}
              onCropAction={cropAction}
              onFarmAction={farmAction}
              mapType={state.mapType}
              initialView={
                browserState.ownerId === user?.id
                  ? (snapshot?.view ?? undefined)
                  : undefined
              }
              onSelect={selectFarm}
              onReady={ready}
              bottomPadding={visiblePanelHeight}
              boundaryDraw={
                draw.mode === "idle"
                  ? undefined
                  : {
                      mode: draw.mode,
                      points: draw.points,
                      label: tb("draftLabel", { area: drawAreaLabel ?? "" }),
                      onAdd: (point) => draw.dispatch({ type: "add", point }),
                      onComplete: completeDraw,
                      onOpen: openDraftFarm,
                    }
              }
              irrigation={{
                model: irrigationMap ?? dashboardIrrigation,
                layers: irrigationLayers,
                // The editor belongs to the open Irrigation Manager.
                editor: irrigationMap ? irrigationEditor : null,
              }}
            />
          ) : (
            <div
              role="status"
              className="text-success-900 dark:text-success-300 flex h-full items-center justify-center"
            >
              {t("loading")}
            </div>
          )}
        </div>
        {route.mode === "full-page" && (
          <main className="absolute inset-0 z-20 overflow-y-auto bg-gray-50 px-5 pt-24 pb-8 dark:bg-gray-950">
            {children}
          </main>
        )}
        {route.mode === "map" && children}
        {(!mapVisible || mapSpace >= 120) && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-20"
            style={{ marginTop: "env(safe-area-inset-top)" }}
          >
            <button
              type="button"
              onClick={() => dispatch({ type: "sidebar", open: true })}
              aria-label={t("openSidebar")}
              aria-haspopup="dialog"
              aria-expanded={state.sidebarOpen}
              className="text-success-800 shadow-theme-lg hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-400 pointer-events-auto absolute start-4 top-5 flex size-8 shrink-0 items-center justify-center rounded-full bg-white/95 p-0 leading-none focus-visible:outline-2 focus-visible:outline-offset-2 sm:start-6 dark:bg-gray-900"
            >
              <MenuIcon aria-hidden="true" className="block size-4 shrink-0" />
            </button>
            <div className="pointer-events-auto">
              <Suspense fallback={null}>
                <AccountLanguageSwitcher
                  compact
                  onBeforeChange={saveForLanguageChange}
                />
              </Suspense>
            </div>
          </div>
        )}
        {mapVisible && drawActive && (
          <BoundaryDrawHint
            mode={draw.mode}
            count={draw.points.length}
            areaLabel={drawAreaLabel}
            error={draw.error}
          />
        )}
        {mapVisible && zoomFits && !fabHidesZoom && (
          <div
            role="group"
            aria-label={t("map.zoomControls")}
            className="text-success-800 shadow-theme-lg dark:text-success-400 absolute end-5 top-20 z-20 divide-y divide-gray-100 overflow-hidden rounded-2xl bg-white/95 sm:end-7 dark:divide-gray-700 dark:bg-gray-900"
          >
            <button
              type="button"
              disabled={!mapReady}
              onClick={() => map.current?.zoom(1)}
              aria-label={t("map.zoomIn")}
              className="hover:bg-success-50 focus-visible:outline-success-600 flex size-8 shrink-0 items-center justify-center p-0 leading-none focus-visible:outline-2 disabled:opacity-40 dark:hover:bg-gray-800"
            >
              <PlusIcon aria-hidden="true" className="block size-4 shrink-0" />
            </button>
            <button
              type="button"
              disabled={!mapReady}
              onClick={() => map.current?.zoom(-1)}
              aria-label={t("map.zoomOut")}
              className="hover:bg-success-50 focus-visible:outline-success-600 flex size-8 shrink-0 items-center justify-center p-0 leading-none focus-visible:outline-2 disabled:opacity-40 dark:hover:bg-gray-800"
            >
              <MinusIcon aria-hidden="true" className="block size-4 shrink-0" />
            </button>
          </div>
        )}
        {mapVisible && !irrigationEditor && (
          <AccountFloatingActions
            group={state.fabGroup}
            mapType={state.mapType}
            mapReady={mapReady}
            availableHeight={mapSpace}
            maxHeight={fabMaxHeight}
            zoomRoom={zoomFits ? FAB_TOP_WITH_ZOOM - FAB_TOP : 0}
            onZoomHidden={setFabHidesZoom}
            compact={viewport.width < 640}
            bottom={fabBottom}
            onGroup={openFabGroup}
            onAddFarm={() => {
              navigate("farm-manager");
              openFarm();
            }}
            onDrawFarm={drawActive ? completeDraw : startDraw}
            drawMode={draw.mode}
            canCompleteDraw={draw.mode === "drawn" || draw.points.length >= 3}
            drawToolbar={
              drawActive ? (
                <BoundaryDrawToolbar
                  mode={draw.mode}
                  count={draw.points.length}
                  onUndo={undoDraw}
                  onClear={clearDraw}
                  onComplete={completeDraw}
                />
              ) : undefined
            }
            onMapType={(mapType) => dispatch({ type: "map-type", mapType })}
            onLocate={() => map.current?.locate()}
            onFit={() => map.current?.fitAll()}
            onReset={() => {
              dispatch({
                type: "map-type",
                mapType: initialDashboardState.mapType,
              });
              map.current?.resetLayers();
              setIrrigationLayers(defaultIrrigationLayers);
              toast(t("actions.layersReset"));
            }}
            irrigation={{
              layers: irrigationLayers,
              onToggleLayer: (layer) =>
                setIrrigationLayers({
                  ...irrigationLayers,
                  [layer]: !irrigationLayers[layer],
                }),
              onFit: fitIrrigation,
            }}
          />
        )}
        {route.mode === "panel" && (
          <AccountBottomPanel
            height={panelHeight}
            maximum={viewport.height}
            collapsed={!panelVisible}
            toggleHidden={Boolean(irrigationEditor)}
            onResize={(height) => dispatch({ type: "resize", height })}
            onToggle={() => setPanelHidden((hidden) => !hidden)}
          >
            {children}
          </AccountBottomPanel>
        )}
        <AccountSidebar
          panelRef={sidebarRef}
          open={state.sidebarOpen}
          activeModule={route.activeModule}
          onClose={() => dispatch({ type: "sidebar", open: false })}
          onNavigate={navigate}
        />
        {farmDialog && (
          <AddFarmDialog
            profile={user?.farmer_profile ?? null}
            farm={farmDialog.farm}
            initialBoundary={farmDialog.boundary}
            startStep={farmDialog.startStep}
            onClose={() => setFarmDialog(null)}
            onSaved={(farm) => {
              if (farmDialog.fromDraft) leaveDraw();
              setFarmDialog(null);
              setWorkspace((current) => ({
                ...current,
                satellitePreviews: current.satellitePreviews
                  ? {
                      ...current.satellitePreviews,
                      [farm.id]: { normal: null, selected: null },
                    }
                  : undefined,
                farms: [
                  ...current.farms.filter((item) => item.id !== farm.id),
                  farm,
                ],
              }));
              dispatch({ type: "select-farm", id: farm.id });
              showFarmLayer();
              refresh();
              navigate("farm-manager");
              const selected: DashboardFarm = {
                id: farm.id,
                name: farm.name,
                is_active: farm.is_active,
                area: farm.area,
                area_unit: farm.area_unit,
                boundary: farm.boundary ?? null,
                location: farmLocation(farm.latitude, farm.longitude),
              };
              requestAnimationFrame(() => map.current?.focus(selected));
            }}
          />
        )}
        {farmDetails && (
          <FarmDetailsDialog
            key={farmDetails.id}
            id={farmDetails.id}
            onClose={() => setFarmDetails(null)}
          />
        )}
        {confirmClear && (
          <BoundaryConfirmDialog
            title={tf("discardBoundaryTitle")}
            description={tf("discardBoundaryDescription")}
            onConfirm={leaveDraw}
            onClose={() => setConfirmClear(false)}
          />
        )}
        {cropDialog && (
          <CropWizardDialog
            {...cropDialog}
            onClose={() => setCropDialog(null)}
            onChanged={refreshCrops}
            onSaved={(crop: CropDetail) => {
              setCropDialog(null);
              refresh();
              const record: CropMapRecord = {
                id: crop.id,
                farm_id: crop.farm.id,
                crop_id: crop.crop.id,
                crop_name: crop.crop.name,
                crop_variety_name: crop.crop_variety?.name ?? null,
                crop_color: crop.crop.crop_color,
                status: crop.status,
                boundary: crop.boundary_details.boundary,
                latitude: crop.latitude,
                longitude: crop.longitude,
                cultivated_area: crop.cultivated_area,
                area_unit: crop.area_unit,
              };
              setCropMap((current) => ({
                ...current,
                records: [
                  ...current.records.filter((item) => item.id !== record.id),
                  record,
                ],
              }));
              selectCrop(record);
            }}
            onGenerateTimeline={(id) =>
              showCropTimeline(id, { generate: true })
            }
          />
        )}
        {cropTimeline && (
          <CropTimelineDialog
            key={`${cropTimeline.id}-${cropTimeline.generate ? "generate" : "view"}`}
            id={cropTimeline.id}
            generate={cropTimeline.generate}
            onClose={() => setCropTimeline(null)}
            onGenerated={refreshCrops}
          />
        )}
        {cropDetails && (
          <CropDetailsDialog
            {...cropDetails}
            onClose={() => setCropDetails(null)}
            onEdit={(startStep) => {
              const id = cropDetails.id;
              setCropDetails(null);
              openCrop({ id, startStep });
            }}
          />
        )}
        {cropDelete && (
          <CropDeleteConfirm
            crop={cropDelete}
            onClose={() => setCropDelete(null)}
            onRemoved={() => {
              if (selectedCrop?.id === cropDelete.id) setSelectedCrop(null);
              setCropDelete(null);
              refreshCrops();
              refresh();
            }}
          />
        )}
      </div>
    </AccountFarmContext.Provider>
  );
}
