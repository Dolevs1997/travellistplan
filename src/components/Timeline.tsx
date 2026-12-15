import { useEffect, useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, GripVertical, Info, Navigation, Plus, Ticket, Trash2 } from "lucide-react";
import type { Day, Stop, StopStatus, Trip } from "../data/types";
import {
  directionsUrl,
  hasLocation,
  freeSlot,
  isPastDay,
  slotPartLabel,
  stopStatus,
  durationLabel,
  fromMin,
  stopDuration,
  timeRange,
  toMin,
  transitLabel,
} from "../data/helpers";
import { closesAt } from "../data/dayParts";
import { hoursOn } from "../data/explore";
import { useExactTimes } from "../data/timePref";
import { href } from "../router";
import { cx, IconTile, MODE_ICON, StopNode, Tag } from "./ui";
import { usePlacePhoto } from "../data/cityPhoto";
import { T } from '../i18n'

interface Props {
  trip: Trip;
  day: Day;
  selectedStopId: string | null;
  onSelect: (id: string) => void;
  onReorder: (from: number, to: number) => void;
  /** Remove a stop from the day (the screen offers undo) */
  onRemove: (id: string) => void;
  /** The day has a visit shown beside this list: do not offer its hours as free */
  noSlot?: boolean;
}

/** Morning, midday, afternoon or evening, by when a stop starts */
const partOfDay = (start: string) => {
  const m = toMin(start);
  if (m < 12 * 60) return T.Timeline.k16;
  if (m < 15 * 60) return T.Timeline.k17;
  if (m < 18 * 60) return T.Timeline.k18;
  return T.Timeline.k19;
};

/** Closing within this long after a stop ends is worth showing next to it */
const CLOSE_SOON = 90;

export default function Timeline({
  trip,
  day,
  selectedStopId,
  onSelect,
  onReorder,
  onRemove,
  noSlot,
}: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const ids = day.stops.map((s) => s.id);
  const exact = useExactTimes();
  const slot = noSlot || isPastDay(trip, day.id) ? null : freeSlot(day);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  return (
    <div className="flex flex-col">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              T.Timeline.k15,
          },
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol
            aria-label={T.Timeline.k14}
            className="flex flex-col"
          >
            {day.stops.map((s, i) => [
              i === 0 || partOfDay(s.start) !== partOfDay(day.stops[i - 1].start) ? (
                <li
                  key={`part-${s.id}`}
                  aria-hidden="true"
                  className={cx("ps-11 pb-1.5 text-xs font-bold text-muted", i > 0 && "pt-0.5")}
                >
                  {partOfDay(s.start)}
                </li>
              ) : null,
              <SortableStop
                key={s.id}
                stop={s}
                n={i + 1}
                status={stopStatus(trip, day.id, s.id)}
                nextStatus={
                  i < day.stops.length - 1
                    ? stopStatus(trip, day.id, day.stops[i + 1].id)
                    : null
                }
                isLast={i === day.stops.length - 1}
                trailingSlot={!!slot}
                selected={s.id === selectedStopId}
                exact={exact}
                closes={closesAt(hoursOn(s.info?.hoursText, day.date), toMin(s.start))}
                onSelect={() => onSelect(s.id)}
                onRemove={() => onRemove(s.id)}
              />,
            ])}
          </ol>
        </SortableContext>
      </DndContext>

      {slot && (
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-accent-2 text-accent-2">
            <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <a
            href={href(`/add/${day.id}`)}
            className="flex h-[52px] flex-1 items-center justify-center rounded-card border-[1.5px] border-dashed border-accent-2 bg-accent-2/6 px-3 text-center text-[15px] font-medium text-accent-2 transition-colors duration-200 ease-out hover:bg-accent-2/12"
          >
            {slot.wholeDay
              ? T.Timeline.k13
              : T.Timeline.k12(slotPartLabel(slot.start))}
          </a>
        </div>
      )}

      {day.stops.length === 0 && !slot && !noSlot && (
        <p className="text-muted">{T.Timeline.k11}</p>
      )}
    </div>
  );
}

