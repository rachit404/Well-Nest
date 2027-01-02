'use client';

import { Children, forwardRef, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactElement } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cx } from '@/lib/utils/cx';

const controlBase =
  'w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 aria-[invalid=true]:border-danger';

export function TextInput({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cx(controlBase, 'h-9', className)} {...props} />;
}

type SelectInputProps = ComponentProps<'select'> & { placement?: 'above' | 'below' };

export const SelectInput = forwardRef<HTMLSelectElement, SelectInputProps>(function SelectInput(
  {
    className,
    children,
    placement = 'below',
    id,
    name,
    value,
    defaultValue,
    disabled,
    required,
    onChange,
    onBlur,
    onInvalid,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    ...selectProps
  },
  forwardedRef,
) {
  const generatedId = useId();
  const listboxId = `${generatedId}-options`;
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(String(defaultValue ?? ''));
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedValue = isControlled ? String(value) : uncontrolledValue;
  const options = Children.toArray(children).filter(
    (child): child is ReactElement<ComponentProps<'option'>> =>
      isValidElement<ComponentProps<'option'>>(child) && child.type === 'option',
  );
  const enabledIndices = options.flatMap((option, index) => (option.props.disabled ? [] : [index]));
  const selectedIndex = options.findIndex((option) => String(option.props.value ?? '') === selectedValue);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const handleSelectChange: NonNullable<ComponentProps<'select'>['onChange']> = (event) => {
    if (!isControlled) setUncontrolledValue(event.currentTarget.value);
    onChange?.(event);
  };

  const setSelectRef = (node: HTMLSelectElement | null) => {
    selectRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };

  const markTouched = () => {
    if (selectRef.current) {
      selectRef.current.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
        markTouched();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [isOpen]);

  // Keep the menu inside its form/dialog, above scrollable tables and sticky footers.
  useLayoutEffect(() => {
    const menu = listRef.current;
    const trigger = buttonRef.current;
    if (!isOpen || !menu || !trigger || !menu.showPopover) return;
    menu.popover = 'manual';
    menu.showPopover();
    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const above = rect.top - 12;
      const below = window.innerHeight - rect.bottom - 12;
      const up = placement === 'above' ? above >= 120 || above > below : below < 160 && above > below;
      const width = Math.min(Math.max(rect.width, 150), window.innerWidth - 16);
      Object.assign(menu.style, {
        position: 'fixed', inset: 'auto', margin: '0', width: width + 'px',
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) + 'px',
        maxHeight: Math.max(0, Math.min(240, up ? above : below)) + 'px',
        top: up ? 'auto' : rect.bottom + 4 + 'px',
        bottom: up ? window.innerHeight - rect.top + 4 + 'px' : 'auto',
      });
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      if (menu.matches(':popover-open')) menu.hidePopover();
    };
  }, [isOpen, placement]);

  useLayoutEffect(() => {
    if (isOpen) listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  const selectOption = (index: number) => {
    const option = options[index];
    if (!option || option.props.disabled) return;
    const nextValue = String(option.props.value ?? '');
    if (!isControlled) setUncontrolledValue(nextValue);
    if (selectRef.current && selectRef.current.value !== nextValue) {
      selectRef.current.value = nextValue;
      selectRef.current.dispatchEvent(new Event('change', { bubbles: true }));
    }
    setIsOpen(false);
    buttonRef.current?.focus();
    markTouched();
  };

  const moveActiveOption = (step: number) => {
    const currentEnabledIndex = enabledIndices.indexOf(activeIndex);
    const nextPosition = Math.min(
      Math.max(currentEnabledIndex + step, 0),
      enabledIndices.length - 1,
    );
    setActiveIndex(enabledIndices[nextPosition] ?? 0);
  };

  const onTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setActiveIndex(enabledIndices.includes(selectedIndex) ? selectedIndex : (enabledIndices[0] ?? 0));
        setIsOpen(true);
      } else {
        moveActiveOption(event.key === 'ArrowDown' ? 1 : -1);
      }
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && isOpen) {
      event.preventDefault();
      selectOption(activeIndex);
      return;
    }
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setIsOpen(false);
      return;
    }
    if (event.key === 'Tab') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        aria-required={required || undefined}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={isOpen ? `${listboxId}-${activeIndex}` : undefined}
        disabled={disabled}
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            setActiveIndex(enabledIndices.includes(selectedIndex) ? selectedIndex : (enabledIndices[0] ?? 0));
            setIsOpen(true);
          }
        }}
        onKeyDown={onTriggerKeyDown}
        onBlur={(event) => {
          const nextTarget = event.relatedTarget;
          if (!(nextTarget instanceof Node) || !rootRef.current?.contains(nextTarget)) {
            setIsOpen(false);
            markTouched();
          }
        }}
        className={cx(
          controlBase,
          'flex h-9 cursor-pointer items-center justify-between gap-2 pr-2 text-left',
          className,
        )}
      >
        <span className={cx('min-w-0 truncate', !selectedOption && 'text-muted-foreground')}>
          {selectedOption?.props.children ?? 'Select an option'}
        </span>
        <ChevronDown aria-hidden="true" className={cx('size-4 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
      </button>
      {/* Keep the button first so an enclosing label targets the custom control. */}
      <select
        ref={setSelectRef}
        name={name}
        value={selectedValue}
        disabled={disabled}
        required={required}
        onChange={handleSelectChange}
        onBlur={onBlur}
        onInvalid={(event) => {
          event.preventDefault();
          onInvalid?.(event);
          buttonRef.current?.focus();
          setIsOpen(true);
        }}
        tabIndex={-1}
        aria-hidden="true"
        role="presentation"
        {...selectProps}
        hidden
        inert
        onClick={event => event.preventDefault()}
      >
        {children}
      </select>
      {isOpen ? (
        <div
          ref={listRef}
          id={listboxId}
          role="listbox"
          onClick={event => event.preventDefault()}
          aria-label={ariaLabel}
          className={cx('absolute z-50 max-h-[min(15rem,35dvh)] w-full overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-lg',
            placement === 'above' ? 'bottom-full mb-1' : 'top-full mt-1')}
        >
          {options.map((option, index) => {
            const optionValue = String(option.props.value ?? '');
            const isSelected = optionValue === selectedValue;
            const isActive = index === activeIndex;
            return (
              <div
                key={`${optionValue}-${index}`}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={option.props.disabled || undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(index)}
                className={cx(
                  'flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-1.5 text-sm',
                  isSelected ? 'bg-accent-soft text-foreground' : 'text-foreground hover:bg-muted',
                  isActive && 'outline-2 outline-accent',
                  option.props.disabled && 'pointer-events-none opacity-50',
                )}
              >
                <span className="min-w-0 truncate">{option.props.children}</span>
                {isSelected ? <Check aria-hidden="true" className="size-4 shrink-0 text-accent" /> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
});

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cx(controlBase, 'min-h-24 py-2', className)} {...props} />;
}

type CheckboxFieldProps = Omit<ComponentProps<'input'>, 'type'> & { label: string };

export function CheckboxField({ label, className, ...props }: CheckboxFieldProps) {
  return (
    <label className={cx('inline-flex items-center gap-2 text-sm', className)}>
      <input type="checkbox" className="size-4 accent-accent" {...props} />
      {label}
    </label>
  );
}
