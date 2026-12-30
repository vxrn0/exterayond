import {createSignal, For, onCleanup, onMount, Show} from 'solid-js';
import PopupElement, {createPopup, useSnitchedPopupContext} from '@components/popups/indexTsx';
import I18n, {i18n, type LangPackKey} from '@lib/langPack';
import {toast, toastNew} from '@components/toast';
import {copyTextToClipboard} from '@helpers/clipboard';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import getPeerTitle from '@components/wrappers/getPeerTitle';
import {exterayondSettings} from '@stores/exterayondSettings';
import {
  analyzePluginSecurity,
  runAiTransform,
  summarizeMessages,
  type AiTransformMode
} from '@lib/exterayondAi';
import styles from './exterayondAiAssistant.module.scss';

export type AiAssistantMode = AiTransformMode | 'summarize' | 'security';

const MODES: ReadonlyArray<{id: AiAssistantMode; labelKey: LangPackKey}> = [
  {id: 'rewrite', labelKey: 'Exterayond.Ai.Mode.Rewrite'},
  {id: 'grammar', labelKey: 'Exterayond.Ai.Mode.Grammar'},
  {id: 'formal', labelKey: 'Exterayond.Ai.Mode.Formal'},
  {id: 'casual', labelKey: 'Exterayond.Ai.Mode.Casual'},
  {id: 'concise', labelKey: 'Exterayond.Ai.Mode.Concise'},
  {id: 'translate', labelKey: 'Exterayond.Ai.Mode.Translate'},
  {id: 'custom', labelKey: 'Exterayond.Ai.Mode.Custom'},
  {id: 'summarize', labelKey: 'Exterayond.Ai.Mode.Summarize'}
];

export interface AiAssistantPopupOptions {
  initialMode?: AiAssistantMode;
  initialText?: string;
  autoRun?: boolean;
  hideInsert?: boolean;
  title?: string;
  onApply?: (text: string) => void;
}

function getComposerText(): string {
  const el = hotReloadGuard.appImManager?.chat?.input?.messageInput;
  return (el?.innerText || el?.textContent || '').trim();
}

async function fetchRecentChatLines(limit = 30): Promise<string[]> {
  const peerId = hotReloadGuard.appImManager?.chat?.peerId;
  if(!peerId || !rootScope.managers) return [];
  const managers = bindManagersToSession(rootScope.managers);
  const result = await managers.appMessagesManager.getHistory({
    peerId,
    offsetId: 0,
    limit,
    backLimit: 0
  });
  const ids = (result.history ?? []).slice().reverse();
  const lines: string[] = [];
  for(const mid of ids) {
    const msg = await managers.appMessagesManager.getMessageByPeer(peerId, mid) as any;
    const text = typeof msg?.message === 'string' ? msg.message.trim() : '';
    if(!text) continue;
    const fromId: PeerId | undefined = msg.fromId ?? (msg.out ? rootScope.myId : peerId);
    let author = 'User';
    if(fromId) {
      try {
        author = (await getPeerTitle({peerId: fromId, plainText: true})) || String(fromId);
      } catch{}
    }
    lines.push(`${author}: ${text}`);
  }
  return lines;
}

