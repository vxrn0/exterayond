import {createEffect, createSignal, For, onCleanup, onMount, Show, useContext} from 'solid-js';
import PopupElement, {createPopup, PopupContext} from '@components/popups/indexTsx';
import {IconTsx} from '@components/iconTsx';
import {toastNew} from '@components/toast';
import I18n, {i18n} from '@lib/langPack';
import {
  buildCrossAccountPayload,
  forwardMessageToAccount,
  getOtherSignedInAccounts,
  loadDialogsForAccount,
  type CrossAccountDialog,
  type CrossAccountOption,
  type CrossAccountPayload
} from '@lib/exterayondCrossAccountForward';
import type {Message} from '@layer';
import styles from './exterayondCrossAccountForward.module.scss';

export interface ExterayondCrossAccountForwardProps {
  peerId: PeerId;
  message?: Message.message;
  /** Optional preview data used by popup sandbox stories. */
  previewAccounts?: CrossAccountOption[];
  previewDialogs?: CrossAccountDialog[];
}

/**
 * Lets the user pick another signed-in account and a dialog on that account
 * to forward text/caption or a public `t.me` permalink across accounts.
 */
export default function showExterayondCrossAccountForwardPopup(props: ExterayondCrossAccountForwardProps) {
  function BodyContent() {
    const context = useContext(PopupContext);
    const [accounts, setAccounts] = createSignal<CrossAccountOption[]>(props.previewAccounts || []);
    const [selectedAccount, setSelectedAccount] = createSignal<CrossAccountOption | undefined>(props.previewAccounts?.[0]);
    const [dialogs, setDialogs] = createSignal<CrossAccountDialog[]>(props.previewDialogs || []);
    const [query, setQuery] = createSignal('');
    const [loadingAccounts, setLoadingAccounts] = createSignal(!props.previewAccounts);
    const [loadingDialogs, setLoadingDialogs] = createSignal(false);
    const [sending, setSending] = createSignal(false);
    const [payload, setPayload] = createSignal<CrossAccountPayload | undefined>();

    onMount(() => {
      if(props.message && context?.managers) {
        void buildCrossAccountPayload(props.message, props.peerId, context.managers).then(setPayload);
      }
      if(!props.previewAccounts) {
        void getOtherSignedInAccounts().then((list) => {
          setAccounts(list);
          setSelectedAccount(list[0]);
          setLoadingAccounts(false);
        });
      }
    });

    createEffect(() => {
      const account = selectedAccount();
      const q = query();
      if(props.previewDialogs) {
        const lower = q.trim().toLowerCase();
        setDialogs(lower ? props.previewDialogs.filter((d) => d.title.toLowerCase().includes(lower)) : props.previewDialogs);
        return;
      }
      if(!account) {
        setDialogs([]);
        return;
      }
      let cancelled = false;
      setLoadingDialogs(true);
      void loadDialogsForAccount(account.accountNumber, account.userId, q).then((list) => {
        if(cancelled) return;
        setDialogs(list);
        setLoadingDialogs(false);
      });
      onCleanup(() => {
        cancelled = true;
      });
    });

    const onSelectDialog = async(dialog: CrossAccountDialog) => {
      const account = selectedAccount();
      if(!account || sending()) return;
      if(props.previewAccounts) {
        toastNew({langPackKey: 'Exterayond.CrossForward.Sent', langPackArguments: [account.label]});
        context.hide();
        return;
      }
      const data = payload() || await buildCrossAccountPayload(props.message, props.peerId, context.managers);
      if(data.mediaOnlyNoLink) {
        toastNew({langPackKey: 'Exterayond.CrossForward.MediaOnlyError'});
        return;
      }
      setSending(true);
      const res = await forwardMessageToAccount(account.accountNumber, dialog.peerId, data);
      setSending(false);
      if(res.ok) {
        toastNew({
          langPackKey: res.mediaSkipped ? 'Exterayond.CrossForward.SentTextOnly' : 'Exterayond.CrossForward.Sent',
          langPackArguments: [account.label]
        });
        context.hide();
      } else {
        toastNew({
          langPackKey: res.reason === 'empty' ? 'Exterayond.CrossForward.MediaOnlyError' : 'Exterayond.CrossForward.Failed'
        });
      }
    };

    return (
      <PopupElement.Body class={styles.body}>
        <Show when={payload()?.hasMedia && !payload()?.permalink}>
          <div class={styles.notice}>
            {i18n(payload()?.mediaOnlyNoLink ? 'Exterayond.CrossForward.MediaOnlyError' : 'Exterayond.CrossForward.MediaNotice')}
          </div>
        </Show>
        <Show
          when={!loadingAccounts() && accounts().length > 0}
          fallback={
            <div class={styles.empty}>
              {i18n(loadingAccounts() ? 'Loading' : 'Exterayond.CrossForward.NoOtherAccounts')}
            </div>
          }
        >
          <div class={styles.accountTabs} role="tablist">
            <For each={accounts()}>
              {(account) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedAccount()?.accountNumber === account.accountNumber}
                  class={styles.accountChip}
                  classList={{[styles.active]: selectedAccount()?.accountNumber === account.accountNumber}}
                  onClick={() => setSelectedAccount(account)}
                >
                  {account.label}
                </button>
              )}
            </For>
          </div>
          <input
            type="search"
            class={styles.search}
            placeholder={I18n.format('Search', true)}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
          <Show
            when={!loadingDialogs() && dialogs().length > 0}
            fallback={
              <div class={styles.empty}>
                {i18n(loadingDialogs() ? 'Loading' : 'Exterayond.CrossForward.NoDialogs')}
              </div>
            }
          >
            <div class={styles.list}>
              <For each={dialogs()}>
                {(dialog) => (
                  <button
                    type="button"
                    class={styles.dialogRow}
                    disabled={sending() || Boolean(payload()?.mediaOnlyNoLink)}
                    onClick={() => { void onSelectDialog(dialog); }}
                  >
                    <IconTsx icon={dialog.isSaved ? 'savedmessages' : 'message'} />
                    <span class={styles.dialogTitle} dir="auto">{dialog.title}</span>
                  </button>
                )}
              </For>
            </div>
          </Show>
        </Show>
      </PopupElement.Body>
    );
  }

  createPopup(() => (
    <PopupElement class={styles.popup}>
      <PopupElement.Header>
        <PopupElement.CloseButton />
        <PopupElement.Title>{i18n('Exterayond.CrossForward.Title')}</PopupElement.Title>
      </PopupElement.Header>
      <BodyContent />
    </PopupElement>
  ));
}

if(import.meta.hot) import.meta.hot.accept();