function SortableStop({
  stop,
  n,
  status,
  nextStatus,
  isLast,
  trailingSlot,
  selected,
  exact,
  closes,
  onSelect,
  onRemove,
}: {
  stop: Stop;
  n: number;
  status: StopStatus;
  nextStatus: StopStatus | null;
  isLast: boolean;
  trailingSlot: boolean;
  selected: boolean;
  exact: boolean;
  /** When the place closes that day (minutes), if known */
  closes?: number;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: stop.id,
  });
  const ref = useRef<HTMLLIElement | null>(null);
  const closingSoon = closes !== undefined && closes - toMin(stop.end) <= CLOSE_SOON;

  useEffect(() => {
    if (selected)
      ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  // Line below this node: teal while the next stop is already reached
  const lineDone = nextStatus === "done" || nextStatus === "current";
  const TransitIcon = stop.transitToNext
    ? MODE_ICON[stop.transitToNext.mode]
    : null;

  return (
    <li
      ref={(el) => {
        setNodeRef(el);
        ref.current = el;
      }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx("relative flex gap-3", isDragging && "z-10 opacity-90")}
    >
      <div className="flex w-8 shrink-0 flex-col items-center pt-2.5">
        <StopNode status={status} n={n} />
        {!isLast && (
          <span
            className={cx(
              "w-0.5 flex-1",
              lineDone ? "bg-accent" : "bg-border-strong",
              status === "current" && "mt-1.5",
            )}
          />
        )}
        {isLast && trailingSlot && (
          <span className="w-0 flex-1 border-s-2 border-dashed border-border-strong" />
        )}
      </div>

      <div className={cx("min-w-0 flex-1", isLast && "pb-3.5")}>
        <article
          aria-current={status === "current" ? "step" : undefined}
          className={cx(
            "flex items-center gap-1 rounded-card border bg-surface ps-2 pe-1 transition-[border-color,box-shadow] duration-200 ease-out",
            status === "current"
              ? "border-[1.5px] border-accent shadow-[0_6px_18px_color-mix(in_srgb,var(--color-accent)_14%,transparent)]"
              : "border-border",
            selected &&
              "shadow-[0_0_0_2px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]",
            isDragging && "shadow-[0_16px_32px_rgba(0,0,0,0.25)]",
          )}
        >
          <a
            href={href(`/place/${stop.id}`)}
            aria-label={T.Timeline.k6(stop.name)}
            className="shrink-0 rounded-tile"
          >
            <StopThumb
              stop={stop}
              tall={stop.heritage || stop.needsBooking || status === "current"}
            />
          </a>
          <div className="flex min-w-0 flex-1 flex-col items-start gap-2 py-3 ps-1">
            <button
              type="button"
              onClick={onSelect}
              aria-pressed={selected}
              className="flex w-full min-w-0 flex-col items-start gap-1.5 text-start"
            >
              <span className="flex flex-wrap items-center gap-2">
                <span
                  className={cx(
                    "text-base font-semibold",
                    status === "done" ? "text-muted" : "text-text",
                  )}
                >
                  {stop.name}
                </span>
                {status === "current" && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-on-accent">
                    {T.Timeline.k10}
                  </span>
                )}
              </span>
              <span className="text-[13px] text-muted">
                {exact
                  ? timeRange(stop.start, stop.end)
                  : T.Timeline.k20(durationLabel(stopDuration(stop)))}
              </span>
              {(stop.heritage || stop.needsBooking || closingSoon) && (
                <span className="flex flex-wrap gap-1.5">
                  {stop.heritage && <Tag tone="accent">{T.Timeline.k9}</Tag>}
                  {stop.needsBooking && !stop.booked && (
                    <Tag tone="orange">{T.Timeline.k7}</Tag>
                  )}
                  {/* A booked ticket fixes the time: always shown */}
                  {stop.booked && (
                    <Tag tone="accent">
                      <span className="flex items-center gap-1">
                        <Ticket size={12} aria-hidden="true" />
                        {T.Timeline.k21(`\u2066${stop.start}\u2069`)}
                      </span>
                    </Tag>
                  )}
                  {closingSoon && closes !== undefined && (
                    <Tag tone="orange">
                      <span className="flex items-center gap-1">
                        <Clock size={12} aria-hidden="true" />
                        {T.Timeline.k22(`\u2066${fromMin(closes % (24 * 60))}\u2069`)}
                      </span>
                    </Tag>
                  )}
                </span>
              )}
            </button>
            {/* Straight to the place's page (photos, rating, hours, tickets) or to directions */}
            <span className="flex gap-1.5">
              <a
                href={href(`/place/${stop.id}`)}
                aria-label={T.Timeline.k6(stop.name)}
                className="flex h-8 items-center gap-1 rounded-full border border-border-strong px-2.5 text-xs font-semibold text-text transition-colors duration-150 hover:bg-raised"
              >
                <Info size={13} aria-hidden="true" />
                {T.Timeline.k5}
              </a>
              {hasLocation(stop) && (
              <a
                href={directionsUrl(stop)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={T.Timeline.k4(stop.name)}
                className="flex h-8 items-center gap-1 rounded-full bg-accent px-2.5 text-xs font-semibold text-on-accent"
              >
                <Navigation size={13} aria-hidden="true" />
                {T.Timeline.k3}
              </a>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onRemove}
            aria-label={T.Timeline.k2(stop.name)}
            className="flex h-11 w-8 shrink-0 items-center justify-center rounded-tile text-muted hover:text-accent-2"
          >
            <Trash2 size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={T.Timeline.k1(stop.name)}
            data-vaul-no-drag
            className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-tile text-muted hover:text-text active:cursor-grabbing"
          >
            <GripVertical size={18} aria-hidden="true" />
          </button>
        </article>

        {!isLast && stop.transitToNext && TransitIcon && (
          <div className="flex items-center gap-1.5 px-1 pt-2 pb-2.5 text-xs text-muted">
            <TransitIcon size={14} aria-hidden="true" />
            {transitLabel(stop.transitToNext)}
          </div>
        )}
        {!isLast && !stop.transitToNext && <div className="h-3" />}
      </div>
    </li>
  );
}

/** The stop's photo (its own image, or the Wikipedia page of its name); the kind's icon tile when there is none */
function StopThumb({ stop, tall }: { stop: Stop; tall?: boolean }) {
  const photo = usePlacePhoto(
    stop.kind === "food" ? undefined : stop.name,
    stop.info?.image,
    stop,
  );
  const [failed, setFailed] = useState(false);
  return photo && !failed ? (
    <img
      src={photo.src}
      alt=""
      onError={() => setFailed(true)}
      className={cx(
        "w-14 shrink-0 rounded-tile object-cover",
        tall ? "h-[72px]" : "h-14",
      )}
    />
  ) : (
    <IconTile kind={stop.kind} size={56} />
  );
}
