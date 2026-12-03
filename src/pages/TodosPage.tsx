import React, { useState } from 'react'
import { Check, Coins, X } from 'lucide-react'
import { QUADRANTS, taskColorById } from '../data'
import { useApp } from '../store'
import { PageShell, TaskEditor, deadlineLabel, isTaskDoneToday, sortTasks, WEEKDAYS, dayStr } from './shared'
import type { TaskDraft } from './shared'
import type { Task } from '../types'
import { useLongPress } from '../useLongPress'
import { useBatchSelect } from '../components/BatchBar'
import { TaskBatchBar } from '../components/TaskBatchBar'
import { TaskColorPicker } from '../components/TaskColorPicker'
import { TaskReminderEditor } from '../components/TaskReminderEditor'

function center(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

export function TodosPage({ onBack }: { onBack: () => void }) {
  const { tasks, completeTask, undoTask, removeTask, addTask, updateTask } = useApp()
  const [editing, setEditing] = useState(false)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const batch = useBatchSelect(tasks.map((t) => t.id))
  const lp = useLongPress<Task>((t) => { batch.start(); batch.toggle(t.id) })
  const [colorTarget, setColorTarget] = useState<string[] | null>(null)
  const [remindTarget, setRemindTarget] = useState<string[] | null>(null)
  const sorted = sortTasks(tasks)
  const periodic = sorted.filter((t) => t.type === 'periodic')
  const single = sorted.filter((t) => t.type === 'single')
  const today = dayStr(new Date())

  const addFromEditor = (d: TaskDraft) => {
    addTask(d)
    setEditing(false)
  }

  const renderTask = (t: Task) => {
    const dl = deadlineLabel(t.deadline)
    const done = isTaskDoneToday(t, new Date())
    const overdue = t.type === 'single' && !!t.deadline && t.deadline < today && !done
    return (
      <div
        key={t.id}
        className={`task-card ${dl.urgent && !done && !batch.active ? 'breathe-urgent' : ''}`}
        onClick={(e) => (batch.active ? batch.toggle(t.id) : (done ? undoTask(t.id) : completeTask(t.id, center(e.currentTarget))))}
        onPointerDown={() => !batch.active && lp.start(t)}
        onPointerUp={lp.cancel}
        onPointerLeave={lp.cancel}
        role="button"
        style={batch.active ? { outline: batch.selected.has(t.id) ? '2px solid var(--primary)' : '1px solid var(--border)' } : done ? { background: '#F1F3F4' } : t.color ? { background: taskColorById(t.color)?.bg } : undefined}
      >
        {batch.active && (
          <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(t.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(t.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(t.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {batch.selected.has(t.id) && <Check size={12} strokeWidth={2.5} />}
          </span>
        )}
        <span className="quad-bar" style={{ background: done ? 'var(--border)' : (taskColorById(t.color)?.bar ?? QUADRANTS[t.quadrant].color) }} />
        <div className="min-w-0 flex-1">
          <div className="t-card" style={{ textDecoration: done ? 'line-through' : 'none', color: done ? 'var(--text3)' : 'var(--text)' }}>{t.title}</div>
          <div className="t-label" style={{ color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
            <span>{t.type === 'periodic' ? `周期 · ${t.weekdays.map((w) => WEEKDAYS[w]).join('/')}` : '单次'}{t.execTime ? ` · ${t.execTime}` : ''}</span>
            {overdue && <span className="t-small" style={{ color: '#B3261E', fontWeight: 600 }}>已逾期</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {dl.text && <span className="t-label tabular" style={{ color: dl.urgent ? '#D9604A' : 'var(--text3)', fontWeight: dl.urgent ? 700 : 500 }}>{dl.text}</span>}
          <span style={{ width: 26, height: 26, borderRadius: '50%', border: '2px solid', borderColor: done ? 'var(--primary)' : 'var(--border)', background: done ? 'var(--primary)' : 'transparent', color: done ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{done && <Check size={14} strokeWidth={2.5} />}</span>
        </div>
      </div>
    )
  }

  return (
    <PageShell
      title="任务清单"
      onBack={onBack}
      actions={<button className="chip" onClick={() => setEditing((v) => !v)}>+ 新任务</button>}
    >
      <div className="flex flex-col gap-3 pt-2">
        {editing && <TaskEditor onAdd={addFromEditor} onCancel={() => setEditing(false)} />}

        {batch.active && (
          <TaskBatchBar
            count={batch.selected.size}
            unfinishedCount={tasks.filter((t) => batch.selected.has(t.id) && !isTaskDoneToday(t, new Date())).length}
            allSelected={batch.allSelected}
            onToggleAll={batch.toggleAll}
            onCancel={batch.cancel}
            onColor={() => setColorTarget(Array.from(batch.selected))}
            onRemind={() => setRemindTarget(Array.from(batch.selected))}
            onDelete={() => { batch.selected.forEach((id) => removeTask(id)); batch.cancel() }}
            onEdit={() => { const id = Array.from(batch.selected)[0]; const t = tasks.find((x) => x.id === id); if (t) setEditTask(t) }}
            onMarkDone={() => { batch.selected.forEach((id) => updateTask(id, { done: true, lastDoneAt: Date.now() })); batch.cancel() }}
            onMarkUndone={() => { batch.selected.forEach((id) => updateTask(id, { done: false, lastDoneAt: undefined })); batch.cancel() }}
            onEditDeadline={(date) => { batch.selected.forEach((id) => updateTask(id, { deadline: date })); batch.cancel() }}
          />
        )}

        <div className="flex flex-col gap-2">
          {(() => {
            const renderGroup = (label: string, items: Task[]) => {
              const unfinished = items.filter((t) => !isTaskDoneToday(t, new Date()))
              const done = items.filter((t) => isTaskDoneToday(t, new Date()))
              return (
                <>
                  {unfinished.length > 0 && (
                    <>
                      <span className="t-label" style={{ color: 'var(--text2)' }}>{label}</span>
                      {unfinished.map(renderTask)}
                    </>
                  )}
                  {done.length > 0 && (
                    <>
                      <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
                        <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                        <span className="t-label" style={{ color: 'var(--text3)' }}>已完成</span>
                        <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                      </div>
                      {done.map(renderTask)}
                    </>
                  )}
                </>
              )
            }
            return (
              <>
                {periodic.length > 0 && renderGroup('每天的', periodic)}
                {single.length > 0 && renderGroup('一次性的', single)}
              </>
            )
          })()}
        </div>
      </div>

      {editTask && (
        <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'var(--canvas)', overflowY: 'auto', padding: 16 }}>
          <TaskEditor initialType="single" initialDraft={editTask} onAdd={(d) => { updateTask(editTask.id, d); setEditTask(null) }} onCancel={() => setEditTask(null)} />
        </div>
      )}

      {colorTarget && (
        <TaskColorPicker
          current={colorTarget.length === 1 ? tasks.find((t) => t.id === colorTarget[0])?.color : undefined}
          onConfirm={(color) => { colorTarget.forEach((id) => updateTask(id, { color })); setColorTarget(null) }}
          onClose={() => setColorTarget(null)}
        />
      )}

      {remindTarget && (
        <TaskReminderEditor ids={remindTarget} onClose={() => setRemindTarget(null)} />
      )}
    </PageShell>
  )
}
