"use client";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { MoreVertical } from "lucide-react";
import { useSfx } from "./SfxProvider";
import { toast } from "sonner";
import type { SharedTodo } from "@/lib/todo-cache";
import { newTask, useTaskSync } from "@/lib/use-task-sync";
import { TaskSyncNotice } from "./TaskSyncNotice";

type Difficulty = "EASY" | "MEDIUM" | "HARD" | "BOSS";

type Todo = {
  id: string;
  serverId?: string;
  text: string;
  done: boolean;
  createdAt: string;
  completedAt: string | null;
  difficulty?: Difficulty;
};

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isSameLocalDay(left: string, right: Date) {
  const leftDate = new Date(left);
  return startOfLocalDay(leftDate).getTime() === startOfLocalDay(right).getTime();
}

function formatTaskDate(createdAt: string, reference: Date) {
  const taskDate = new Date(createdAt);
  const currentDay = startOfLocalDay(reference).getTime();
  const taskDay = startOfLocalDay(taskDate).getTime();
  const diffDays = Math.round((currentDay - taskDay) / 86400000);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(taskDate);
}

function formatDifficultyLabel(difficulty: Difficulty) {
  return difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
}

function showTaskToast(message: string) {
  toast.custom(() => (
    <div className="min-w-70 rounded-lg border border-primary/60 bg-transparent px-4 py-3 text-sm font-medium text-primary shadow-lg backdrop-blur-sm">
      {message}
    </div>
  ));
}

function fromSharedTodo(todo: SharedTodo): Todo {
  return {
    id: todo.id,
    serverId: todo.serverId,
    text: todo.title,
    done: todo.isDone,
    createdAt: todo.createdAt,
    completedAt: todo.completedAt,
    difficulty: todo.difficulty ?? "EASY",
  };
}

