import { Command } from 'cmdk';
import {
  BookOpen,
  Home,
  LogOut,
  Moon,
  Search,
  Sun,
  Type,
  Users,
} from 'lucide-react';
import { Dialog } from 'radix-ui';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { classLabel, useCatalog } from '@/api/catalog';
import { slugify } from '@/lib/format';
import { textSizes, textSpacings } from '@/theme/appearance';
import type { Appearance } from '@/theme/appearance';

export type PaletteItem = {
  id: string;
  group: string;
  label: string;
  to: string;
  meta?: string;
  keywords?: string[];
  icon?: ReactNode;
};
type CommandItem = Omit<PaletteItem, 'to'> & { run: () => void };
type Registrations = Map<symbol, readonly PaletteItem[]>;
const PaletteRegistry = createContext<
  (key: symbol, items?: readonly PaletteItem[]) => void
>(() => {});
const searchLabel = 'Tìm lớp, lab, bài nộp';

export function usePaletteItems(items: readonly PaletteItem[]) {
  const register = useContext(PaletteRegistry);
  useEffect(() => {
    const key = Symbol();
    register(key, items);
    return () => register(key);
  }, [items, register]);
}

export function CommandPalette({
  appearance,
  onLogout,
  sidebarOpen = true,
  children,
}: {
  appearance: Appearance;
  onLogout: () => void;
  sidebarOpen?: boolean;
  children: (search: ReactNode) => ReactNode;
}) {
  const navigate = useNavigate();
  const { classes } = useCatalog();
  const [open, setOpen] = useState(false);
  const [registrations, setRegistrations] = useState<Registrations>(
    () => new Map(),
  );
  const register = useMemo(
    () => (key: symbol, items?: readonly PaletteItem[]) => {
      setRegistrations((current) => {
        const next = new Map(current);
        if (items) next.set(key, items);
        else next.delete(key);
        return next;
      });
    },
    [],
  );
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const shortcut = mac ? '⌘K' : 'Ctrl K';

  useEffect(() => {
    function toggle(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== 'k'
      )
        return;
      if (document.querySelector('[role="alertdialog"]')) return;
      event.preventDefault();
      if (!event.repeat) setOpen((current) => !current);
    }
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, []);

  const items = new Map<string, CommandItem[]>();
  function add(item: CommandItem) {
    const group = items.get(item.group) ?? [];
    group.push(item);
    items.set(item.group, group);
  }

  for (const entry of classes) {
    if (entry.list.state === 'ready')
      for (const lab of entry.list.labs) {
        add({
          id: `lab-${lab.id}`,
          group: 'Lab',
          label: lab.title,
          meta: classLabel(entry),
          icon: <BookOpen className="icon" aria-hidden />,
          run: () => navigate(`/labs/${encodeURIComponent(lab.id)}`),
        });
      }
  }
  for (const entries of registrations.values())
    for (const entry of entries) {
      add({ ...entry, run: () => navigate(entry.to) });
    }
  for (const entry of classes) {
    add({
      id: `class-${entry.id}`,
      group: 'Lớp',
      label: classLabel(entry),
      ...(entry.list.state === 'ready' && {
        meta: `${entry.list.labs.length} lab`,
      }),
      icon: <Users className="icon" aria-hidden />,
      run: () => navigate(`/classes/${encodeURIComponent(entry.id)}`),
    });
  }
  add({
    id: 'home',
    group: 'Lệnh',
    label: 'Về trang đầu',
    icon: <Home className="icon" aria-hidden />,
    run: () => navigate('/'),
  });
  const dark = appearance.theme === 'dark';
  add({
    id: 'theme',
    group: 'Lệnh',
    label: dark ? 'Bật giao diện sáng' : 'Bật giao diện tối',
    icon: dark ? (
      <Sun className="icon" aria-hidden />
    ) : (
      <Moon className="icon" aria-hidden />
    ),
    run: appearance.toggleTheme,
  });
  add({
    id: 'reading',
    group: 'Lệnh',
    label: 'Đổi font',
    icon: <Type className="icon" aria-hidden />,
    run: appearance.cycleFont,
  });
  add({
    id: 'logout',
    group: 'Lệnh',
    label: 'Đăng xuất',
    icon: <LogOut className="icon" aria-hidden />,
    run: onLogout,
  });
  for (const size of Object.keys(textSizes) as (keyof typeof textSizes)[]) {
    add({
      id: 'text-size-' + size,
      group: 'Hiển thị',
      label: 'Cỡ chữ: ' + textSizes[size],
      ...(size === appearance.textSize && { meta: 'Đang dùng' }),
      run: () => appearance.changeTextSize(size),
    });
  }
  for (const spacing of Object.keys(
    textSpacings,
  ) as (keyof typeof textSpacings)[]) {
    add({
      id: 'text-spacing-' + spacing,
      group: 'Hiển thị',
      label: 'Khoảng cách chữ: ' + textSpacings[spacing],
      ...(spacing === appearance.textSpacing && { meta: 'Đang dùng' }),
      run: () => appearance.changeTextSpacing(spacing),
    });
  }

  return (
    <PaletteRegistry.Provider value={register}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        {children(
          <Dialog.Trigger
            className="sidebar-button search-trigger h-9 shrink-0 text-muted-foreground"
            aria-label={searchLabel}
            title={searchLabel}
          >
            <Search className="icon" aria-hidden />
            {sidebarOpen && (
              <>
                <span className="flex-1">Tìm kiếm</span>
                <kbd className="keycap ml-auto">{shortcut}</kbd>
              </>
            )}
          </Dialog.Trigger>,
        )}
        <Dialog.Portal>
          <div className="overlay" aria-hidden />
          <Dialog.Content
            className="palette raised-surface"
            aria-describedby={undefined}
          >
            <Dialog.Title className="sr-only">Tìm nhanh</Dialog.Title>
            <Command
              label={searchLabel}
              filter={(value, query, keywords) =>
                slugify([value, ...(keywords ?? [])].join(' ')).includes(
                  slugify(query),
                )
                  ? 1
                  : 0
              }
            >
              <div className="palette-query flex h-[52px] items-center gap-2 px-4">
                <Search className="icon" aria-hidden />
                <Command.Input
                  className="min-w-0 flex-1 text-sm"
                  placeholder={`${searchLabel}…`}
                />
                <kbd className="keycap">Esc</kbd>
              </div>
              <Command.List className="max-h-[min(55vh,360px)] overflow-y-auto">
                <Command.Empty className="p-5 text-muted-foreground">
                  Không tìm thấy
                </Command.Empty>
                {[...items].map(([group, entries]) => (
                  <Command.Group
                    heading={group}
                    key={group}
                    className="palette-group"
                  >
                    {entries.map(({ id, label, icon, meta, keywords, run }) => (
                      <Command.Item
                        key={id}
                        value={id}
                        keywords={[label, meta ?? '', ...(keywords ?? [])]}
                        className="palette-item"
                        onSelect={() => {
                          setOpen(false);
                          run();
                        }}
                      >
                        {icon}
                        <span>{label}</span>
                        {meta && (
                          <span className="ml-auto text-xs text-muted-foreground">
                            {meta}
                          </span>
                        )}
                      </Command.Item>
                    ))}
                  </Command.Group>
                ))}
              </Command.List>
              <div className="flex flex-wrap gap-4 border-t border-border bg-muted px-4 py-2 text-xs text-muted-foreground">
                <span>
                  <kbd className="keycap">↑</kbd>{' '}
                  <kbd className="keycap">↓</kbd> chọn
                </span>
                <span>
                  <kbd className="keycap">Enter</kbd> mở
                </span>
                <span>
                  <kbd className="keycap">Esc</kbd> đóng
                </span>
                <span className="ml-auto">Chỉ tìm trong dữ liệu đã tải</span>
              </div>
            </Command>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </PaletteRegistry.Provider>
  );
}
