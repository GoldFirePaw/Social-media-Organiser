import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CloseButton } from "./reusableComponents/CloseButton";
import s from "./DrawerView.module.css";
import type { CalendarEvent } from "../types/calendar";
import type { Idea } from "../api/getIdeas";
import {
  useEditableIdea,
  type EditableField,
} from "../hooks/useEditableIdea";
import {
  useEditableEvent,
  type ScheduledPostStatus,
} from "../hooks/useEditableEvent";
import { AddIdeaToCalendar } from "../api/addIdeaToCalendar";
import { addCalendarIdeaDirect } from "../api/addCalendarIdeaDirect";
import { putScheduledPost } from "../api/putScheduledPost";
import { removeIdeaFromCalendar } from "../api/removeIdeaFromCalendar";
import { DatePickerDialog } from "./reusableComponents/DatePickerDialog";
import { useIsMobile } from "../hooks/useIsMobile";
import { toISODate } from "../utils/date";


const formatDrawerDate = (dateString?: string) => {
  if (!dateString) {
    return { primary: "Select a date", secondary: "Pick a day in the calendar" };
  }

  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) {
    return { primary: dateString, secondary: "" };
  }

  const today = new Date();
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const targetMidnight = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
  const diffMs = targetMidnight.getTime() - todayMidnight.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  let primary: string;
  if (diffDays === 0) {
    primary = "Today";
  } else if (diffDays === -1) {
    primary = "Yesterday";
  } else if (diffDays === 1) {
    primary = "Tomorrow";
  } else {
    primary = parsed.toLocaleDateString(undefined, {
      weekday: "long",
    });
  }

  const secondary = parsed.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: parsed.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
  });

  return { primary, secondary };
};

type DrawerViewProps = {
  setIsDrawerOpen: (isOpen: boolean) => void;
  date?: string;
  idea: Idea | null;
  dateIdeas: CalendarEvent[];
  selectedEvent: CalendarEvent | null;
  plannerWidth?: number;
  onIdeaUpdated?: (idea: Idea) => void;
  onEventUpdated?: (updatedEvent: CalendarEvent) => void;
  onEventSelect?: (calendarEvent: CalendarEvent) => void;
  onEventsChange?: () => void;
  className?: string;
  variant?: "desktop" | "mobile";
  showCloseButton?: boolean;
  showIdeaSection?: boolean;
  showScheduledSection?: boolean;
  showDayList?: boolean;
  onViewIdea?: () => void;
};