export default function showExterayondAiAssistantPopup(options: AiAssistantPopupOptions = {}) {
  createPopup(() => {
    const [mode, setMode] = createSignal<AiAssistantMode>(options.initialMode ?? 'rewrite');
    const [inputText, setInputText] = createSignal(options.initialText ?? '');
    const [targetLang, setTargetLang] = createSignal('English');
    const [customPrompt, setCustomPrompt] = createSignal('');
    const [output, setOutput] = createSignal('');
    const [error, setError] = createSignal('');
    const [running, setRunning] = createSignal(false);
    const {SnitchPopupContext, popupContext} = useSnitchedPopupContext();
    let abortController: AbortController | undefined;

    onCleanup(() => {
      abortController?.abort();
    });

    const loadRecentChat = async() => {
      try {
        const lines = await fetchRecentChatLines(30);
        if(!lines.length) {
          toastNew({langPackKey: 'Exterayond.Ai.NoChatMessages'});
          return;
        }
        setInputText(lines.join('\n'));
      } catch(err) {
        toast(err instanceof Error ? err.message : String(err));
      }
    };

    const run = async() => {
      const text = inputText().trim();
      if(!text) {
        setError(I18n.format('Exterayond.Ai.ErrorEmptyInput', true));
        return;
      }

      abortController?.abort();
      abortController = new AbortController();
      setRunning(true);
      setError('');
      setOutput('');

      const onChunk = (_delta: string, accumulated: string) => {
        setOutput(accumulated);
      };

      try {
        const currentMode = mode();
        let result = '';
        if(currentMode === 'summarize') {
          result = await summarizeMessages(text.split('\n'), onChunk, abortController.signal);
        } else if(currentMode === 'security') {
          result = await analyzePluginSecurity(text, onChunk, abortController.signal);
        } else {
          result = await runAiTransform(
            currentMode,
            text,
            targetLang(),
            customPrompt(),
            onChunk,
            abortController.signal
          );
        }
        setOutput(result);
      } catch(err) {
        if((err as Error)?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        setRunning(false);
      }
    };

    const stop = () => {
      abortController?.abort();
      setRunning(false);
    };

    const handleCopy = () => {
      if(!output()) return;
      copyTextToClipboard(output());
      toastNew({langPackKey: 'TextCopied'});
    };

    const handleInsert = () => {
      const text = output().trim();
      if(!text) return;
      if(options.onApply) {
        options.onApply(text);
        toastNew({langPackKey: 'Exterayond.Ai.Inserted'});
        popupContext()?.hide();
        return;
      }
      const input = hotReloadGuard.appImManager?.chat?.input;
      if(!input) {
        toastNew({langPackKey: 'Exterayond.Ai.NoActiveChat'});
        return;
      }
      input.insertAtCaret(text, undefined, false);
      toastNew({langPackKey: 'Exterayond.Ai.Inserted'});
    };

    onMount(() => {
      if(!options.initialText) {
        if(mode() === 'summarize') {
          void loadRecentChat().then(() => {
            if(options.autoRun && inputText().trim()) void run();
          });
        } else {
          const draft = getComposerText();
          if(draft) setInputText(draft);
        }
      } else if(options.autoRun) {
        void run();
      }
    });

    const isSecurityMode = () => mode() === 'security';

    return (
      <PopupElement class={styles.popup}>
        <SnitchPopupContext />
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>
            {options.title || (isSecurityMode() ? i18n('Exterayond.Ai.Security.Title') : i18n('Exterayond.Ai.Assistant.Title'))}
          </PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <Show when={!exterayondSettings.OEAiEnabled}>
            <div class={styles.notice}>
              {i18n('Exterayond.Ai.DisabledNotice')}{' '}
              <button
                type="button"
                class={styles.btnLink}
                onClick={() => import('@components/popups/exterayondAiSettings').then((m) => m.default())}
              >
                {i18n('Exterayond.Ai.OpenSettings')}
              </button>
            </div>
          </Show>

          <Show when={!isSecurityMode()}>
            <div class={styles.modeBar}>
              <For each={MODES}>{(item) => (
                <button
                  type="button"
                  class={`${styles.modeBtn} ${mode() === item.id ? styles.modeBtnActive : ''}`}
                  onClick={() => setMode(item.id)}
                >
                  {i18n(item.labelKey)}
                </button>
              )}</For>
            </div>
          </Show>

          <Show when={mode() === 'translate'}>
            <div class={styles.fieldGroup}>
              <label class={styles.label} for="oe-ai-target-lang">{i18n('Exterayond.Ai.TargetLang')}</label>
              <input
                id="oe-ai-target-lang"
                type="text"
                class={styles.input}
                value={targetLang()}
                placeholder="English, Spanish, German, Japanese..."
                onInput={(e) => setTargetLang(e.currentTarget.value)}
              />
            </div>
          </Show>

          <Show when={mode() === 'custom'}>
            <div class={styles.fieldGroup}>
              <label class={styles.label} for="oe-ai-custom-prompt">{i18n('Exterayond.Ai.CustomPrompt')}</label>
              <input
                id="oe-ai-custom-prompt"
                type="text"
                class={styles.input}
                value={customPrompt()}
                placeholder={I18n.format('Exterayond.Ai.CustomPrompt.Placeholder', true)}
                onInput={(e) => setCustomPrompt(e.currentTarget.value)}
              />
            </div>
          </Show>

          <div class={styles.fieldGroup}>
            <div class={styles.labelRow}>
              <label class={styles.label} for="oe-ai-input">
                {isSecurityMode() ? i18n('Exterayond.Ai.Security.Source') : i18n('Exterayond.Ai.Input')}
              </label>
              <Show when={!isSecurityMode()}>
                <div class={styles.inlineRow}>
                  <button
                    type="button"
                    class={styles.btnLink}
                    onClick={() => {
                      const draft = getComposerText();
                      if(draft) setInputText(draft);
                      else toastNew({langPackKey: 'Exterayond.Ai.NoComposerText'});
                    }}
                  >
                    {i18n('Exterayond.Ai.LoadComposer')}
                  </button>
                  <button
                    type="button"
                    class={styles.btnLink}
                    onClick={() => void loadRecentChat()}
                  >
                    {i18n('Exterayond.Ai.LoadChat')}
                  </button>
                </div>
              </Show>
            </div>
            <textarea
              id="oe-ai-input"
              class={styles.textarea}
              readOnly={isSecurityMode()}
              value={inputText()}
              placeholder={I18n.format('Exterayond.Ai.Input.Placeholder', true)}
              onInput={(e) => setInputText(e.currentTarget.value)}
            />
          </div>

          <div class={styles.actionRow}>
            <Show
              when={!running()}
              fallback={
                <button type="button" class={`${styles.btn} ${styles.btnDanger}`} onClick={stop}>
                  {i18n('Exterayond.Ai.Stop')}
                </button>
              }
            >
              <button type="button" class={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void run()}>
                {output() ? i18n('Exterayond.Ai.Regenerate') : i18n('Exterayond.Ai.Run')}
              </button>
            </Show>
            <div class={styles.spacer} />
            <button
              type="button"
              class={styles.btn}
              onClick={() => import('@components/popups/exterayondAiSettings').then((m) => m.default())}
            >
              {i18n('Exterayond.Ai.Settings.Short')}
            </button>
          </div>

          <Show when={error()}>
            <div class={styles.errorBanner}>{error()}</div>
          </Show>

          <div class={styles.fieldGroup}>
            <span class={styles.label}>{i18n('Exterayond.Ai.Output')}</span>
            <div class={styles.outputBox}>
              <Show
                when={output()}
                fallback={
                  <span class={styles.outputPlaceholder}>
                    {running() ? i18n('Exterayond.Ai.Thinking') : i18n('Exterayond.Ai.Output.Placeholder')}
                  </span>
                }
              >
                {output()}
              </Show>
            </div>
          </div>

          <div class={styles.actionRow}>
            <button type="button" class={styles.btn} disabled={!output()} onClick={handleCopy}>
              {i18n('Copy')}
            </button>
            <Show when={!options.hideInsert && !isSecurityMode()}>
              <button
                type="button"
                class={`${styles.btn} ${styles.btnPrimary}`}
                disabled={!output()}
                onClick={handleInsert}
              >
                {i18n('Exterayond.Ai.Insert')}
              </button>
            </Show>
          </div>

          <Show when={isSecurityMode()}>
            <div class={styles.notice}>{i18n('Exterayond.Ai.Security.Disclaimer')}</div>
          </Show>
        </PopupElement.Body>
        <PopupElement.Footer>
          <PopupElement.FooterButton langKey="Close" cancel />
        </PopupElement.Footer>
      </PopupElement>
    );
  });
}

if(import.meta.hot) import.meta.hot.accept();