export function TodoPanel({ ownerId }: { ownerId?: string | null }) {
  const sync = useTaskSync(ownerId);
  const todos = sync.todos.map(fromSharedTodo);
  const loading = sync.status === "loading";
  const { play } = useSfx();
  const [now, setNow] = useState(() => new Date());
  const [text, setText] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [activeTodoId, setActiveTodoId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const menuButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const listRef = useRef<HTMLDivElement | null>(null);
  const openDifficultyMenu = (id: string) => {
    const trigger = menuButtonRefs.current[id];
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const width = 144;
    const height = 176;
    const gap = 8;
    const padding = 8;

    const left = Math.min(Math.max(padding, rect.left), window.innerWidth - width - padding);
    let top = rect.bottom + gap;
    if (top + height > window.innerHeight - padding) {
      top = Math.max(padding, rect.top - height - gap);
    }

    setMenuPosition({ top, left });
    setOpenMenuId(id);
  };

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => {
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        openMenuId &&
        !target.closest("[data-difficulty-menu='true']") &&
        !target.closest("[data-difficulty-trigger='true']")
      ) {
        setOpenMenuId(null);
        setMenuPosition(null);
      }
    };

    document.addEventListener("click", handleOutsideClick);

    return () => {
      document.removeEventListener("click", handleOutsideClick);
    };
  }, [openMenuId]);

  useEffect(() => {
    if (!openMenuId) return;

    const reposition = () => openDifficultyMenu(openMenuId);
    reposition();

    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);

    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [openMenuId]);

  useEffect(() => {
    if (!activeTodoId) return;
    if (!todos.some((todo) => todo.id === activeTodoId)) {
      setActiveTodoId(null);
    }
  }, [activeTodoId, now, todos]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (!activeTodoId || !event.ctrlKey || event.altKey || event.metaKey) return;

      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      const key = event.key.toLowerCase();
      const shortcutMap: Record<string, Difficulty> = {
        e: "EASY",
        m: "MEDIUM",
        h: "HARD",
        b: "BOSS",
      };

      const nextDifficulty = shortcutMap[key];
      if (!nextDifficulty) return;

      event.preventDefault();
      event.stopPropagation();
      void updateDifficulty(activeTodoId, nextDifficulty);
    };

    window.addEventListener("keydown", onShortcut, true);
    return () => {
      window.removeEventListener("keydown", onShortcut, true);
    };
  }, [activeTodoId, todos]);

  const visibleTodos = todos
    .filter((todo) => isSameLocalDay(todo.createdAt, now))
    .sort((left, right) => {
      if (left.done !== right.done) {
        return left.done ? 1 : -1;
      }

      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    });
  const carryOverTodos = todos
    .filter((todo) => !todo.done && !isSameLocalDay(todo.createdAt, now))
    .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime());
  const panelTodos = [...visibleTodos, ...carryOverTodos];
  const doneCount = visibleTodos.filter((todo) => todo.done).length;

  function add() {
    const title = text.trim();
    if (title && sync.mutate({ kind: "add", task: newTask(title) })) {
      setText(""); play("addTask"); showTaskToast(`Task added: ${title}`);
    }
  }
  function toggle(id: string) {
    const target = todos.find(t => t.id === id);
    if (target && sync.mutate({ kind: "change", id, fields: { isDone: !target.done } }) && !target.done) {
      play("taskComplete"); showTaskToast(`Task completed: ${target.text}`);
    }
  }
  function updateDifficulty(id: string, difficulty: Difficulty) {
    setOpenMenuId(null);
    if (sync.mutate({ kind: "change", id, fields: { difficulty } })) {
      play("changeDifficulty"); showTaskToast(`Difficulty: ${formatDifficultyLabel(difficulty)}`);
    }
  }
  function remove(id: string) {
    if (sync.mutate({ kind: "remove", id })) showTaskToast("Task removed");
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.1 }}
      className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/40 bg-card/50 p-6"
    >
      <div className="mb-4 space-y-2">
        <div className="text-[9px] uppercase tracking-wider text-muted-foreground">Today's tasks</div>
        <h3 className="text-lg font-semibold">Task list</h3>
      </div>

      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.2, delay: 0.1 }}
        className="mb-4 flex gap-2"
      >
        <input
          value={text}
          disabled={!sync.canEdit}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="Add a task..."
          className="flex h-9 flex-1 rounded-lg border border-border/40 bg-secondary/20 px-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Button disabled={!sync.canEdit} onClick={add} size="sm" className="px-4">
            Add
          </Button>
        </motion.div>
      </motion.div>

      <motion.div
        ref={listRef}
        className="flex flex-1 min-h-0 flex-col gap-2 overflow-auto [overflow-anchor:none]"
        onMouseLeave={() => setActiveTodoId(null)}
      >
        <AnimatePresence initial={false}>
          {panelTodos.map((t) => (
            <motion.div
              key={t.id}
              layout="position"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: t.done ? 0.72 : 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              onClick={() => setActiveTodoId(t.id)}
              className={`group flex items-center gap-2 rounded-lg px-3 py-2 transition hover:bg-secondary/30 ${
                activeTodoId === t.id
                  ? "bg-secondary/35 ring-1 ring-primary/40 ring-inset"
                  : carryOverTodos.some((todo) => todo.id === t.id)
                    ? "border border-primary/40 bg-primary/10"
                    : "bg-secondary/20"
              }`}
            >
              <div className="relative flex items-center justify-center">
                <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    ref={(el) => {
                      menuButtonRefs.current[t.id] = el;
                    }}
                    data-difficulty-trigger="true"
                    onClick={() => {
                      if (openMenuId === t.id) {
                        setOpenMenuId(null);
                        setMenuPosition(null);
                        return;
                      }
                      openDifficultyMenu(t.id);
                    }}
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 shrink-0 p-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <MoreVertical className="h-3 w-3" />
                  </Button>
                </motion.div>
              </div>
              <input
                aria-label={`Toggle ${t.text}`}
                type="checkbox"
                checked={t.done}
                onChange={() => {
                  void toggle(t.id);
                }}
                className="h-4 w-4 shrink-0 rounded-full border border-primary/40 cursor-pointer accent-primary"
              />
              <motion.span
                initial={{ opacity: 1 }}
                animate={{ opacity: t.done ? 0.6 : 1 }}
                className={`min-w-0 flex-1 truncate text-sm ${t.done ? "line-through text-muted-foreground" : "text-foreground"}`}
              >
                {t.text}
              </motion.span>
              <Badge variant="outline" className="h-5 w-[72px] shrink-0 justify-center px-2 text-[10px]">
                {t.difficulty ?? "EASY"}
              </Badge>
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button
                  aria-label={`Delete ${t.text}`}
                  onClick={() => void remove(t.id)}
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  ×
                </Button>
              </motion.div>
            </motion.div>
          ))}
        </AnimatePresence>

        {!loading && panelTodos.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/40 p-6 text-center text-sm text-muted-foreground">
            No tasks yet. Add one to get started.
          </div>
        ) : null}
      </motion.div>

      <TaskSyncNotice sync={sync} />

      {openMenuId && menuPosition
        ? createPortal(
            <AnimatePresence>
              <motion.div
                data-difficulty-menu="true"
                initial={{ opacity: 0, scale: 0.95, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -4 }}
                transition={{ duration: 0.12 }}
                className="fixed z-70 h-38 w-36 overflow-hidden rounded-lg border border-border/40 bg-card/95 shadow-lg"
                style={{ top: menuPosition.top, left: menuPosition.left }}
              >
                <div className="space-y-1 p-2">
                  {(["EASY", "MEDIUM", "HARD", "BOSS"] as Difficulty[]).map((diff) => {
                    const targetTodo = visibleTodos.find((todo) => todo.id === openMenuId);
                    return (
                      <motion.button
                        key={diff}
                        onClick={() => void updateDifficulty(openMenuId, diff)}
                        className={`w-full rounded-md px-2 py-1.5 text-left text-xs transition ${
                          targetTodo?.difficulty === diff
                            ? "bg-primary/20 font-medium text-foreground"
                            : "text-muted-foreground hover:bg-secondary/30"
                        }`}
                        whileHover={{ x: 1 }}
                      >
                        {diff}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>,
            document.body,
          )
        : null}
    </motion.div>
  );
}
