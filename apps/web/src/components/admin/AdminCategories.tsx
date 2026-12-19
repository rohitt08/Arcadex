import { useState, type FormEvent } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import type { Category, PlatformCatalogState } from '@arcadex/types';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { catalogService, slugify } from '@arcadex/utilities';
import CategoryIcon from '../CategoryIcon';

interface AdminCategoriesProps {
  state: PlatformCatalogState;
  actorName: string;
}

const COLOR_PRESETS = [
  { color: '#7856FF', accentBg: '#EFEAFF' },
  { color: '#FF914D', accentBg: '#FFF0E5' },
  { color: '#EF4D6B', accentBg: '#FEECEF' },
  { color: '#18B47E', accentBg: '#E5F9F2' },
  { color: '#2F9BFF', accentBg: '#E8F4FF' },
  { color: '#E5A61C', accentBg: '#FFF8DF' },
];

const ICON_OPTIONS = ['Puzzle', 'Gamepad2', 'Gauge', 'Compass', 'Brain', 'Crown', 'Trophy', 'Sparkles'];

export default function AdminCategories({ state, actorName }: AdminCategoriesProps) {
  const categories = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('Gamepad2');
  const [color, setColor] = useState('#7856FF');
  const [accentBg, setAccentBg] = useState('#EFEAFF');
  const [sortOrder, setSortOrder] = useState(categories.length + 1);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingId(undefined);
    setName('');
    setSlug('');
    setDescription('');
    setIcon('Gamepad2');
    setColor('#7856FF');
    setAccentBg('#EFEAFF');
    setSortOrder(categories.length + 1);
    setError(null);
    setOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description);
    setIcon(cat.icon);
    setColor(cat.color);
    setAccentBg(cat.accentBg);
    setSortOrder(cat.sortOrder);
    setError(null);
    setOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      catalogService.upsertCategory(
        {
          id: editingId,
          name: name.trim(),
          slug: slugify(slug || name),
          description: description.trim(),
          icon,
          color,
          accentBg,
          sortOrder: Number(sortOrder) || 1,
        },
        actorName,
      );
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save category.');
    }
  };

  const handleDelete = (cat: Category) => {
    setError(null);
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      catalogService.deleteCategory(cat.id, actorName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot delete category.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#20213A]">Category Management</h2>
          <p className="text-sm text-[#585B7A]">
            Organize genres, descriptions, accent palettes, and display order.
          </p>
        </div>
        <button type="button" onClick={openCreate} className={BUTTON_VARIANTS.primary}>
          <Plus className="h-4 w-4" />
          Add Category
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#F7B8C5] bg-[#FEECEF] px-4 py-3 text-xs font-bold text-[#A1233D]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const count = state.games.filter((g) => g.categoryId === cat.id).length;
          return (
            <div key={cat.id} className="ax-card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: cat.accentBg, color: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E1F7] text-[#585B7A] hover:bg-[#EFEAFF] cursor-pointer"
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#F7B8C5] text-[#EF4D6B] hover:bg-[#FEECEF] cursor-pointer"
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <h3 className="font-display mt-3 text-lg font-bold text-[#20213A]">{cat.name}</h3>
              <p className="text-xs font-semibold text-[#8386A3]">
                /category/{cat.slug} · {count} {count === 1 ? 'game' : 'games'}
              </p>
              <p className="mt-2 flex-1 text-sm text-[#585B7A]">{cat.description}</p>
            </div>
          );
        })}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20213A]/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#E5E1F7] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F0EDFB] pb-3">
              <h3 className="font-display text-xl font-bold text-[#20213A]">
                {editingId ? 'Edit Category' : 'Add Category'}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F8F7FF] text-[#585B7A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!editingId) setSlug(slugify(e.target.value));
                    }}
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Slug *</label>
                  <input
                    required
                    value={slug}
                    onChange={(e) => setSlug(slugify(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#20213A]">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Icon</label>
                  <select
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
                  >
                    {ICON_OPTIONS.map((i) => (
                      <option key={i} value={i}>
                        {i}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Sort Order</label>
                  <input
                    type="number"
                    min={1}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#20213A]">Color Palette</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.color}
                      type="button"
                      onClick={() => {
                        setColor(preset.color);
                        setAccentBg(preset.accentBg);
                      }}
                      className={`h-8 w-8 rounded-full border-2 cursor-pointer ${
                        color === preset.color ? 'border-[#20213A] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: preset.color }}
                      aria-label={`Select color ${preset.color}`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className={BUTTON_VARIANTS.ghost}>
                  Cancel
                </button>
                <button type="submit" className={BUTTON_VARIANTS.primary}>
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
