"use client";
import { useTranslations } from "next-intl";
import type { FieldLayoutOption } from "@/types/account/cropTimeline";

const leaf = "fill-success-500 dark:fill-success-400";
const stem = "stroke-success-700 dark:stroke-success-300";
const crop = "stroke-success-500 dark:stroke-success-400";
const ridge = "stroke-warning-200 dark:stroke-warning-800";
const markLine = "stroke-gray-500 dark:stroke-gray-400";
const labelText = "fill-gray-700 dark:fill-gray-200";

/*
 * Every drawing sits in the same box (x 20–280, y 20–180, centred on 150).
 * The full view adds room on the right and at the bottom for the distance
 * labels; a thumbnail shows only the drawing, so it fills its card.
 */
const fullView = "0 0 370 205";
const thumbnailView = "0 12 300 176";
const rowsY = [45, 100, 155];
const columnsX = [45, 97, 150, 203, 255];

/** A small sprout: a stem and two leaves. */
function Plant({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M0 7V-3"
        strokeWidth={2}
        strokeLinecap="round"
        className={stem}
      />
      <path d="M0-1C-2-7-8-9-11-7C-9-2-4 0 0-1Z" className={leaf} />
      <path d="M0-3C2-9 8-11 11-9C9-4 4-2 0-3Z" className={leaf} />
    </g>
  );
}

/** A measured gap: a line with end ticks and the typed value beside it. */
function Measure({
  from,
  to,
  label,
  above = false,
}: {
  from: [number, number];
  to: [number, number];
  label?: string;
  above?: boolean;
}) {
  if (!label) return null;
  const [x1, y1] = from;
  const [x2, y2] = to;
  const vertical = x1 === x2;
  const tick = (x: number, y: number) =>
    vertical ? (
      <line x1={x - 5} x2={x + 5} y1={y} y2={y} className={markLine} />
    ) : (
      <line x1={x} x2={x} y1={y - 5} y2={y + 5} className={markLine} />
    );
  return (
    <g strokeWidth={1.5}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} className={markLine} />
      {tick(x1, y1)}
      {tick(x2, y2)}
      <text
        x={vertical ? x1 + 10 : (x1 + x2) / 2}
        y={vertical ? (y1 + y2) / 2 + 5 : above ? y1 - 9 : y1 + 20}
        textAnchor={vertical ? "start" : "middle"}
        fontSize={14}
        fontWeight={600}
        className={labelText}
      >
        {label}
      </text>
    </g>
  );
}

/** Rows on soil ridges; a continuous row is one unbroken band of crop. */
function Rows({ continuous, distances }: Drawing) {
  return (
    <>
      {rowsY.map((y) => (
        <g key={y} strokeLinecap="round">
          <line
            x1={20}
            x2={280}
            y1={y + 6}
            y2={y + 6}
            strokeWidth={10}
            className={ridge}
          />
          {continuous ? (
            <line
              x1={24}
              x2={276}
              y1={y}
              y2={y}
              strokeWidth={7}
              className={crop}
            />
          ) : (
            columnsX.map((x) => <Plant key={x} x={x} y={y} />)
          )}
        </g>
      ))}
      <Measure
        from={[300, rowsY[0]]}
        to={[300, rowsY[1]]}
        label={distances[0]}
      />
      <Measure
        from={[columnsX[0], 194]}
        to={[columnsX[1], 194]}
        label={distances[1]}
        above
      />
    </>
  );
}

/** Plants on a grid; one distance (square) applies both ways. */
function Grid({ distances }: Drawing) {
  return (
    <>
      {rowsY.map((y) =>
        columnsX.map((x) => <Plant key={`${x}-${y}`} x={x} y={y} />),
      )}
      <Measure
        from={[300, rowsY[0]]}
        to={[300, rowsY[1]]}
        label={distances[0]}
      />
      <Measure
        from={[columnsX[0], 194]}
        to={[columnsX[1], 194]}
        label={distances[1] ?? distances[0]}
        above
      />
    </>
  );
}

