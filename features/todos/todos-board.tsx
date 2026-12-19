"use client";

import { useOptimistic, useState, useTransition } from "react";
import { CheckIcon, ClipboardListIcon, PlusIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { TitleWithTip } from "@/components/info-tip";
import { EmptyState } from "@/components/states";
import { persons, type Person } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { deleteTodo, saveTodo, toggleTodo } from "./todo.actions";
import { defaultAssignee, filterTodos, groupTodos, isOverdue, sortTodos, todoFilters, type Todo, type TodoFilter } from "./todo.rules";
import { useSaveAction } from "@/hooks/use-save-action";
import { useDayText } from "@/components/day-text";

// To-do (docs/02-DESIGN.md §3.12b): filters, a quick-add line, then the list: a circle ticks a to-do off, the
// row opens it. One layout for both devices; the quick-add stacks on a phone.

export interface TodosText {
  t: Messages["todo"];
  people: Messages["people"];
  common: Messages["common"];
  errors: Messages["errors"];
}


export function TodosBoard({ todos, person, today, text }: { todos: Todo[]; person: Person | null; today: string; text: TodosText }) {
  const day = useDayText();
  const { t, people } = text;
  const [filter, setFilter] = useState<TodoFilter>("open");
  const [editing, setEditing] = useState<Todo | null>(null);
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState<Person>(defaultAssignee(person));
  const [error, setError] = useState<string | null>(null);
  const [adding, startAdding] = useTransition();
  const [, startToggle] = useTransition();
  const [shown, flip] = useOptimistic(todos, (list, appId: string) =>
    list.map((todo) =>
      todo.appId === appId
        ? { ...todo, status: todo.status === "OPEN" ? ("DONE" as const) : ("OPEN" as const), completedAt: todo.status === "OPEN" ? new Date().toISOString() : null }
        : todo,
    ),
  );
  const list = sortTodos(filterTodos(shown, filter, person));
  const personChoices = persons.map((p) => ({ value: p, label: people[p] }));

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return setError(t.errors.title);
    setError(null);
    startAdding(async () => {
      const saved = await saveTodo(null, { title, assignee, dueDate: null });
      if (!saved.ok) return setError(text.errors[saved.error.code] ?? text.errors.STORAGE);
      setTitle("");
      toast.add({ title: t.added, type: "success" });
    });
  }

  function tick(todo: Todo) {
    startToggle(async () => {
      flip(todo.appId);
      const result = await toggleTodo(todo.appId);
      if (!result.ok) toast.add({ title: text.errors[result.error.code] ?? text.errors.STORAGE, type: "error" });
    });
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <TitleWithTip
          title={t.title}
          tip={t.description}
          aboutLabel={text.common.aboutTip.replace("{title}", t.title)}
          className="font-heading text-xl font-semibold"
        />
      </header>

      <Tabs value={filter} onValueChange={(value) => setFilter(value as TodoFilter)}>
        <TabsList aria-label={t.title}>
          {todoFilters.map((key) => (
            <TabsTrigger key={key} value={key}>
              {t.filters[key]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <form onSubmit={add} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Input
            aria-label={t.quickAdd}
            placeholder={t.quickAdd}
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "todo-quick-error" : undefined}
            className="h-11 md:h-9"
          />
          {error && (
            <p id="todo-quick-error" role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <ChoiceSelect<Person> id="todo-quick-assignee" aria-label={t.assignee} value={assignee} onValueChange={setAssignee} choices={personChoices} className="sm:w-40" />
        <Button type="submit" disabled={adding} className="min-h-11 md:min-h-9">
          <PlusIcon /> {adding ? t.adding : t.add}
        </Button>
      </form>

      {list.length === 0 ? (
        <EmptyState icon={<ClipboardListIcon />} caption={t.empty[filter]} />
      ) : (
        groupTodos(list, today).map((group) => (
        <section key={group.key} className="flex flex-col gap-2">
          <h2 className={cn("text-xs font-medium uppercase tracking-wide", group.key === "overdue" ? "text-destructive" : "text-muted-foreground")}>
            {t.groups[group.key]} · {group.todos.length}
          </h2>
        <ul className="flex flex-col divide-y rounded-xl border bg-card shadow-card">
          {group.todos.map((todo) => {
            const done = todo.status === "DONE";
            const overdue = isOverdue(todo, today);
            return (
              <li key={todo.appId} className="flex items-center gap-1 pr-2 pl-1">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={`${done ? t.reopen : t.complete}: ${todo.title}`}
                  onClick={() => tick(todo)}
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className={cn("flex size-6 items-center justify-center rounded-full border-2 transition-colors", done ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/60")}>
                    {done && <CheckIcon className="size-4" />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(todo)}
                  className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg px-2 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className={cn("truncate text-sm font-medium", done && "text-muted-foreground line-through")}>{todo.title}</span>
                    {todo.notes && <span className="truncate text-xs text-muted-foreground">{todo.notes}</span>}
                  </span>
                  <span className="flex items-center gap-2 text-xs tabular-nums">
                    <Badge variant="secondary">{people[todo.assignee]}</Badge>
                    {done && todo.completedAt ? (
                      <span className="text-muted-foreground">{t.doneOn.replace("{date}", day(todo.completedAt.slice(0, 10)))}</span>
                    ) : (
                      todo.dueDate && <span className={overdue ? "font-medium text-destructive" : "text-muted-foreground"}>{overdue ? `${t.overdue}, ${day(todo.dueDate)}` : day(todo.dueDate)}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        </section>
        ))
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && <TodoForm key={editing.appId} todo={editing} text={text} personChoices={personChoices} onDone={() => setEditing(null)} />}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

function TodoForm({
  todo,
  text,
  personChoices,
  onDone,
}: {
  todo: Todo;
  text: TodosText;
  personChoices: { value: Person; label: string }[];
  onDone: () => void;
}) {
  const { t, common, errors } = text;
  const [title, setTitle] = useState(todo.title);
  const [notes, setNotes] = useState(todo.notes ?? "");
  const [assignee, setAssignee] = useState<Person>(todo.assignee);
  const [due, setDue] = useState(todo.dueDate ?? "");
  const [confirming, setConfirming] = useState(false);
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const titleError = fieldErrorsOf(result).title ? t.errors.title : undefined;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveTodo(todo.appId, { title, notes, assignee, dueDate: due || null }), common.saved);
      }}
      noValidate
      className="flex min-h-full flex-col"
    >
      <SheetHeader>
        <SheetTitle>{t.edit}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="todo-title" label={t.fields.title} error={titleError}>
          <Input id="todo-title" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} {...describedBy("todo-title", titleError)} />
        </Field>
        <Field id="todo-notes" label={t.fields.notes}>
          <textarea
            id="todo-notes"
            value={notes}
            maxLength={1000}
            rows={3}
            onChange={(event) => setNotes(event.target.value)}
            className="w-full min-w-0 rounded-lg border border-field bg-input/30 px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="todo-assignee" label={t.assignee}>
            <ChoiceSelect<Person> id="todo-assignee" value={assignee} onValueChange={setAssignee} choices={personChoices} />
          </Field>
          <Field id="todo-due" label={t.fields.due}>
            <DateField id="todo-due" value={due} onChange={setDue} clearLabel={t.fields.noDue} common={common} />
          </Field>
        </div>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        {confirming ? (
          <div className="flex w-full flex-col gap-2">
            <p className="text-sm">{t.deleteConfirm}</p>
            <div className="flex gap-2">
              <Button type="button" variant="destructive" disabled={pending} onClick={() => run(() => deleteTodo(todo.appId), common.deleted)}>
                {pending ? common.deleting : common.delete}
              </Button>
              <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
                {common.cancel}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button type="submit" disabled={pending}>
              {pending ? common.saving : common.saveAs.todo}
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(true)}>
              {common.delete}
            </Button>
          </>
        )}
      </SheetFooter>
    </form>
  );
}
