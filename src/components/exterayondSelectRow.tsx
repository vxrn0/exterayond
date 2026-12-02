import {createEffect, createMemo, createSignal} from 'solid-js';
import Row from '@components/rowTsx';
import {createButtonMenuSelect} from '@components/buttonMenuSelect';
import {IconTsx} from '@components/iconTsx';
import {i18n, LangPackKey} from '@lib/langPack';

export type ExterayondSelectOption<T extends number | string | boolean> = {
  value: T;
  label: LangPackKey;
};

export type ExterayondSelectRowProps<T extends number | string | boolean> = {
  title: LangPackKey;
  subtitle?: LangPackKey;
  value: T;
  options: ReadonlyArray<ExterayondSelectOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
};

/**
 * Web K-native discrete selector row: displays the current choice on the right
 * of the row title and opens a floating `ButtonMenuSelect` menu anchored to
 * the row on click.
 */
export function ExterayondSelectRow<T extends number | string | boolean>(props: ExterayondSelectRowProps<T>) {
  let rowEl: HTMLElement | undefined;
  const [menuOpen, setMenuOpen] = createSignal(false);

  const currentOption = createMemo(() => (
    props.options.find((option) => option.value === props.value) ?? props.options[0]
  ));

  const {open, close} = createButtonMenuSelect<ExterayondSelectOption<T>>({
    direction: 'bottom-left',
    floatingDirection: 'bottom-end',
    floatingOptions: {flip: true, constrainHeight: true},
    single: true,
    get value() {
      const current = currentOption();
      return current ? [current] : [];
    },
    get options() {
      return [...props.options];
    },
    optionKey: (option) => `${typeof option.value}:${String(option.value)}`,
    onValueChange: (selected) => {
      const next = selected[0];
      if(next !== undefined) {
        props.onChange(next.value);
      }
    },
    onToggleMenu: setMenuOpen,
    renderOption: (params) => (
      <>
        <div class="btn-menu-item-text">{i18n(params.option.label)}</div>
        {params.chosen && <IconTsx icon="check" class="btn-menu-item-icon-right" />}
      </>
    )
  });

  createEffect(() => {
    if(props.disabled) {
      close();
    }
    rowEl?.setAttribute('aria-expanded', String(menuOpen()));
  });

  return (
    <Row
      ref={(el) => {
        rowEl = el;
        el.setAttribute('aria-haspopup', 'listbox');
        el.setAttribute('aria-expanded', String(menuOpen()));
      }}
      class="exterayond-select-row"
      disabled={props.disabled}
      clickable={(event) => {
        if(props.disabled) return;
        const target = rowEl ?? (event?.currentTarget as HTMLElement | undefined);
        if(target) {
          void open(target);
        }
      }}
    >
      <Row.Title
        titleRight={currentOption() ? i18n(currentOption()!.label) : undefined}
        titleRightSecondary
      >
        {i18n(props.title)}
      </Row.Title>
      {props.subtitle && <Row.Subtitle>{i18n(props.subtitle)}</Row.Subtitle>}
    </Row>
  );
}

export default ExterayondSelectRow;