/** Raised beds with two rows each and a path between them. */
function Beds({ distances }: Drawing) {
  const beds = [20, 114, 208];
  return (
    <>
      {beds.map((x) => (
        <g key={x}>
          <rect
            x={x}
            y={35}
            width={72}
            height={135}
            rx={12}
            className="fill-warning-100 stroke-warning-300 dark:fill-warning-900 dark:stroke-warning-700"
          />
          {[x + 22, x + 50].map((rowX) =>
            [62, 94, 126, 156].map((y) => (
              <Plant key={`${rowX}-${y}`} x={rowX} y={y} />
            )),
          )}
        </g>
      ))}
      <Measure from={[20, 194]} to={[92, 194]} label={distances[0]} above />
      <Measure from={[92, 24]} to={[114, 24]} label={distances[1]} above />
    </>
  );
}

/** Support posts with plants on both sides. */
function Supports({
  distances,
  plantsPerSupport = 2,
}: Drawing & { plantsPerSupport?: number }) {
  const posts = [60, 150, 240].flatMap((x) => [65, 140].map((y) => [x, y]));
  return (
    <>
      {posts.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect
            x={x - 4}
            y={y - 30}
            width={8}
            height={42}
            rx={2}
            className="fill-warning-700 dark:fill-warning-500"
          />
          <Plant x={x - 17} y={y + 6} />
          <Plant x={x + 17} y={y + 6} />
        </g>
      ))}
      <Measure from={[300, 65]} to={[300, 140]} label={distances[0]} />
      <Measure from={[60, 194]} to={[150, 194]} label={distances[1]} above />
    </>
  );
}

/** Growing units such as bags, trays or containers. */
function Units() {
  return (
    <>
      {[20, 112, 204].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y={95}
            width={76}
            height={70}
            rx={10}
            className="fill-gray-200 stroke-gray-300 dark:fill-gray-700 dark:stroke-gray-600"
          />
          {[x + 20, x + 38, x + 56].map((plantX) => (
            <Plant key={plantX} x={plantX} y={84} />
          ))}
        </g>
      ))}
    </>
  );
}

/** Plants scattered without rows. */
function Random() {
  const spots = [
    [40, 50],
    [100, 35],
    [155, 75],
    [215, 45],
    [262, 92],
    [60, 120],
    [118, 150],
    [182, 125],
    [240, 160],
    [88, 88],
    [260, 30],
    [30, 165],
  ];
  return (
    <>
      {spots.map(([x, y]) => (
        <Plant key={`${x}-${y}`} x={x} y={y} />
      ))}
    </>
  );
}

interface Drawing {
  continuous: boolean;
  distances: string[];
}

/**
 * A simple drawing of a layout group. It is a picture only: the spacing is
 * fixed and not to scale, and the labels are the values the farmer typed. In
 * `compact` mode (card thumbnails) it has no labels and is hidden from screen
 * readers, because the card names the layout.
 */
export default function FieldLayoutSchematic({
  group,
  continuous = false,
  distances = [],
  label,
  compact = false,
  plantsPerSupport,
}: {
  group: FieldLayoutOption["preview_group"];
  continuous?: boolean;
  distances?: string[];
  /** What the drawing shows, for screen readers. */
  label?: string;
  compact?: boolean;
  plantsPerSupport?: number;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const drawing: Drawing = { continuous, distances: compact ? [] : distances };
  return (
    <svg
      viewBox={compact ? thumbnailView : fullView}
      role={compact ? undefined : "img"}
      aria-label={compact ? undefined : label}
      aria-hidden={compact || undefined}
      className={compact ? "size-full" : "h-auto w-full"}
    >
      {group === "rows" && <Rows {...drawing} />}
      {group === "grid" && <Grid {...drawing} />}
      {group === "beds" && <Beds {...drawing} />}
      {group === "supports" && (
        <Supports {...drawing} plantsPerSupport={plantsPerSupport} />
      )}
      {group === "units" && <Units />}
      {group === "random" && <Random />}
      {group === "manual" && (
        <text
          x={150}
          y={105}
          textAnchor="middle"
          fontSize={16}
          className={labelText}
        >
          {t("manualSchematic")}
        </text>
      )}
    </svg>
  );
}
