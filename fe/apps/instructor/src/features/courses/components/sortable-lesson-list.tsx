import { useState, type ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQueryClient } from "@tanstack/react-query";
import { GripVertical } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/shared/utils/error";
import { courseService } from "../services/course.service";
import type { Lesson } from "../types/course.types";

function SortableLesson({
  lesson,
  showHandle,
  disabled,
  render,
}: {
  lesson: Lesson;
  showHandle: boolean;
  disabled: boolean;
  render: (handle?: ReactNode) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    isDragging,
    transform,
    transition,
  } = useSortable({ id: String(lesson.id), disabled });

  return (
    <div
      ref={setNodeRef}
      className={isDragging ? "relative z-10 bg-card shadow-md" : undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      {render(
        showHandle ? (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            disabled={disabled}
            aria-label={`Đổi vị trí bài học: ${lesson.title}`}
            title="Kéo để đổi vị trí"
            className="flex size-7 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground enabled:cursor-grab enabled:active:cursor-grabbing disabled:opacity-40"
            onClick={(event) => event.stopPropagation()}
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
        ) : undefined,
      )}
    </div>
  );
}

export function SortableLessonList({
  courseId,
  sectionId,
  lessons,
  editable,
  className,
  renderLesson,
  onReordered,
}: {
  courseId?: number;
  sectionId: string;
  lessons: Lesson[];
  editable: boolean;
  className?: string;
  renderLesson: (
    lesson: Lesson,
    index: number,
    handle?: ReactNode,
  ) => ReactNode;
  onReordered?: (lessons: Lesson[]) => void;
}) {
  const cache = useQueryClient();
  const [pendingLessons, setPendingLessons] = useState<Lesson[] | null>(null);
  const items = pendingLessons ?? lessons;
  const ids = items.map((lesson) => String(lesson.id));
  const showHandle = Boolean(courseId && editable && items.length > 1);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  async function moveLesson({ active, over }: DragEndEvent) {
    if (
      !showHandle ||
      !courseId ||
      pendingLessons ||
      !over ||
      active.id === over.id
    )
      return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;

    const next = arrayMove(items, from, to).map((lesson, index) => ({
      ...lesson,
      position: index + 1,
    }));
    setPendingLessons(next);
    const queryKey = ["course", String(courseId)];
    try {
      await courseService.reorderLessons(
        courseId,
        sectionId,
        next.map((lesson) => String(lesson.id)),
      );
      onReordered?.(next);
      await cache.invalidateQueries({
        queryKey,
        refetchType: onReordered ? "none" : "active",
      });
      toast.success("Đã lưu thứ tự bài học.");
    } catch (error) {
      toast.error(getErrorMessage(error));
      if (!onReordered) await cache.invalidateQueries({ queryKey });
    } finally {
      setPendingLessons(null);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Nhấn phím cách để chọn bài. Dùng mũi tên lên hoặc xuống để đổi vị trí, nhấn lại phím cách để lưu hoặc Escape để hủy.",
        },
      }}
      onDragEnd={(event) => void moveLesson(event)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className={className} aria-busy={Boolean(pendingLessons)}>
          {items.map((lesson, index) => (
            <SortableLesson
              key={lesson.id}
              lesson={lesson}
              showHandle={showHandle}
              disabled={!showHandle || Boolean(pendingLessons)}
              render={(handle) => renderLesson(lesson, index, handle)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
