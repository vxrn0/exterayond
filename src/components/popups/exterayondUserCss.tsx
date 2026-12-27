import {createMemo, createSignal, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import I18n, {i18n, LangPackKey} from '@lib/langPack';
import {toastNew} from '@components/toast';
import {exterayondSettings} from '@stores/exterayondSettings';
import {
  exportUserCssFile,
  getUserCss,
  importUserCssFile,
  isSafeCssMode,
  setUserCss,
  setUserCssEnabled,
  USER_CSS_MAX_BYTES,
  USER_CSS_PRESETS,
  validateUserCss
} from '@lib/exterayondUserCss';
import styles from './exterayondUserCss.module.scss';

export default function showExterayondUserCssPopup() {
  createPopup(() => {
    const [draft, setDraft] = createSignal(getUserCss());
    const [presetId, setPresetId] = createSignal('');
    let lineNumbersRef: HTMLDivElement | undefined;
    let textareaRef: HTMLTextAreaElement | undefined;

    const validation = createMemo(() => validateUserCss(draft()));
    const lineCount = createMemo(() => Math.max(1, draft().split('\n').length));
    const byteSize = createMemo(() => new TextEncoder().encode(draft()).byteLength);
    const lineNumbersText = createMemo(() => {
      const count = lineCount();
      const lines: string[] = [];
      for(let i = 1; i <= count; i++) lines.push(String(i));
      return lines.join('\n');
    });

    const applyDraft = () => {
      const result = setUserCss(draft());
      if(!result.ok) {
        toastNew({langPackKey: 'Exterayond.UserCss.SaveFailed', langPackArguments: [result.error || '']});
        return;
      }
      toastNew({langPackKey: 'Exterayond.UserCss.Applied'});
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        applyDraft();
        return;
      }
      if(event.key === 'Tab' && textareaRef) {
        event.preventDefault();
        const start = textareaRef.selectionStart;
        const end = textareaRef.selectionEnd;
        const value = draft();
        const next = value.slice(0, start) + '  ' + value.slice(end);
        setDraft(next);
        queueMicrotask(() => {
          textareaRef!.selectionStart = textareaRef!.selectionEnd = start + 2;
        });
      }
    };

    const applyPreset = (id: string) => {
      setPresetId(id);
      const preset = USER_CSS_PRESETS.find((p) => p.id === id);
      if(!preset) return;
      const current = draft().trim();
      setDraft(current ? `${current}\n\n${preset.css}` : preset.css);
    };

    const handleImport = async() => {
      const content = await importUserCssFile();
      if(content === undefined) return;
      setDraft(content);
      toastNew({langPackKey: 'Exterayond.UserCss.Imported'});
    };

    const safeMode = isSafeCssMode();

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.UserCss.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <Show when={safeMode}>
            <div class={`${styles.banner} ${styles.safeBanner}`}>
              {i18n('Exterayond.UserCss.SafeModeActive')}
            </div>
          </Show>
          <div class={styles.banner}>
            <span>
              {i18n('Exterayond.UserCss.RecoveryHint')}{' '}
              <code>?safecss=1</code>
            </span>
          </div>
          <div class={styles.toolbar}>
            <div class={styles.toggleWrap}>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings.OEDesktopUserCssEnabled}
                onChange={(value) => setUserCssEnabled(value)}
              />
              <span>{i18n('Exterayond.UserCss.Enable')}</span>
            </div>
            <select
              class={styles.presetSelect}
              value={presetId()}
              onChange={(e) => {
                applyPreset(e.currentTarget.value);
                e.currentTarget.value = '';
                setPresetId('');
              }}
              aria-label="Presets"
            >
              <option value="">{i18n('Exterayond.UserCss.InsertPreset')}</option>
              {USER_CSS_PRESETS.map((preset) => (
                <option value={preset.id}>{i18n(preset.labelKey as LangPackKey)}</option>
              ))}
            </select>
            <button type="button" class={styles.toolBtn} onClick={handleImport}>
              {i18n('Exterayond.UserCss.Import')}
            </button>
            <button type="button" class={styles.toolBtn} onClick={() => exportUserCssFile(draft())}>
              {i18n('Exterayond.UserCss.Export')}
            </button>
            <button type="button" class={styles.toolBtn} onClick={() => setDraft('')}>
              {i18n('Exterayond.UserCss.Clear')}
            </button>
          </div>
          <div class={styles.editorWrap}>
            <div class={styles.lineNumbers} ref={lineNumbersRef} aria-hidden="true">
              {lineNumbersText()}
            </div>
            <textarea
              ref={textareaRef}
              class={styles.textarea}
              dir="ltr"
              spellcheck={false}
              autocomplete="off"
              autocapitalize="off"
              placeholder={I18n.format('Exterayond.UserCss.Placeholder', true)}
              value={draft()}
              onInput={(e) => setDraft(e.currentTarget.value)}
              onKeyDown={handleKeyDown}
              onScroll={(e) => {
                if(lineNumbersRef) lineNumbersRef.scrollTop = e.currentTarget.scrollTop;
              }}
            />
          </div>
          <div class={styles.statusBar}>
            <span class={validation().valid ? styles.statusOk : styles.statusError}>
              {validation().valid ?
                i18n('Exterayond.UserCss.Valid') :
                i18n('Exterayond.UserCss.SyntaxError', [
                  validation().error?.line ? `L${validation().error.line}:${validation().error.column ?? 1} ` : '',
                  validation().error?.message || ''
                ])}
            </span>
            <span class={styles.statusMeta}>
              {`${lineCount()} lines · ${(byteSize() / 1024).toFixed(1)} / ${Math.round(USER_CSS_MAX_BYTES / 1024)} KB`}
            </span>
          </div>
        </PopupElement.Body>
        <PopupElement.Footer>
          <PopupElement.FooterButton
            langKey="Cancel"
            cancel
          />
          <PopupElement.FooterButton
            langKey="Apply"
            callback={applyDraft}
          />
        </PopupElement.Footer>
      </PopupElement>
    );
  });
}
