import {createSignal, Show, useContext} from 'solid-js';
import PopupElement, {createPopup, PopupContext} from '@components/popups/indexTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import {i18n} from '@lib/langPack';
import {toastNew} from '@components/toast';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {
  collectExportPayload,
  type ExportFormat,
  type ExportScope,
  exportTakeoutArchive,
  formatExportPayload,
  saveExportFile
} from '@lib/exterayondExporter';
import styles from './exterayondExport.module.scss';

export interface ExterayondExportPopupOptions {
  initialScope?: ExportScope;
  peerId?: PeerId;
  threadId?: number;
}

export default function showExterayondExportPopup(options: ExterayondExportPopupOptions = {}) {
  createPopup(() => {
    const context = useContext(PopupContext);
    const activePeerId = options.peerId ?? hotReloadGuard.appImManager?.chat?.peerId;
    const activeThreadId = options.threadId ?? hotReloadGuard.appImManager?.chat?.threadId;
    const [scope, setScope] = createSignal<ExportScope>(options.initialScope || (activePeerId ? 'chat' : 'ayu'));
    const [format, setFormat] = createSignal<ExportFormat>('html');
    const [limit, setLimit] = createSignal(500);
    const [dateFrom, setDateFrom] = createSignal('');
    const [dateTo, setDateTo] = createSignal('');
    const [includeService, setIncludeService] = createSignal(true);
    const [includeAyu, setIncludeAyu] = createSignal(true);
    const [includeMedia, setIncludeMedia] = createSignal(false);
    const [running, setRunning] = createSignal(false);
    const [progressText, setProgressText] = createSignal('');
    let abortController: AbortController | undefined;

    const startExport = async() => {
      if(running()) return;
      abortController = new AbortController();
      setRunning(true);
      setProgressText('Starting...');

      try {
        const fromSec = dateFrom() ? Math.floor(new Date(dateFrom() + 'T00:00:00').getTime() / 1000) : undefined;
        const toSec = dateTo() ? Math.floor(new Date(dateTo() + 'T23:59:59').getTime() / 1000) : undefined;
        const exportOpts = {
          scope: scope(),
          format: format(),
          peerId: scope() === 'chat' ? activePeerId : undefined,
          threadId: scope() === 'chat' ? activeThreadId : undefined,
          limit: scope() === 'chat' ? limit() : 0,
          dateFrom: fromSec,
          dateTo: toSec,
          includeService: includeService(),
          includeAyu: includeAyu(),
          includeMedia: scope() === 'chat' && includeMedia(),
          signal: abortController.signal,
          onProgress: ({phase}: {fetched: number; phase: string}) => setProgressText(phase)
        };
        if(scope() === 'chat' && includeMedia()) {
          const result = await exportTakeoutArchive(exportOpts);
          toastNew({
            langPackKey: 'Exterayond.Export.TakeoutDone',
            langPackArguments: [result.messages, result.mediaSaved, result.mediaSkipped]
          });
        } else {
          const payload = await collectExportPayload(exportOpts);
          const formatted = formatExportPayload(payload, format());
          await saveExportFile(formatted.content, payload.title, formatted.mime, formatted.ext);
          toastNew({langPackKey: 'Exterayond.Export.Done', langPackArguments: [payload.messages.length]});
        }
        context.hide();
      } catch(err) {
        if((err as {name?: string})?.name === 'AbortError') {
          toastNew({langPackKey: 'Exterayond.Export.Cancelled'});
        } else {
          toastNew({langPackKey: 'Exterayond.Export.Failed'});
        }
      } finally {
        setRunning(false);
        abortController = undefined;
      }
    };

    const handleCancel = () => {
      if(running() && abortController) {
        abortController.abort();
      } else {
        context.hide();
      }
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.Export.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.field}>
            <label class={styles.label}>{i18n('Exterayond.Export.Scope')}</label>
            <select class={styles.select} value={scope()} onChange={(e) => setScope(e.currentTarget.value as ExportScope)} disabled={running()}>
              <Show when={activePeerId}>
                <option value="chat">{i18n('Exterayond.Export.Scope.Chat')}</option>
              </Show>
              <option value="ayu">{i18n('Exterayond.Export.Scope.Ayu')}</option>
            </select>
          </div>
          <div class={styles.row2}>
            <div class={styles.field}>
              <label class={styles.label}>{i18n('Exterayond.Export.Format')}</label>
              <select class={styles.select} value={format()} onChange={(e) => setFormat(e.currentTarget.value as ExportFormat)} disabled={running()}>
                <option value="html">HTML (searchable)</option>
                <option value="md">Markdown (.md)</option>
                <option value="json">JSON (.json)</option>
              </select>
            </div>
            <Show when={scope() === 'chat'}>
              <div class={styles.field}>
                <label class={styles.label}>{i18n('Exterayond.Export.Limit')}</label>
                <select class={styles.select} value={String(limit())} onChange={(e) => setLimit(Number(e.currentTarget.value))} disabled={running()}>
                  <option value="100">100</option>
                  <option value="500">500</option>
                  <option value="2000">2000</option>
                  <option value="0">{i18n('Exterayond.Export.Limit.All')}</option>
                </select>
              </div>
            </Show>
          </div>
          <div class={styles.row2}>
            <div class={styles.field}>
              <label class={styles.label}>{i18n('Exterayond.Export.DateFrom')}</label>
              <input class={styles.dateInput} type="date" value={dateFrom()} onInput={(e) => setDateFrom(e.currentTarget.value)} disabled={running()} />
            </div>
            <div class={styles.field}>
              <label class={styles.label}>{i18n('Exterayond.Export.DateTo')}</label>
              <input class={styles.dateInput} type="date" value={dateTo()} onInput={(e) => setDateTo(e.currentTarget.value)} disabled={running()} />
            </div>
          </div>
          <Show when={scope() === 'chat'}>
            <div class={styles.checks}>
              <div class={styles.checkRow}>
                <span>{i18n('Exterayond.Export.IncludeService')}</span>
                <CheckboxFieldTsx toggle checked={includeService()} onChange={setIncludeService} />
              </div>
              <div class={styles.checkRow}>
                <span>{i18n('Exterayond.Export.IncludeAyu')}</span>
                <CheckboxFieldTsx toggle checked={includeAyu()} onChange={setIncludeAyu} />
              </div>
              <div class={styles.checkRow}>
                <span>{i18n('Exterayond.Export.IncludeMedia')}</span>
                <CheckboxFieldTsx toggle checked={includeMedia()} onChange={setIncludeMedia} />
              </div>
            </div>
          </Show>
          <Show when={running()}>
            <div class={styles.progressWrap}>
              <div>{progressText()}</div>
              <div class={styles.progressBar}>
                <div class={styles.progressFill} />
              </div>
            </div>
          </Show>
        </PopupElement.Body>
        <PopupElement.Footer>
          <PopupElement.FooterButton langKey="Cancel" callback={handleCancel} />
          <PopupElement.FooterButton langKey="Exterayond.Export.Action" callback={() => { void startExport(); }} />
        </PopupElement.Footer>
      </PopupElement>
    );
  });
}
