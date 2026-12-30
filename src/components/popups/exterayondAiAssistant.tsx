import {createMemo, createSignal, For, onCleanup, onMount, Show} from 'solid-js';
import PopupElement, {createPopup, useSnitchedPopupContext} from '@components/popups/indexTsx';
import I18n, {i18n, type LangPackKey} from '@lib/langPack';
import {toast, toastNew} from '@components/toast';
import {copyTextToClipboard} from '@helpers/clipboard';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import getPeerTitle from '@components/wrappers/getPeerTitle';
import {exterayondSettings} from '@stores/exterayondSettings';
import type {MessageEntity} from '@layer';
import {
  analyzePluginSecurity,
  clearAiConversations,
  createAiConversation,
  deleteAiConversation,
  loadAiConversations,
  loadAiRoles,
  renameAiConversation,
  runAiTransform,
  summarizeMessages,
  upsertAiConversation,
  type AiConversation,
  type AiRoleConfig,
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

    const [roles, setRoles] = createSignal<AiRoleConfig[]>(loadAiRoles());
    const [activeRoleId, setActiveRoleId] = createSignal(exterayondSettings.OEAiActiveRoleId || '');

    const initialConversations = loadAiConversations();
    const [conversations, setConversations] = createSignal<AiConversation[]>(initialConversations);
    const [activeConvId, setActiveConvId] = createSignal<string>(initialConversations[0]?.id ?? '');
    const [renaming, setRenaming] = createSignal(false);
    const [renameDraft, setRenameDraft] = createSignal('');

    const {SnitchPopupContext, popupContext} = useSnitchedPopupContext();
    let abortController: AbortController | undefined;

    onCleanup(() => {
      abortController?.abort();
    });

    const activeConversation = createMemo(() =>
      conversations().find((c) => c.id === activeConvId()) ?? null
    );

    const handleNewChat = () => {
      const conv = createAiConversation('New Chat', activeRoleId() || undefined);
      const next = upsertAiConversation(conv);
      setConversations(next);
      setActiveConvId(conv.id);
      setOutput('');
      setError('');
      setRenaming(false);
    };

    const handleSwitchChat = (id: string) => {
      setActiveConvId(id);
      setRenaming(false);
      const conv = conversations().find((c) => c.id === id);
      if(conv) {
        if(conv.roleId !== undefined) setActiveRoleId(conv.roleId);
        const lastAssistant = [...conv.messages].reverse().find((m) => m.role === 'assistant');
        setOutput(lastAssistant?.content ?? '');
      }
    };

    const startRename = () => {
      const conv = activeConversation();
      if(!conv) return;
      setRenameDraft(conv.title);
      setRenaming(true);
    };

    const commitRename = () => {
      const conv = activeConversation();
      if(conv && renameDraft().trim()) {
        setConversations(renameAiConversation(conv.id, renameDraft()));
      }
      setRenaming(false);
    };

    const handleDeleteChat = () => {
      const conv = activeConversation();
      if(!conv) return;
      const next = deleteAiConversation(conv.id);
      setConversations(next);
      setActiveConvId(next[0]?.id ?? '');
      setRenaming(false);
    };

    const handleClearChats = () => {
      clearAiConversations();
      setConversations([]);
      setActiveConvId('');
      setRenaming(false);
    };

    const persistTurn = (userText: string, assistantText: string, currentMode: AiAssistantMode) => {
      if(currentMode === 'security') return;
      const now = Date.now();
      let conv = activeConversation();
      if(!conv) {
        const title = userText.replace(/\s+/g, ' ').slice(0, 40) || 'New Chat';
        conv = createAiConversation(title, activeRoleId() || undefined);
      } else if(conv.messages.length === 0 && conv.title === 'New Chat') {
        conv = {...conv, title: userText.replace(/\s+/g, ' ').slice(0, 40) || 'New Chat'};
      }
      const updated: AiConversation = {
        ...conv,
        roleId: activeRoleId() || undefined,
        updatedAt: now,
        messages: [
          ...conv.messages,
          {role: 'user', content: userText, mode: currentMode, createdAt: now},
          {role: 'assistant', content: assistantText, mode: currentMode, createdAt: now}
        ]
      };
      const next = upsertAiConversation(updated);
      setConversations(next);
      setActiveConvId(updated.id);
    };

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
        const roleId = activeRoleId();
        let result = '';
        if(currentMode === 'summarize') {
          result = await summarizeMessages(text.split('\n'), onChunk, abortController.signal, {roleId});
        } else if(currentMode === 'security') {
          result = await analyzePluginSecurity(text, onChunk, abortController.signal);
        } else {
          result = await runAiTransform(
            currentMode,
            text,
            targetLang(),
            customPrompt(),
            onChunk,
            abortController.signal,
            {roleId}
          );
        }
        setOutput(result);
        persistTurn(text, result, currentMode);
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
      const quoteEntity: MessageEntity | undefined = exterayondSettings.OEAiInsertAsQuote ?
        {_: 'messageEntityBlockquote', offset: 0, length: text.length, pFlags: {}} :
        undefined;
      input.insertAtCaret(text, quoteEntity, false);
      toastNew({langPackKey: 'Exterayond.Ai.Inserted'});
    };

    onMount(() => {
      setRoles(loadAiRoles());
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
    const openSettings = () => {
      void import('@components/popups/exterayondAiSettings').then((m) => m.default());
    };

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
              <button type="button" class={styles.btnLink} onClick={openSettings}>
                {i18n('Exterayond.Ai.OpenSettings')}
              </button>
            </div>
          </Show>

          <Show when={!isSecurityMode()}>
            <div class={styles.historyBar}>
              <Show
                when={!renaming()}
                fallback={
                  <>
                    <input
                      type="text"
                      class={styles.renameInput}
                      value={renameDraft()}
                      onInput={(e) => setRenameDraft(e.currentTarget.value)}
                      onKeyDown={(e) => {
                        if(e.key === 'Enter') commitRename();
                        if(e.key === 'Escape') setRenaming(false);
                      }}
                    />
                    <button type="button" class={styles.btn} onClick={commitRename}>
                      {i18n('Save')}
                    </button>
                  </>
                }
              >
                <select
                  class={styles.historySelect}
                  value={activeConvId()}
                  onChange={(e) => handleSwitchChat(e.currentTarget.value)}
                >
                  <Show when={conversations().length === 0}>
                    <option value="">{I18n.format('Exterayond.Ai.History.Empty', true)}</option>
                  </Show>
                  <For each={conversations()}>{(conv) => (
                    <option value={conv.id}>{conv.title}</option>
                  )}</For>
                </select>
                <button type="button" class={styles.btn} onClick={handleNewChat}>
                  {i18n('Exterayond.Ai.History.New')}
                </button>
                <Show when={activeConversation()}>
                  <button type="button" class={styles.btn} onClick={startRename}>
                    {i18n('Exterayond.Ai.History.Rename')}
                  </button>
                  <button type="button" class={`${styles.btn} ${styles.btnDanger}`} onClick={handleDeleteChat}>
                    {i18n('Delete')}
                  </button>
                </Show>
                <Show when={conversations().length > 1}>
                  <button type="button" class={styles.btnLink} onClick={handleClearChats}>
                    {i18n('Clear')}
                  </button>
                </Show>
              </Show>
            </div>
          </Show>

          <Show when={!isSecurityMode() && !exterayondSettings.OEAiShowResponseOnly}>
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

          <Show when={!isSecurityMode() && roles().length > 0}>
            <div class={styles.roleBar}>
              <button
                type="button"
                class={`${styles.roleChip} ${activeRoleId() === '' ? styles.roleChipActive : ''}`}
                onClick={() => setActiveRoleId('')}
              >
                {i18n('Exterayond.Ai.Role.Default')}
              </button>
              <For each={roles()}>{(role) => (
                <button
                  type="button"
                  class={`${styles.roleChip} ${activeRoleId() === role.id ? styles.roleChipActive : ''}`}
                  title={role.prompt}
                  onClick={() => setActiveRoleId(role.id)}
                >
                  {role.emoji ? `${role.emoji} ${role.name}` : role.name}
                </button>
              )}</For>
            </div>
          </Show>

          <Show when={mode() === 'translate' && !exterayondSettings.OEAiShowResponseOnly}>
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

          <Show when={mode() === 'custom' && !exterayondSettings.OEAiShowResponseOnly}>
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

          <Show when={!isSecurityMode() && !exterayondSettings.OEAiShowResponseOnly && (activeConversation()?.messages.length ?? 0) > 0}>
            <div class={styles.threadList}>
              <For each={activeConversation()!.messages.slice(-8)}>{(msg) => (
                <div class={`${styles.threadItem} ${msg.role === 'user' ? styles.threadItemUser : ''}`}>
                  <span class={styles.threadRole}>
                    {msg.role === 'user' ? i18n('Exterayond.Ai.Input') : i18n('Exterayond.Ai.Output')}
                  </span>
                  <span>{msg.content}</span>
                </div>
              )}</For>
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
            <button type="button" class={styles.btn} onClick={openSettings}>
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
