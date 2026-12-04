import React, { useMemo, useRef, useState } from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useOverlayZIndex } from '../context/OverlayContext';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  ariaLabel?: string;
  id?: string;
  className?: string;
  searchable?: boolean;
}

const EMPTY_SENTINEL = '__EMPTY_VALUE__';

export function Select({
  value,
  onValueChange,
  options,
  placeholder = 'Select an option',
  disabled = false,
  error,
  ariaLabel,
  id,
  className = '',
  searchable,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const overlayZ = useOverlayZIndex();

  const showSearch = searchable ?? options.length > 8;

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) => ({
        ...opt,
        internalValue: opt.value === '' ? EMPTY_SENTINEL : opt.value,
      })),
    [options],
  );

  const filteredOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [normalizedOptions, searchTerm]);

  const internalSelected = value === '' ? (options.some((o) => o.value === '') ? EMPTY_SENTINEL : '') : value;

  return (
    <div className={`w-full ${className}`}>
      <SelectPrimitive.Root
        value={internalSelected || undefined}
        onValueChange={(val) => onValueChange(val === EMPTY_SENTINEL ? '' : val)}
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) setSearchTerm('');
        }}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          id={id}
          aria-label={ariaLabel}
          aria-invalid={Boolean(error)}
          className={`group relative flex items-center w-full h-[44px] bg-[#0e0b1a] rounded-[12px] pl-[14px] pr-[40px] text-sm text-[#f3f0ff] text-left appearance-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8b5cf6]/35 focus-visible:border-[#8b5cf6] disabled:opacity-50 disabled:cursor-not-allowed data-[placeholder]:text-academy-muted ${
            error
              ? 'border border-red-500/80'
              : 'border border-[#2a2347] hover:border-[#8b5cf6]'
          }`}
        >
          <span className="truncate block w-full">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown
              className="w-4 h-4 text-[#c4b5fd] absolute right-[14px] top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-150 group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            collisionPadding={8}
            style={{ zIndex: overlayZ }}
            className="w-[var(--radix-select-trigger-width)] min-w-[200px] bg-[#1b1632] border border-[#2a2347] rounded-[12px] shadow-card overflow-hidden"
          >
            {showSearch && (
              <div className="p-2 border-b border-[#2a2347]">
                <div className="flex items-center gap-2 rounded-lg bg-[#0e0b1a] border border-[#2a2347] px-2.5 h-9 focus-within:border-[#8b5cf6]">
                  <Search className="w-3.5 h-3.5 text-academy-muted shrink-0" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Escape' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
                        e.stopPropagation();
                      }
                    }}
                    placeholder="Search options..."
                    aria-label="Filter options"
                    className="w-full bg-transparent text-xs text-academy-text placeholder:text-academy-muted focus:outline-none"
                  />
                </div>
              </div>
            )}

            <SelectPrimitive.Viewport className="p-1 max-h-[280px] overflow-y-auto">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-academy-muted text-center">
                  No matching options
                </div>
              ) : (
                filteredOptions.map((opt) => (
                  <SelectPrimitive.Item
                    key={opt.internalValue}
                    value={opt.internalValue}
                    disabled={opt.disabled}
                    className="relative flex items-center justify-between h-[40px] pl-3 pr-9 rounded-lg text-sm text-academy-text cursor-pointer select-none outline-none data-[highlighted]:bg-[#8b5cf6]/25 data-[highlighted]:text-white data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
                  >
                    <SelectPrimitive.ItemText>
                      <span className="truncate block">{opt.label}</span>
                    </SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator className="absolute right-3 flex items-center justify-center text-[#c4b5fd]">
                      <Check className="w-4 h-4" />
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))
              )}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>

      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  );
}

