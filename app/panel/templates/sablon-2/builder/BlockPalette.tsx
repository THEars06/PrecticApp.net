'use client';

import { useDraggable } from '@dnd-kit/core';
import { blockGroups, PaletteBlockId } from './palette';

function PaletteItem({ id, label, onAdd }: { id: PaletteBlockId; label: string; onAdd: (id: PaletteBlockId) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${id}`,
    data: { label },
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={() => onAdd(id)}
      className={`w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-left text-sm font-medium text-gray-800 transition-colors hover:border-[#ae256c] hover:bg-purple-50 ${
        isDragging ? 'opacity-50' : ''
      }`}
    >
      {label}
    </button>
  );
}

export default function BlockPalette({ onAdd }: { onAdd: (id: PaletteBlockId) => void }) {
  return (
    <aside className="flex h-full flex-col overflow-hidden border-r border-gray-200 bg-gray-50">
      <header className="hidden shrink-0 border-b border-gray-200 px-4 py-3 xl:block">
        <h2 className="text-sm font-bold text-gray-900">Bloklar</h2>
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3">
        {blockGroups.map((group) => (
          <section key={group.label}>
            <h3 className="mb-1.5 px-1 text-xs font-semibold text-gray-600">{group.label}</h3>
            <div className="space-y-1.5">
              {group.items.map((item) => <PaletteItem key={item.id} {...item} onAdd={onAdd} />)}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}
