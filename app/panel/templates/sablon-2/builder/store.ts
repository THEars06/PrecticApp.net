import { create } from 'zustand';
import { nanoid } from 'nanoid';
import { createBlock, createDesignFromPreset, createPaletteBlock, defaultSettings } from './presets';
import { PaletteBlockId } from './palette';
import { ensureReadablePadding } from './parsePadding';
import { DeviceMode, PresetId, TemplateBlock, TemplateDesign, TemplateMeta, TemplateSettings } from './types';

const emptyMeta: TemplateMeta = {
  name: '',
  subject: '',
  description: '',
};

const initialDesign = createDesignFromPreset('blank');

function normalizeBlock(block: TemplateBlock): TemplateBlock {
  if (block.type === 'heading') {
    return {
      ...block,
      style: {
        ...block.style,
        padding: ensureReadablePadding(block.style.padding, '14px 10px', 10),
      },
    };
  }
  if (block.type === 'text') {
    return {
      ...block,
      style: {
        ...block.style,
        padding: ensureReadablePadding(block.style.padding, '12px 10px', 10),
      },
    };
  }
  if (block.type === 'gallery') {
    return {
      ...block,
      content: {
        ...block.content,
        images: block.content.images.map((image) => {
          const normalized = { ...image };
          delete normalized.width;
          return normalized;
        }),
      },
      style: {
        ...block.style,
        imageWidth: '100%',
      },
    };
  }
  if (block.type === 'columns') {
    return {
      ...block,
      content: {
        left: block.content.left.map(normalizeBlock),
        right: block.content.right.map(normalizeBlock),
      },
    };
  }
  return block;
}

function normalizeDesign(design: TemplateDesign): TemplateDesign {
  return {
    ...design,
    blocks: design.blocks.map(normalizeBlock),
  };
}

function cloneBlock(block: TemplateBlock): TemplateBlock {
  const cloned = structuredClone(block) as TemplateBlock;
  cloned.id = `${cloned.type}-${nanoid(8)}`;
  if (cloned.type === 'columns') {
    cloned.content.left = cloned.content.left.map(cloneBlock);
    cloned.content.right = cloned.content.right.map(cloneBlock);
  }
  return cloned;
}

type UpdateBlockList = (blocks: TemplateBlock[], index: number) => TemplateBlock[];

function updateBlockList(blocks: TemplateBlock[], id: string, update: UpdateBlockList): TemplateBlock[] {
  const index = blocks.findIndex((block) => block.id === id);
  if (index >= 0) return update(blocks, index);

  for (const [index, block] of blocks.entries()) {
    if (block.type !== 'columns') continue;
    const { left, right } = block.content;
    const nextLeft = updateBlockList(left, id, update);
    const nextRight = nextLeft === left ? updateBlockList(right, id, update) : right;
    if (nextLeft !== left || nextRight !== right) {
      const next = [...blocks];
      next[index] = { ...block, content: { ...block.content, left: nextLeft, right: nextRight } };
      return next;
    }
  }
  return blocks;
}

function moveWithinList(blocks: TemplateBlock[], from: number, to: number): TemplateBlock[] {
  if (to < 0 || to >= blocks.length || from === to) return blocks;
  const next = [...blocks];
  const [block] = next.splice(from, 1);
  next.splice(to, 0, block);
  return next;
}

function findBlock(blocks: TemplateBlock[], id: string | null): TemplateBlock | null {
  if (!id) return null;
  for (const block of blocks) {
    if (block.id === id) return block;
    if (block.type === 'columns') {
      const nested = findBlock([...block.content.left, ...block.content.right], id);
      if (nested) return nested;
    }
  }
  return null;
}

type BuilderState = {
  meta: TemplateMeta;
  design: TemplateDesign;
  selectedId: string | null;
  past: TemplateDesign[];
  future: TemplateDesign[];
  setMeta: (meta: Partial<TemplateMeta>) => void;
  setSettings: (settings: Partial<TemplateSettings>) => void;
  loadDesign: (design: TemplateDesign, meta?: Partial<TemplateMeta>) => void;
  resetFromPreset: (preset: PresetId, settings?: TemplateSettings, meta?: Partial<TemplateMeta>) => void;
  addBlock: (type: PaletteBlockId, beforeId?: string) => void;
  addButtonBelow: (blockId: string) => void;
  moveBlock: (activeId: string, overId: string) => void;
  moveBlockByOffset: (id: string, offset: -1 | 1) => void;
  updateBlock: (id: string, updater: (block: TemplateBlock) => TemplateBlock) => void;
  removeBlock: (id: string) => void;
  duplicateBlock: (id: string) => void;
  selectBlock: (id: string | null) => void;
  undo: () => void;
  redo: () => void;
  selectedBlock: () => TemplateBlock | null;
  deviceMode: DeviceMode;
  setDeviceMode: (mode: DeviceMode) => void;
};

