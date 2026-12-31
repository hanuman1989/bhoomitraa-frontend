"use client";
import {
  useEffect,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  startTransition,
  type ComponentProps,
  type Ref,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import FarmInfoOverlay from "@/components/common/maps/FarmInfoOverlay";
import CropInfoWindow, {
  type CropInfoAction,
} from "@/components/common/maps/CropInfoWindow";
import type { FarmInfoAction } from "@/components/common/maps/FarmInfoWindow";
import type { CropMapRecord } from "@/types/account/farmCrop";
import { LocationPinIcon } from "@/icons";
import {
  DEFAULT_FARM_COLOR,
  farmMapColor,
} from "@/components/common/maps/farmMapStyle";
import { DEFAULT_MAP_VIEW } from "./dashboardState";
import {
  farmAnchor,
  farmFeature,
  farmPositions,
  farmLocation,
  isFarmGeometry,
  isMapPosition,
} from "./farmGeometry";
import {
  cancelViewportAdjustment,
  centerMapPosition,
  fitMapPositions,
  profileLocationQueries,
  resolveProfileViewport,
  viewportPadding,
  type MapViewport,
} from "./mapViewport";
import type { FarmerProfile } from "@/lib/userAuth/types";
import BoundaryDrawLayer from "./boundaryDraw/BoundaryDrawLayer";
import IrrigationMapLayer from "../irrigation/_components/IrrigationMapLayer";
import IrrigationLocationEditor from "../irrigation/_components/IrrigationLocationEditor";
import IrrigationInfoWindow from "../irrigation/_components/IrrigationInfoWindow";
import {
  geometryAnchor,
  type IrrigationEditorRequest,
  type IrrigationLayers,
  type IrrigationMapModel,
} from "../irrigation/_components/irrigationMap";
import {
  loadGoogleMaps,
  type MapsSDK,
  type MapsData,
  type MapsInstance,
} from "./googleMaps";
import type {
  DashboardFarm,
  DashboardMapHandle,
  MapPosition,
  MapType,
  MapView,
  FarmDataState,
} from "./dashboardTypes";

interface Props {
  ref?: Ref<DashboardMapHandle>;
  farms: readonly DashboardFarm[];
  farmerId: number | null;
  profile?: FarmerProfile | null;
  authReady: boolean;
  farmsStatus: FarmDataState["status"];
  viewport: { width: number; height: number };
  sidebarWidth?: number;
  automaticViewportBlocked?: boolean;
  selectedFarmId: number | null;
  mapType: MapType;
  initialView?: MapView;
  onSelect: (id: number) => void;
  onReady: (ready: boolean) => void;
  bottomPadding?: number;
  crops?: CropMapRecord[];
  selectedCrop?: CropMapRecord | null;
  onSelectCrop?: (id: number) => void;
  onCropAction?: (action: CropInfoAction, id: number) => void;
  onFarmAction?: (action: FarmInfoAction, id: number) => void;
  /** Dashboard boundary drawing; existing parcels become non-interactive. */
  boundaryDraw?: Omit<ComponentProps<typeof BoundaryDrawLayer>, "sdk" | "map">;
  /** Irrigation assets and layer toggles, on every page. While a location is edited, parcels become non-interactive. */
  irrigation?: {
    model: IrrigationMapModel;
    layers: IrrigationLayers;
    editor: (IrrigationEditorRequest & { id: number }) | null;
  };
}
interface Resources {
  sdk: MapsSDK;
  map: MapsInstance;
  farms: MapsData;
  crops: MapsData;
  location: MapsData;
  cropPins: MapsData;
}
// public/images/seedling-icon.png (1023×873) drawn at 40×34 px; the stem tip
// sits on the crop centre (or its saved location when it has no boundary),
// the same point the crop popup uses.
const CROP_PIN = {
  url: "/images/seedling-icon.png",
  width: 40,
  height: 34,
  anchorX: 19,
  anchorY: 34,
};

export default function DashboardMap({
  ref,
  farms,
  farmerId,
  profile,
  authReady,
  farmsStatus,
  viewport,
  sidebarWidth = 0,
  automaticViewportBlocked = false,
  selectedFarmId,
  mapType,
  initialView,
  onSelect,
  onReady,
  bottomPadding = 0,
  crops,
  selectedCrop = null,
  onSelectCrop,
  onCropAction,
  onFarmAction,
  boundaryDraw,
  irrigation,
}: Props) {
  const t = useTranslations("farmerDashboard.map");
  const locale = useLocale();
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const element = useRef<HTMLDivElement>(null);
  const resources = useRef<Resources | null>(null);
  const initial = useRef({
    locale,
    view: initialView ?? DEFAULT_MAP_VIEW,
    mapType,
    farmerId,
    restored: Boolean(initialView),
  });
  const locating = useRef(false);
  const lifecycle = useRef({
    owner: farmerId,
    framed: Boolean(initialView),
    manual: Boolean(initialView),
    profile: "",
  });
  const request = useRef(0);
  const positions = useMemo(() => farms.flatMap(farmPositions), [farms]);
  const village = profile?.village ?? null;
  const districtName = profile?.district?.name ?? null;
  const stateName = profile?.state?.name ?? null;
  const pincode = profile?.pincode ?? null;
  const queries = useMemo(
    () =>
      profileLocationQueries({
        village,
        pincode,
        district: { name: districtName },
        state: { name: stateName },
      }),
    [village, districtName, stateName, pincode],
  );
  const profileKey = JSON.stringify([
    profile?.state_id ?? null,
    profile?.district_id ?? null,
    queries,
  ]);
  const view = useRef({
    panelHeight: bottomPadding,
    viewport: { ...viewport, sidebarWidth, rtl: false } as MapViewport,
    blocked: automaticViewportBlocked,
    owner: farmerId,
    authReady,
    farmsStatus,
    profileKey,
    hasFarms: positions.length > 0,
  });
  const alive = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<
    "loading" | "ready" | "error" | "missing"
  >(apiKey ? "loading" : "missing");
  const [generation, setGeneration] = useState<Resources | null>(null);
  const [popupDismissed, setPopupDismissed] = useState(false);
  const [popupRequest, setPopupRequest] = useState(0);
  const irrigationEditor = irrigation?.editor ?? null;
  const drawing = Boolean(boundaryDraw) || Boolean(irrigationEditor);
  const farmsVisible = irrigation?.layers.farms ?? true;
  // An irrigation selection replaces the farm and crop popups.
  const irrigationSelection = irrigation?.model.selectedId ?? null;
  const irrigationFeature = irrigationSelection
    ? (irrigation?.model.features.find(
        (feature) => feature.id === irrigationSelection,
      ) ?? null)
    : null;
  const irrigationAnchor = irrigationFeature
    ? geometryAnchor(irrigationFeature.geometry)
    : null;
  const irrigationPopup = Boolean(
    irrigation &&
    irrigationFeature &&
    irrigationAnchor &&
    irrigation.model.popupOpen !== false &&
    !drawing &&
    irrigation.layers[
      irrigationFeature.properties.asset_type === "source"
        ? "sources"
        : "pipelines"
    ],
  );
  const selectedFarm =
    farms.find((farm) => farm.id === selectedFarmId && farm.is_active) ?? null;
  const cropAnchor = selectedCrop
    ? farmAnchor({
        id: selectedCrop.id,
        name: selectedCrop.crop_name ?? "",
        is_active: true,
        boundary: selectedCrop.boundary,
        location: farmLocation(selectedCrop.latitude, selectedCrop.longitude),
      })
    : null;
  const anchor = useMemo(
    () => (selectedFarm ? farmAnchor(selectedFarm) : null),
    [selectedFarm],
  );
  useEffect(() => {
    startTransition(() => setPopupDismissed(false));
  }, [selectedFarmId, selectedCrop?.id, farmerId]);
  const closePopup = useCallback(() => setPopupDismissed(true), []);
  // Farm Details opens a dialog, so the infobox closes first.
  const farmPopupAction = useCallback(
    (action: FarmInfoAction, id: number) => {
      if (action === "farm-details") closePopup();
      onFarmAction?.(action, id);
    },
    [closePopup, onFarmAction],
  );
  function reopenPopup() {
    setPopupDismissed(false);
    setPopupRequest((value) => value + 1);
  }
  useEffect(() => {
    view.current = {
      panelHeight: bottomPadding,
      viewport: {
        ...viewport,
        sidebarWidth,
        rtl: document.documentElement.dir === "rtl",
      },
      blocked: automaticViewportBlocked,
      owner: farmerId,
      authReady,
      farmsStatus,
      profileKey,
      hasFarms: positions.length > 0,
    };
  }, [
    bottomPadding,
    viewport,
    sidebarWidth,
    automaticViewportBlocked,
    farmerId,
    authReady,
    farmsStatus,
    profileKey,
    positions,
  ]);

  useEffect(() => {
    if (!apiKey) return;
    let disposed = false;
    alive.current = true;
    async function initialize() {
      try {
        const sdk = await loadGoogleMaps(apiKey!, initial.current.locale);
        if (disposed || !element.current) return;
        const map = new sdk.Map(element.current, {
          center: initial.current.view.center,
          zoom: initial.current.view.zoom,
          mapTypeId: initial.current.mapType,
          disableDefaultUI: true,
          gestureHandling: "greedy",
          clickableIcons: false,
          keyboardShortcuts: true,
        });
        resources.current = {
          sdk,
          map,
          farms: new sdk.Data({ map }),
          location: new sdk.Data({ map }),
          crops: new sdk.Data({ map }),
          cropPins: new sdk.Data({ map }),
        };
        lifecycle.current = {
          owner: initial.current.farmerId,
          framed: initial.current.restored,
          manual: initial.current.restored,
          profile: "",
        };
        setStatus("ready");
        setGeneration(resources.current);
        onReady(true);
      } catch {
        if (!disposed) {
          setStatus("error");
          onReady(false);
        }
      }
    }
    function authenticationError() {
      if (!disposed) {
        setStatus("error");
        onReady(false);
      }
    }
    window.addEventListener("krishi-maps-auth-error", authenticationError);
    void initialize();
    return () => {
      disposed = true;
      alive.current = false;
      window.removeEventListener("krishi-maps-auth-error", authenticationError);
      const current = resources.current;
      if (current) {
        cancelViewportAdjustment(current.map);
        current.farms.setMap(null);
        current.crops.setMap(null);
        current.location.setMap(null);
        current.cropPins.setMap(null);
        current.sdk.event.clearInstanceListeners(current.farms);
        current.sdk.event.clearInstanceListeners(current.crops);
        current.sdk.event.clearInstanceListeners(current.location);
        current.sdk.event.clearInstanceListeners(current.cropPins);
        current.sdk.event.clearInstanceListeners(current.map);
      }
      resources.current = null;
    };
  }, [apiKey, attempt, onReady]);

  useEffect(() => {
    resources.current?.map.setMapTypeId(mapType);
  }, [mapType, generation]);

  useEffect(() => {
    const current = resources.current;
    if (!current) return;
    current.farms.forEach((feature) => current.farms.remove(feature));
    const features = farms
      .map(farmFeature)
      .filter((feature): feature is object => feature !== null);
    if (features.length)
      current.farms.addGeoJson({ type: "FeatureCollection", features });
    const listener = current.farms.addListener("click", ({ feature }) => {
      const id = feature.getId();
      const farm = farms.find((record) => String(record.id) === String(id));
      if (farm?.is_active && !view.current.blocked) {
        reopenPopup();
        onSelect(farm.id);
      }
    });
    const inactiveMouseOver = current.farms.addListener(
      "mouseover",
      ({ feature }) => {
        if (feature.getProperty("is_active") === false)
          current.map.setOptions({ draggableCursor: "not-allowed" });
      },
    );
    const inactiveMouseOut = current.farms.addListener(
      "mouseout",
      ({ feature }) => {
        if (feature.getProperty("is_active") === false)
          current.map.setOptions({ draggableCursor: null });
      },
    );
    return () => {
      listener.remove();
      inactiveMouseOver.remove();
      inactiveMouseOut.remove();
      current.map.setOptions({ draggableCursor: null });
    };
  }, [farms, generation, onSelect]);
  useEffect(() => {
    const current = resources.current;
    if (!current) return;
    current.crops.forEach((feature) => current.crops.remove(feature));
    // Polygons only: every active crop, with or without a boundary, is marked
    // by its seedling pin instead of Google's default marker.
    const features = (crops ?? [])
      .filter(
        (crop) => crop.status === "active" && isFarmGeometry(crop.boundary),
      )
      .map((crop) =>
        farmFeature({
          id: crop.id,
          name: crop.crop_name ?? "",
          is_active: true,
          boundary: crop.boundary,
          location: farmLocation(crop.latitude, crop.longitude),
        }),
      )
      .filter((feature): feature is object => feature !== null);
    if (features.length)
      current.crops.addGeoJson({ type: "FeatureCollection", features });
    current.crops.setStyle((feature) => {
      const id = Number(feature.getId());
      const record = crops?.find((crop) => crop.id === id);
      const selected = id === selectedCrop?.id;
      return {
        fillColor: record?.crop_color || farmMapColor(id + 1),
        fillOpacity: drawing ? 0.12 : selected ? 0.6 : 0.35,
        strokeColor: selected
          ? "#ffffff"
          : record?.crop_color || farmMapColor(id + 1),
        ...(drawing ? { strokeOpacity: 0.5 } : {}),
        strokeWeight: selected ? 5 : 3,
        zIndex: selected ? 20 : 10,
        clickable: !drawing,
        editable: false,
        draggable: false,
        title: record?.crop_name ?? "",
      };
    });
    const listener = current.crops.addListener("click", ({ feature }) => {
      if (!view.current.blocked) {
        reopenPopup();
        onSelectCrop?.(Number(feature.getId()));
      }
    });
    return () => listener.remove();
  }, [crops, generation, selectedCrop?.id, onSelectCrop, drawing]);
  useEffect(() => {
    const current = resources.current;
    if (!current) return;
    const pins = current.cropPins;
    pins.forEach((feature) => pins.remove(feature));
    const features = (crops ?? []).flatMap((crop) => {
      if (crop.status !== "active") return [];
      const center = farmAnchor({
        id: crop.id,
        name: crop.crop_name ?? "",
        is_active: true,
        boundary: crop.boundary,
        location: farmLocation(crop.latitude, crop.longitude),
      });
      return center
        ? [
            {
              type: "Feature",
              id: crop.id,
              properties: { name: crop.crop_name ?? "" },
              geometry: {
                type: "Point",
                coordinates: [center.lng, center.lat],
              },
            },
          ]
        : [];
    });
    if (features.length)
      pins.addGeoJson({ type: "FeatureCollection", features });
    pins.setStyle((feature) => {
      const name = feature.getProperty("name");
      return {
        clickable: !drawing,
        zIndex: 30,
        title: typeof name === "string" ? name : undefined,
        icon: {
          url: CROP_PIN.url,
          scaledSize: new current.sdk.Size(CROP_PIN.width, CROP_PIN.height),
          anchor: new current.sdk.Point(CROP_PIN.anchorX, CROP_PIN.anchorY),
        },
      };
    });
    const listener = pins.addListener("click", ({ feature }) => {
      if (!view.current.blocked) {
        reopenPopup();
        onSelectCrop?.(Number(feature.getId()));
      }
    });
    return () => listener.remove();
  }, [crops, generation, onSelectCrop, drawing]);

  function stopAutomaticViewport() {
    lifecycle.current.manual = true;
    lifecycle.current.framed = true;
    request.current++;
    if (resources.current) cancelViewportAdjustment(resources.current.map);
  }
  const applyProfileViewport = useCallback(
    (
      current: Resources,
      result: NonNullable<Awaited<ReturnType<typeof resolveProfileViewport>>>,
    ) => {
      const settings = view.current;
      const padding = viewportPadding(settings.panelHeight, settings.viewport);
      if (!padding || settings.blocked) return false;
      return centerMapPosition(
        current.map,
        result.position,
        result.zoom,
        settings.panelHeight,
        settings.viewport,
      );
    },
    [],
  );
  useEffect(() => {
    const current = resources.current;
    if (!current) return;
    if (lifecycle.current.owner !== farmerId) {
      lifecycle.current = {
        owner: farmerId,
        framed: false,
        manual: false,
        profile: "",
      };
      request.current++;
      cancelViewportAdjustment(current.map);
      current.map.panTo(DEFAULT_MAP_VIEW.center);
      current.map.setZoom(DEFAULT_MAP_VIEW.zoom);
    }
    const life = lifecycle.current;
    if (automaticViewportBlocked) cancelViewportAdjustment(current.map);
    if (life.profile !== profileKey) {
      life.profile = profileKey;
      request.current++;
      if (!life.manual && !positions.length) life.framed = false;
    }
    if (
      !authReady ||
      status !== "ready" ||
      farmerId === null ||
      farmsStatus !== "ready" ||
      automaticViewportBlocked ||
      !viewportPadding(bottomPadding, view.current.viewport) ||
      life.manual ||
      life.framed
    )
      return;
    if (positions.length) {
      life.framed = fitMapPositions(
        current.sdk,
        current.map,
        positions,
        bottomPadding,
        view.current.viewport,
      );
      return;
    }
    if (!queries.length) {
      life.framed = true;
      return;
    }
    let active = true;
    const id = request.current;
    const isCurrent = () =>
      active &&
      request.current === id &&
      resources.current === current &&
      view.current.owner === farmerId &&
      view.current.authReady &&
      view.current.farmsStatus === "ready" &&
      !view.current.hasFarms &&
      !view.current.blocked;
    void resolveProfileViewport(current.sdk, queries, isCurrent).then(
      (result) => {
        if (isCurrent())
          life.framed = result ? applyProfileViewport(current, result) : true;
      },
    );
    return () => {
      active = false;
    };
  }, [
    farmerId,
    authReady,
    farmsStatus,
    positions,
    profileKey,
    queries,
    generation,
    status,
    automaticViewportBlocked,
    bottomPadding,
    viewport.width,
    viewport.height,
    sidebarWidth,
    applyProfileViewport,
  ]);

  useEffect(() => {
    const current = resources.current;
    if (!current) return;
    current.farms.setStyle((feature) => {
      const id = Number(feature.getId());
      const inactive = feature.getProperty("is_active") === false;
      const selected = !inactive && id === selectedFarmId;
      const name = feature.getProperty("name");
      return {
        fillColor: inactive
          ? "#98a2b3"
          : selected
            ? DEFAULT_FARM_COLOR
            : farmMapColor(id),
        fillOpacity: inactive
          ? drawing
            ? 0.1
            : 0.32
          : drawing
            ? 0.1
            : selected
              ? 0.55
              : 0.25,
        strokeColor: inactive ? "#667085" : farmMapColor(id, selected),
        ...(inactive
          ? { strokeOpacity: 0.9 }
          : drawing
            ? { strokeOpacity: 0.5 }
            : {}),
        strokeWeight: selected ? 4 : 2,
        zIndex: selected ? 2 : 1,
        // Inactive polygons stay mouse-targetable so hover can show the
        // disabled cursor. Their click handler above deliberately does nothing.
        clickable: !drawing || inactive,
        editable: false,
        draggable: false,
        // The Farm Boundaries layer toggle hides farms.
        ...(farmsVisible ? {} : { visible: false }),
        title: typeof name === "string" ? name : undefined,
        label: typeof name === "string" ? name : undefined,
      };
    });
  }, [selectedFarmId, farms, generation, drawing, farmsVisible]);

  /** False when the map isn't ready or there is nothing to show. */
  function focusPositions(positions: readonly MapPosition[]) {
    const current = resources.current;
    if (!current) return false;
    stopAutomaticViewport();
    if (!positions.length) return false;
    fitMapPositions(
      current.sdk,
      current.map,
      positions,
      view.current.panelHeight,
      view.current.viewport,
    );
    return true;
  }
  function focusRecords(records: readonly DashboardFarm[]) {
    if (!resources.current) return;
    if (!focusPositions(records.flatMap(farmPositions)))
      toast(t("noCoordinates"));
  }
  useImperativeHandle(ref, () => ({
    zoom(delta) {
      stopAutomaticViewport();
      const map = resources.current?.map;
      if (map)
        map.setZoom(Math.min(21, Math.max(2, (map.getZoom() ?? 5) + delta)));
    },
    fitAll() {
      const current = resources.current;
      if (
        !current ||
        !authReady ||
        farmsStatus !== "ready" ||
        view.current.blocked ||
        !viewportPadding(view.current.panelHeight, view.current.viewport)
      )
        return;
      stopAutomaticViewport();
      if (positions.length) {
        focusRecords(farms);
        return;
      }
      const id = request.current;
      const isCurrent = () =>
        request.current === id &&
        resources.current === current &&
        view.current.owner === farmerId &&
        view.current.profileKey === profileKey &&
        view.current.authReady &&
        view.current.farmsStatus === "ready" &&
        !view.current.hasFarms &&
        !view.current.blocked;
      void resolveProfileViewport(current.sdk, queries, isCurrent).then(
        (result) => {
          if (
            isCurrent() &&
            (!result || !applyProfileViewport(current, result))
          )
            toast(t("noCoordinates"));
        },
      );
    },
    focus(farm) {
      reopenPopup();
      focusRecords([farm]);
    },
    fit(positions) {
      reopenPopup();
      return focusPositions(positions);
    },
    getView() {
      const map = resources.current?.map;
      const center = map?.getCenter();
      return center
        ? {
            center: { lat: center.lat(), lng: center.lng() },
            zoom: map?.getZoom() ?? 5,
          }
        : null;
    },
    resetLayers() {
      const layer = resources.current?.location;
      layer?.forEach((feature) => layer.remove(feature));
    },
    locate() {
      if (!resources.current || locating.current) return;
      stopAutomaticViewport();
      if (!navigator.geolocation) {
        toast.error(t("locationUnsupported"));
        return;
      }
      locating.current = true;
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          locating.current = false;
          const current = resources.current;
          const point = { lat: coords.latitude, lng: coords.longitude };
          if (!alive.current || !current || !isMapPosition(point)) return;
          current.location.forEach((feature) =>
            current.location.remove(feature),
          );
          current.location.addGeoJson({
            type: "Feature",
            geometry: { type: "Point", coordinates: [point.lng, point.lat] },
            properties: {},
          });
          current.location.setStyle({
            clickable: false,
            icon: {
              path: current.sdk.SymbolPath.CIRCLE,
              scale: 8,
              fillColor: getComputedStyle(document.documentElement)
                .getPropertyValue("--color-blue-light-500")
                .trim(),
              fillOpacity: 1,
              strokeColor: "white",
              strokeWeight: 3,
            },
          });
          current.map.panTo(point);
          current.map.setZoom(16);
        },
        (error) => {
          locating.current = false;
          if (alive.current)
            toast.error(
              t(
                error.code === 1
                  ? "locationDenied"
                  : error.code === 3
                    ? "locationTimeout"
                    : "locationUnavailable",
              ),
            );
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      );
    },
  }));

  return (
    <section
      aria-label={t("label")}
      className="bg-success-50 absolute inset-0 dark:bg-gray-950"
    >
      <div
        ref={element}
        className="absolute inset-0"
        onPointerDownCapture={stopAutomaticViewport}
        onWheelCapture={stopAutomaticViewport}
        onKeyDownCapture={(event) => {
          if (
            [
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
              "+",
              "-",
              "=",
              "PageUp",
              "PageDown",
              "Home",
              "End",
            ].includes(event.key)
          )
            stopAutomaticViewport();
        }}
      />
      {generation && status === "ready" && (
        <FarmInfoOverlay
          key={farmerId}
          sdk={generation.sdk}
          map={generation.map}
          farm={selectedFarm}
          areaLabel={selectedFarm?.areaLabel}
          anchor={anchor}
          open={
            !selectedCrop &&
            !drawing &&
            !popupDismissed &&
            authReady &&
            farmsVisible &&
            !irrigationSelection &&
            Boolean(selectedFarm && anchor)
          }
          blocked={automaticViewportBlocked}
          request={popupRequest}
          viewport={{ ...viewport, sidebarWidth }}
          panelHeight={bottomPadding}
          onClose={closePopup}
          onAction={onFarmAction ? farmPopupAction : undefined}
        />
      )}
      {generation && status === "ready" && selectedCrop && onCropAction && (
        <FarmInfoOverlay
          sdk={generation.sdk}
          map={generation.map}
          farm={{ id: selectedCrop.id, name: selectedCrop.crop_name ?? "" }}
          anchor={cropAnchor}
          open={
            !drawing &&
            !popupDismissed &&
            authReady &&
            !irrigationSelection &&
            Boolean(cropAnchor)
          }
          blocked={automaticViewportBlocked}
          request={popupRequest}
          viewport={{ ...viewport, sidebarWidth }}
          panelHeight={bottomPadding}
          onClose={closePopup}
        >
          <CropInfoWindow
            crop={selectedCrop}
            onClose={closePopup}
            onAction={onCropAction}
          />
        </FarmInfoOverlay>
      )}
      {generation && status === "ready" && boundaryDraw && (
        <BoundaryDrawLayer
          sdk={generation.sdk}
          map={generation.map}
          {...boundaryDraw}
        />
      )}
      {generation && status === "ready" && irrigation && (
        <IrrigationMapLayer
          sdk={generation.sdk}
          map={generation.map}
          features={irrigation.model.features}
          selectedId={irrigationSelection}
          layers={irrigation.layers}
          hiddenId={irrigationEditor?.assetId ?? null}
          interactive={!drawing}
          onSelect={(id) => {
            reopenPopup();
            irrigation.model.onSelect(id);
          }}
        />
      )}
      {generation && status === "ready" && irrigation && irrigationFeature && (
        <FarmInfoOverlay
          sdk={generation.sdk}
          map={generation.map}
          farm={{
            id: Number(irrigationFeature.id),
            name: irrigationFeature.properties.name,
          }}
          anchor={irrigationAnchor}
          open={irrigationPopup && !popupDismissed && authReady}
          presentation="irrigation"
          blocked={automaticViewportBlocked}
          request={popupRequest}
          viewport={{ ...viewport, sidebarWidth }}
          panelHeight={bottomPadding}
          onClose={() => irrigation.model.onSelect(null)}
        >
          <IrrigationInfoWindow
            feature={irrigationFeature}
            asset={irrigation.model.selectedAsset}
            status={irrigation.model.detailsStatus}
            options={irrigation.model.options}
            onClose={() => irrigation.model.onSelect(null)}
            onAction={irrigation.model.onAction}
          />
        </FarmInfoOverlay>
      )}
      {generation && status === "ready" && irrigationEditor && (
        <IrrigationLocationEditor
          key={irrigationEditor.id}
          sdk={generation.sdk}
          map={generation.map}
          request={irrigationEditor}
          onFit={focusPositions}
        />
      )}
      {status !== "ready" && (
        <div className="from-success-50 to-success-100 dark:to-success-950 absolute inset-0 flex items-center justify-center bg-linear-to-br via-gray-50 p-6 dark:from-gray-900 dark:via-gray-950">
          <div className="shadow-theme-lg max-w-md rounded-3xl border border-white/80 bg-white/90 p-7 text-center dark:border-gray-700 dark:bg-gray-900/95">
            <LocationPinIcon
              aria-hidden="true"
              className="text-success-700 dark:text-success-400 mx-auto mb-4 size-12"
            />
            <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
              {t(status === "loading" ? "loading" : "unavailable")}
            </h1>
            <p
              role={status === "loading" ? "status" : "alert"}
              className="mt-3 text-sm text-gray-600 dark:text-gray-300"
            >
              {t(
                status === "loading"
                  ? "loadingDescription"
                  : "unavailableDescription",
              )}
            </p>
            {status === "error" && (
              <button
                type="button"
                onClick={() => {
                  setStatus("loading");
                  setAttempt((value) => value + 1);
                }}
                className="bg-success-700 focus-visible:outline-success-700 mt-5 rounded-xl px-5 py-2.5 font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t("retry")}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