export const DrawerView = ({
  setIsDrawerOpen,
  date,
  idea,
  dateIdeas,
  selectedEvent,
  plannerWidth,
  onIdeaUpdated,
  onEventUpdated,
  onEventSelect,
  onEventsChange,
  className,
  variant = "desktop",
  showCloseButton = true,
  showIdeaSection = true,
  showScheduledSection = true,
  showDayList = true,
  onViewIdea,
}: DrawerViewProps) => {
  const offsetRight = Math.max(0, (plannerWidth ?? 0) + 12);
  const hasDateIdeas = dateIdeas.length > 0;
  const isMobile = useIsMobile();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [directTitle, setDirectTitle] = useState("");
  const [directDescription, setDirectDescription] = useState("");
  const [directPlatform, setDirectPlatform] = useState<Idea["platform"]>("BOOKTOK");
  const [directDifficulty, setDirectDifficulty] = useState<Idea["difficulty"]>(2);
  const [actionLoading, setActionLoading] = useState<
    "schedule" | "move" | "remove" | "direct-add" | null
  >(null);
  const {
    values,
    isEditing,
    isSaving,
    error,
    handleChange,
    startEditing,
    cancelEdit,
    save,
    clearError,
  } = useEditableIdea(idea, {
    onSave: (updatedIdea) => onIdeaUpdated?.(updatedIdea),
  });

  const {
    description: eventDescription,
    setDescription: setEventDescription,
    status: eventStatus,
    setStatus: setEventStatus,
    editingField: eventEditingField,
    setEditingField: setEventEditingField,
    isSaving: eventSaving,
    error: eventError,
    cancel: cancelEventEdit,
    save: handleEventSave,
  } = useEditableEvent(selectedEvent, {
    onSave: (updatedEvent) => onEventUpdated?.(updatedEvent),
  });

  const difficultyOptions: { value: Idea["difficulty"]; label: string }[] = [
    { value: 1, label: "Easy (1)" },
    { value: 2, label: "Medium (2)" },
    { value: 3, label: "Hard (3)" },
  ];

  const getDifficultyLabel = (value?: Idea["difficulty"]) =>
    difficultyOptions.find((option) => option.value === value)?.label ??
    "Medium (2)";

  const statusOptions: { value: ScheduledPostStatus; label: string }[] = [
    { value: "NOT_STARTED", label: "Not started" },
    { value: "PREPARING", label: "Preparing" },
    { value: "READY", label: "Ready to post" },
    { value: "POSTED", label: "Posted" },
  ];

  const getStatusLabel = (value?: ScheduledPostStatus) =>
    statusOptions.find((option) => option.value === value)?.label ??
    "Not started";

  const formatLastPostedDate = (dateString?: string | null) => {
    if (!dateString) {
      return "Never";
    }
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
      return "Never";
    }
    return date.toLocaleDateString();
  };

  const renderDescriptionContent = (
    description?: string,
    emptyLabel = "No description yet"
  ): ReactNode => {
    if (!description || description.trim().length === 0) {
      return <span className={s.emptyDescription}>{emptyLabel}</span>;
    }

    const lines = description.split(/\r?\n/);
    const nodes: ReactNode[] = [];
    let listItems: string[] = [];
    let paragraphLines: string[] = [];
    let keyIndex = 0;

    const flushParagraph = () => {
      if (paragraphLines.length === 0) {
        return;
      }
      nodes.push(
        <p key={`paragraph-${keyIndex++}`} className={s.descriptionParagraph}>
          {paragraphLines.map((line, index) => (
            <span key={index}>
              {line}
              {index < paragraphLines.length - 1 && <br />}
            </span>
          ))}
        </p>
      );
      paragraphLines = [];
    };

    const flushList = () => {
      if (listItems.length === 0) {
        return;
      }
      nodes.push(
        <ul key={`list-${keyIndex++}`} className={s.descriptionList}>
          {listItems.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
      listItems = [];
    };

    lines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) {
        flushParagraph();
        flushList();
        return;
      }

      const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
      if (bulletMatch) {
        flushParagraph();
        listItems.push(bulletMatch[1]);
        return;
      }

      flushList();
      paragraphLines.push(line);
    });

    flushParagraph();
    flushList();

    return nodes;
  };

  const renderFieldInput = (field: EditableField) => {
    if (field === "title") {
      return (
        <input
          type="text"
          value={values.title}
          onChange={(event) => handleChange("title", event.target.value)}
          className={s.textInput}
        />
      );
    }

    if (field === "description") {
      return (
        <textarea
          value={values.description}
          onChange={(event) => handleChange("description", event.target.value)}
          className={s.textArea}
          rows={4}
        />
      );
    }

    if (field === "difficulty") {
      return (
        <select
          value={values.difficulty}
          onChange={(event) =>
            handleChange(
              "difficulty",
              Number(event.target.value) as Idea["difficulty"]
            )
          }
          className={s.selectInput}
        >
          {difficultyOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    if (field === "platform") {
      return (
        <select
          value={values.platform}
          onChange={(event) =>
            handleChange("platform", event.target.value as Idea["platform"])
          }
          className={s.selectInput}
        >
          <option value="BOOKTOK">BookTok</option>
          <option value="DEVTOK">DevTok</option>
        </select>
      );
    }

    return (
      <select
        value={values.status}
        onChange={(event) =>
          handleChange("status", event.target.value as Idea["status"])
        }
        className={s.selectInput}
      >
        <option value="IDEA">Idea</option>
        <option value="PLANNED">Planned</option>
        <option value="DONE">Done</option>
      </select>
    );
  };

  const renderIdeaForm = () => (
    <div className={s.ideaEditForm}>
      <label className={s.formControl}>
        <span>Title</span>
        {renderFieldInput("title")}
      </label>
      <label className={s.formControl}>
        <span>Description</span>
        {renderFieldInput("description")}
      </label>
      <label className={s.formControl}>
        <span>Platform</span>
        {renderFieldInput("platform")}
      </label>
      <label className={s.formControl}>
        <span>Difficulty</span>
        {renderFieldInput("difficulty")}
      </label>
      <label className={s.formControl}>
        <span>Status</span>
        {renderFieldInput("status")}
      </label>
    </div>
  );

  const formattedDate = useMemo(() => formatDrawerDate(date), [date]);

  const handleScheduleIdea = async (dateKey: string) => {
    if (!idea) return;
    setActionLoading("schedule");
    setActionError(null);
    try {
      const newEvent = await AddIdeaToCalendar(toISODate(dateKey), idea.id);
      onEventSelect?.(newEvent);
      onEventsChange?.();
      setScheduleOpen(false);
    } catch (err) {
      console.error("Failed to schedule idea", err);
      setActionError("Failed to schedule idea");
    } finally {
      setActionLoading(null);
    }
  };

  const handleMovePost = async (dateKey: string) => {
    if (!selectedEvent) return;
    setActionLoading("move");
    setActionError(null);
    try {
      const updatedEvent = await putScheduledPost(selectedEvent.id, {
        date: toISODate(dateKey),
      });
      onEventUpdated?.(updatedEvent);
      onEventsChange?.();
      setMoveOpen(false);
    } catch (err) {
      console.error("Failed to move scheduled post", err);
      setActionError("Failed to move scheduled post");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemovePost = async () => {
    if (!selectedEvent) return;
    const confirmed = window.confirm(
      "Remove this scheduled post from the calendar?"
    );
    if (!confirmed) return;
    setActionLoading("remove");
    setActionError(null);
    try {
      await removeIdeaFromCalendar(selectedEvent.id);
      onEventsChange?.();
      setIsDrawerOpen(false);
    } catch (err) {
      console.error("Failed to remove scheduled post", err);
      setActionError("Failed to remove scheduled post");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDirectAdd = async () => {
    if (!date) {
      setActionError("Select a date first");
      return;
    }

    const trimmedTitle = directTitle.trim();
    if (!trimmedTitle) {
      setActionError("A title is required");
      return;
    }

    setActionLoading("direct-add");
    setActionError(null);

    try {
      const createdEvent = await addCalendarIdeaDirect({
        date: toISODate(date),
        title: trimmedTitle,
        description: directDescription.trim() ? directDescription.trim() : null,
        platform: directPlatform,
        difficulty: directDifficulty,
      });
      setDirectTitle("");
      setDirectDescription("");
      setDirectPlatform("BOOKTOK");
      setDirectDifficulty(2);
      onEventSelect?.(createdEvent);
      onEventsChange?.();
    } catch (err) {
      console.error("Failed to add calendar idea", err);
      setActionError("Failed to add idea directly to calendar");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div
      className={`${s.drawerView} ${variant === "mobile" ? s.drawerViewMobile : ""} ${
        className ?? ""
      }`}
      style={{ right: offsetRight }}
    >
      {showCloseButton && (
        <CloseButton
          onClick={(event) => {
            event.preventDefault();
            setIsDrawerOpen(false);
          }}
        />
      )}
      <div className={s.drawerHeader}>
        <span className={s.drawerHeaderPrimary}>{formattedDate.primary}</span>
        {formattedDate.secondary && (
          <span className={s.drawerHeaderSecondary}>
            {formattedDate.secondary}
          </span>
        )}
      </div>
      {showIdeaSection && idea && (
        <div className={s.ideaDetails}>
          <div className={s.ideaSummary}>
            <div className={s.ideaSummaryTop}>
              <div className={s.ideaSummaryInfo}>
                <p className={s.sectionLabel}>Idea overview</p>
                <h2 className={s.ideaTitle}>{idea.title || "Untitled idea"}</h2>
                <div className={s.ideaSummaryTags}>
                  <span
                    className={`${s.badge} ${
                      idea.platform === "BOOKTOK"
                        ? s.badgeBooktok
                        : s.badgeDevtok
                    }`}
                  >
                    {idea.platform === "BOOKTOK" ? "BookTok" : "DevTok"}
                  </span>
                  <span className={`${s.badge} ${s.badgeStatus}`}>
                    {idea.status}
                  </span>
                  <span className={`${s.badge} ${s.badgeDifficulty}`}>
                    {getDifficultyLabel(idea.difficulty)}
                  </span>
                </div>
                <div className={s.ideaDescriptionBlock}>
                  {idea.description ? (
                    <div className={s.descriptionRichText}>
                      {renderDescriptionContent(idea.description)}
                    </div>
                  ) : (
                    <span className={s.emptyDescription}>
                      No description yet
                    </span>
                  )}
                </div>
              </div>
              <div className={s.ideaSummaryStats}>
                <div>
                  <span className={s.statsLabel}>Times posted</span>
                  <strong>{idea.scheduledPostsCount ?? 0}</strong>
                </div>
                <div>
                  <span className={s.statsLabel}>Last posted</span>
                  <strong>
                    {formatLastPostedDate(idea.lastScheduledPostDate)}
                  </strong>
                </div>
              </div>
            </div>
            {isEditing && renderIdeaForm()}
            <div className={s.ideaSummaryActions}>
              {isEditing ? (
                <button
                  type="button"
                  className={s.summaryButton}
                  onClick={cancelEdit}
                  disabled={isSaving}
                >
                  Cancel
                </button>
              ) : null}
              {isMobile && (
                <button
                  type="button"
                  className={s.summaryButton}
                  onClick={() => setScheduleOpen(true)}
                  disabled={actionLoading === "schedule" || !idea}
                >
                  Schedule
                </button>
              )}
              <button
                type="button"
                className={`${s.summaryButton} ${s.summaryButtonPrimary}`}
                onClick={() => {
                  if (!isEditing) {
                    clearError();
                    startEditing();
                  } else {
                    save();
                  }
                }}
                disabled={isSaving}
              >
                {isEditing ? (isSaving ? "Saving…" : "Save idea") : "Edit idea"}
              </button>
            </div>
          </div>
        </div>
      )}
      {error && <p className={s.errorMessage}>{error}</p>}
      {showScheduledSection && selectedEvent && (
        <div className={s.scheduledSection}>
          <h3 className={s.sectionHeading}>Scheduled Post</h3>
          {isMobile && (
            <div className={s.scheduledActions}>
              <button
                type="button"
                className={s.summaryButton}
                onClick={() => setMoveOpen(true)}
                disabled={actionLoading === "move"}
              >
                Move
              </button>
              <button
                type="button"
                className={`${s.summaryButton} ${s.dangerButton}`}
                onClick={handleRemovePost}
                disabled={actionLoading === "remove"}
              >
                Remove from calendar
              </button>
              {onViewIdea && idea && (
                <button
                  type="button"
                  className={s.summaryButton}
                  onClick={onViewIdea}
                >
                  View idea
                </button>
              )}
            </div>
          )}
          <div className={s.fieldRow}>
            <div className={s.fieldLabel}>Date</div>
            <div className={s.fieldContent}>
              <span className={s.fieldValue}>
                {selectedEvent.date || selectedEvent.start
                  ? new Date(
                      selectedEvent.date ?? selectedEvent.start ?? ""
                    ).toLocaleDateString()
                  : "—"}
              </span>
            </div>
          </div>
          <div className={s.fieldRow}>
            <div className={s.fieldLabel}>Post notes</div>
            <div className={s.fieldContent}>
              {eventEditingField === "notes" ? (
                <div className={s.fieldForm}>
                  <textarea
                    value={eventDescription}
                    onChange={(event) =>
                      setEventDescription(event.target.value)
                    }
                    className={s.textArea}
                    rows={4}
                  />
                  <div className={s.fieldActions}>
                    <button
                      type="button"
                      onClick={handleEventSave}
                      disabled={eventSaving}
                      className={s.saveButton}
                    >
                      {eventSaving ? "Saving…" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEventEdit}
                      disabled={eventSaving}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className={s.descriptionRichText}>
                    {renderDescriptionContent(
                      selectedEvent.description ?? "",
                      "No notes yet"
                    )}
                  </div>
                  <button
                    type="button"
                    className={s.editButton}
                    onClick={() => setEventEditingField("notes")}
                    disabled={eventSaving}
                    aria-label="Edit post notes"
                  >
                    ✏️
                  </button>
                </>
              )}
            </div>
          </div>
          <div className={s.fieldRow}>
            <div className={s.fieldLabel}>Post status</div>
            <div className={s.fieldContent}>
              {eventEditingField === "status" ? (
                <div className={s.fieldForm}>
                  <select
                    value={eventStatus}
                    onChange={(event) =>
                      setEventStatus(event.target.value as ScheduledPostStatus)
                    }
                    className={s.selectInput}
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <div className={s.fieldActions}>
                    <button
                      type="button"
                      onClick={handleEventSave}
                      disabled={eventSaving}
                      className={s.saveButton}
                    >
                      {eventSaving ? "Saving…" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEventEdit}
                      disabled={eventSaving}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <span className={s.fieldValue}>
                    {getStatusLabel(eventStatus ?? "NOT_STARTED")}
                  </span>
                  <button
                    type="button"
                    className={s.editButton}
                    onClick={() => setEventEditingField("status")}
                    disabled={eventSaving}
                    aria-label="Edit post status"
                  >
                    ✏️
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {eventError && <p className={s.errorMessage}>{eventError}</p>}
      {actionError && <p className={s.errorMessage}>{actionError}</p>}
      {showDayList && hasDateIdeas && (
        <div className={s.ideaList}>
          <h3 className={s.sectionHeading}>Posts scheduled this day</h3>
          <ul>
            {dateIdeas.map((calendarEvent) => (
              <li key={calendarEvent.id}>
                <button
                  type="button"
                  className={`${s.eventListButton} ${
                    selectedEvent?.id === calendarEvent.id
                      ? s.eventListButtonActive
                      : ""
                  }`}
                  onClick={() => onEventSelect?.(calendarEvent)}
                >
                  <strong>{calendarEvent.idea.title}</strong>
                  <p>
                    {calendarEvent.description ??
                      calendarEvent.idea.description ??
                      "No description yet"}
                  </p>
                  <span className={s.eventStatusText}>
                    Status:{" "}
                    {getStatusLabel(calendarEvent.status ?? "NOT_STARTED")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {showDayList && !hasDateIdeas && !idea && (
        <p>No idea scheduled for this date.</p>
      )}
      {showDayList && date && (
        <div className={s.quickAddSection}>
          <h3 className={s.sectionHeading}>Add Directly To This Day</h3>
          <div className={s.quickAddGrid}>
            <label className={s.formControl}>
              <span>Title</span>
              <input
                type="text"
                value={directTitle}
                onChange={(event) => setDirectTitle(event.target.value)}
                className={s.textInput}
                placeholder="Quick idea title"
              />
            </label>
            <label className={s.formControl}>
              <span>Platform</span>
              <select
                value={directPlatform}
                onChange={(event) =>
                  setDirectPlatform(event.target.value as Idea["platform"])
                }
                className={s.selectInput}
              >
                <option value="BOOKTOK">BookTok</option>
                <option value="DEVTOK">DevTok</option>
              </select>
            </label>
            <label className={s.formControl}>
              <span>Difficulty</span>
              <select
                value={directDifficulty}
                onChange={(event) =>
                  setDirectDifficulty(
                    Number(event.target.value) as Idea["difficulty"]
                  )
                }
                className={s.selectInput}
              >
                {difficultyOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={s.formControl}>
            <span>Notes</span>
            <textarea
              value={directDescription}
              onChange={(event) => setDirectDescription(event.target.value)}
              className={s.textArea}
              rows={4}
              placeholder="Optional notes for this scheduled post"
            />
          </label>
          <div className={s.quickAddActions}>
            <button
              type="button"
              className={`${s.summaryButton} ${s.summaryButtonPrimary}`}
              onClick={handleDirectAdd}
              disabled={actionLoading === "direct-add"}
            >
              {actionLoading === "direct-add" ? "Adding…" : "Add to calendar"}
            </button>
          </div>
        </div>
      )}
      <DatePickerDialog
        isOpen={scheduleOpen}
        title="Schedule idea"
        confirmLabel={actionLoading === "schedule" ? "Scheduling..." : "Schedule"}
        confirmDisabled={actionLoading === "schedule"}
        initialDate={date}
        onCancel={() => {
          if (actionLoading !== "schedule") {
            setScheduleOpen(false);
            setActionError(null);
          }
        }}
        onConfirm={handleScheduleIdea}
      />
      <DatePickerDialog
        isOpen={moveOpen}
        title="Move scheduled post"
        confirmLabel={actionLoading === "move" ? "Moving..." : "Move"}
        confirmDisabled={actionLoading === "move"}
        initialDate={
          selectedEvent?.date?.slice(0, 10) ??
          selectedEvent?.start?.slice(0, 10)
        }
        onCancel={() => {
          if (actionLoading !== "move") {
            setMoveOpen(false);
            setActionError(null);
          }
        }}
        onConfirm={handleMovePost}
      />
    </div>
  );
};
