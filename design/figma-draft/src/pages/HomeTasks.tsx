import { type FC, useState } from 'react';
import { Plus, CheckSquare, Square, Clock, RotateCcw } from 'lucide-react';
import { Card, SectionHeader, StatPill, TabBar } from '../components/ui';
import { HOME_TASKS } from '../data/mockData';

const STATUS_CONFIG: Record<string, { label: string; chip: string; bg: string; color: string }> = {
  'Todo':        { label: 'To Do',      chip: 'chip-slate',   bg: 'var(--muted)',          color: 'var(--muted-foreground)' },
  'In Progress': { label: 'In Progress',chip: 'chip-blue',    bg: 'var(--blue-lt)',         color: '#3b82f6'                  },
  'Done':        { label: 'Done',       chip: 'chip-emerald', bg: 'var(--primary-subtle)',  color: 'var(--primary)'           },
  'Skipped':     { label: 'Skipped',    chip: 'chip-amber',   bg: 'var(--amber-lt)',        color: 'var(--amber)'             },
};

const PRIORITY_DOT: Record<string, string> = {
  High:   'var(--red)',
  Medium: 'var(--orange)',
  Low:    '#3b82f6',
};

const HomeTasks: FC = () => {
  const [tasks, setTasks] = useState(HOME_TASKS);
  const [tab, setTab] = useState('Today');
  const [filter, setFilter] = useState('All');

  const toggle = (id: string) => {
    setTasks(prev => prev.map(t =>
      t.id === id ? { ...t, status: t.status === 'Done' ? 'Todo' : 'Done' } : t
    ));
  };

  const todoCount = tasks.filter(t => t.status === 'Todo' || t.status === 'In Progress').length;
  const doneCount = tasks.filter(t => t.status === 'Done').length;
  const highPriority = tasks.filter(t => t.priority === 'High' && t.status !== 'Done').length;

  const categories = ['All', ...Array.from(new Set(tasks.map(t => t.category)))];

  const filtered = tasks.filter(t => {
    if (filter !== 'All' && t.category !== filter) return false;
    if (tab === 'Today')    return t.dueDate <= '2026-07-29';
    if (tab === 'Upcoming') return t.dueDate > '2026-07-29';
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader
        title="Home Tasks"
        subtitle="Household chores and recurring home duties"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <TabBar tabs={['Today', 'Upcoming', 'All']} active={tab} onChange={setTab} />
            <button className="btn-primary"><Plus size={13} /> Add Task</button>
          </div>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        <StatPill label="Pending"      value={String(todoCount)}  color="var(--orange)" bg="var(--orange-lt)"     />
        <StatPill label="Completed"    value={String(doneCount)}  color="var(--primary)" bg="var(--primary-subtle)" />
        <StatPill label="High Priority" value={String(highPriority)} color="var(--red)"  bg="var(--red-lt)"        />
      </div>

      {/* Category filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {categories.map(cat => (
          <button key={cat} onClick={() => setFilter(cat)} style={{
            padding: '5px 12px', borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: 'pointer',
            border: `1px solid ${filter === cat ? 'var(--primary)' : 'var(--border)'}`,
            background: filter === cat ? 'var(--primary-subtle)' : 'var(--card)',
            color: filter === cat ? 'var(--primary-vivid)' : 'var(--muted-foreground)',
            transition: 'all 0.15s',
          }}>{cat}</button>
        ))}
      </div>

      {/* Task list */}
      <Card padding={0}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Tasks</div>
          <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{filtered.length} tasks</span>
        </div>
        {filtered.length === 0 && (
          <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--muted-foreground)', fontSize: 13 }}>
            No tasks here. All caught up! 🎉
          </div>
        )}
        {filtered.map((task, i) => {
          const done = task.status === 'Done';
          return (
            <div key={task.id} className="tr-hover" style={{
              display: 'flex', alignItems: 'center', gap: 14, padding: '13px 18px',
              borderBottom: i < filtered.length - 1 ? '1px solid var(--border-subtle)' : 'none',
              opacity: done ? 0.6 : 1, transition: 'opacity 0.2s',
            }}>
              {/* Checkbox */}
              <button onClick={() => toggle(task.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: done ? 'var(--primary)' : 'var(--border)', padding: 0, flexShrink: 0 }}>
                {done ? <CheckSquare size={20} /> : <Square size={20} />}
              </button>

              {/* Icon */}
              <div style={{ width: 36, height: 36, borderRadius: 9, background: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>
                {task.icon}
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)', textDecoration: done ? 'line-through' : 'none' }}>
                    {task.name}
                  </div>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: PRIORITY_DOT[task.priority], display: 'inline-block', flexShrink: 0 }} title={task.priority + ' priority'} />
                  <span className={`chip ${STATUS_CONFIG[task.status]?.chip ?? 'chip-slate'}`}>{STATUS_CONFIG[task.status]?.label ?? task.status}</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span>{task.category}</span>
                  <span>·</span>
                  <span>{task.location}</span>
                  <span>·</span>
                  <span>👤 {task.assignedTo}</span>
                  {task.frequency !== 'Once' && (
                    <>
                      <span>·</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><RotateCcw size={10} />{task.frequency}</span>
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--muted-foreground)', fontSize: 12 }}>
                <Clock size={12} />
                <span>{task.dueDate}</span>
              </div>
            </div>
          );
        })}
      </Card>

      {/* Completion progress */}
      {tasks.length > 0 && (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Overall Progress</div>
            <div style={{ fontSize: 13, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: 'var(--primary)' }}>
              {Math.round((doneCount / tasks.length) * 100)}%
            </div>
          </div>
          <div className="pbar" style={{ height: 10 }}>
            <div className="pbar-fill" style={{ width: `${(doneCount / tasks.length) * 100}%`, background: 'var(--primary)' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 12, color: 'var(--muted-foreground)' }}>
            <span>{doneCount} completed</span>
            <span>{todoCount} remaining</span>
          </div>
        </Card>
      )}
    </div>
  );
};

export default HomeTasks;