export const useTemplate2Store = create<BuilderState>((set, get) => {
  const commit = (design: TemplateDesign, selectedId = get().selectedId) => {
    set((state) => ({
      design,
      selectedId,
      past: [...state.past, state.design].slice(-40),
      future: [],
    }));
  };

  const editBlockList = (id: string, selectedId: string | null, update: UpdateBlockList) => {
    const design = get().design;
    const blocks = updateBlockList(design.blocks, id, update);
    if (blocks !== design.blocks) commit({ ...design, blocks }, selectedId);
  };

  return {
    meta: emptyMeta,
    design: initialDesign,
    selectedId: null,
    past: [],
    future: [],

    setMeta: (meta) => set((state) => ({ meta: { ...state.meta, ...meta } })),

    setSettings: (settings) => {
      const design = get().design;
      commit({ ...design, settings: { ...design.settings, ...settings } });
    },

    loadDesign: (design, meta) => {
      set({
        design: normalizeDesign(design),
        meta: { ...emptyMeta, ...meta },
        selectedId: null,
        past: [],
        future: [],
      });
    },

    resetFromPreset: (preset, settings = defaultSettings, meta) => {
      set({
        design: createDesignFromPreset(preset, settings),
        meta: { ...emptyMeta, ...meta },
        selectedId: null,
        past: [],
        future: [],
      });
    },

    addBlock: (type, beforeId) => {
      const design = get().design;
      const block = createPaletteBlock(type);
      const blocks = beforeId ? updateBlockList(design.blocks, beforeId, (siblings, index) =>
        [...siblings.slice(0, index), block, ...siblings.slice(index)],
      ) : design.blocks;
      commit({ ...design, blocks: blocks === design.blocks ? [...blocks, block] : blocks }, block.id);
    },

    addButtonBelow: (blockId) => {
      const button = createBlock('button');
      editBlockList(blockId, button.id, (blocks, index) =>
        [...blocks.slice(0, index + 1), button, ...blocks.slice(index + 1)],
      );
    },

    moveBlock: (activeId, overId) => {
      editBlockList(activeId, activeId, (blocks, index) =>
        moveWithinList(blocks, index, blocks.findIndex((block) => block.id === overId)),
      );
    },

    moveBlockByOffset: (id, offset) => {
      editBlockList(id, id, (blocks, index) => moveWithinList(blocks, index, index + offset));
    },

    updateBlock: (id, updater) => {
      editBlockList(id, id, (blocks, index) => {
        const updated = updater(blocks[index]);
        if (updated === blocks[index]) return blocks;
        const next = [...blocks];
        next[index] = updated;
        return next;
      });
    },

    removeBlock: (id) => {
      editBlockList(id, null, (blocks, index) => [...blocks.slice(0, index), ...blocks.slice(index + 1)]);
    },

    duplicateBlock: (id) => {
      const block = findBlock(get().design.blocks, id);
      if (!block) return;
      const cloned = cloneBlock(block);
      editBlockList(id, cloned.id, (blocks, index) =>
        [...blocks.slice(0, index + 1), cloned, ...blocks.slice(index + 1)],
      );
    },

    selectBlock: (id) => set({ selectedId: id }),

    undo: () => {
      const { past, design, future } = get();
      const previous = past[past.length - 1];
      if (!previous) return;
      set({
        design: previous,
        past: past.slice(0, -1),
        future: [design, ...future].slice(0, 40),
        selectedId: null,
      });
    },

    redo: () => {
      const { past, design, future } = get();
      const next = future[0];
      if (!next) return;
      set({
        design: next,
        past: [...past, design].slice(-40),
        future: future.slice(1),
        selectedId: null,
      });
    },

    selectedBlock: () => findBlock(get().design.blocks, get().selectedId),

    deviceMode: 'desktop',
    setDeviceMode: (mode) => set({ deviceMode: mode }),
  };
});
