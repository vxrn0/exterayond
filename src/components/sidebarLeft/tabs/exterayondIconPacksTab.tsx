import {For, Show, createMemo, createSignal, onMount} from 'solid-js';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import confirmationPopup from '@components/confirmationPopup';
import {IconTsx} from '@components/iconTsx';
import Row from '@components/rowTsx';
import Section from '@components/section';
import {toastNew} from '@components/toast';
import findUpClassName from '@helpers/dom/findUpClassName';
import noop from '@helpers/noop';
import {ROW_CHECKBOX_FIELD_TOGGLE_CLASS} from '@components/rowFieldClasses';
import Icons from '@/icons';
import I18n, {i18n} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {
  ExterayondIconPack,
  createCustomIconPack,
  deleteIconPack,
  exportIconPackArchive,
  getActiveIconPackIds,
  getOrCreateQuickReplacementsPack,
  installIconPack,
  isMonochromeSvgDataUrl,
  listInstalledIconPacks,
  moveActiveIconPack,
  parseIconPackArchive,
  removePackIcon,
  resolveWebIconName,
  setPackIcon,
  toggleIconPackActive
} from '@lib/exterayondIconPacks';
import {startIconPickerMode} from '@lib/exterayondIconPicker';
import {useExterayondSettings} from '@stores/exterayondSettings';
import type {BaseIconPackId, BuiltInBasePackMeta} from '@lib/exterayondBuiltInIconPacks';

/**
 * Icon Packs hub screen (`ICONS-01..12`).
 *
 * Manages built-in Material You base icon sets (`Stock`, `Solar`, `Remix`,
 * `Material Symbols Rounded`), visual preview strips, installing `.icons` ZIP
 * archives, creating custom packs, toggling and ordering active packs by
 * priority, exporting `.icons` archives, deleting packs, interactive on-screen
 * icon picking, and editing individual Web K icons.
 */

const EDITOR_PAGE_SIZE = 80;
const ALL_WEB_ICONS = Object.keys(Icons) as Icon[];
const DEFAULT_PREVIEW_ICONS: readonly Icon[] = ['menu', 'search', 'settings', 'send2', 'folder', 'star'];

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml'
};

const mimeTypeForFile = (file: File): string => {
  if(file.type) return file.type;
  const dot = file.name.lastIndexOf('.');
  const ext = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : '';
  return EXT_TO_MIME[ext] ?? '';
};

const triggerDownload = (filename: string, bytes: Uint8Array) => {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], {type: 'application/octet-stream'});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const formatPackSubtitle = (pack: ExterayondIconPack): string => {
  const count = Object.keys(pack.icons).length;
  if(pack.author) {
    return I18n.format('Exterayond.IconPacks.PackSubtitle', true, [pack.author, pack.version, count]) as string;
  }
  return I18n.format('Exterayond.IconPacks.PackSubtitleNoAuthor', true, [pack.version, count]) as string;
};

const resolvePackAssetForWebIcon = (pack: ExterayondIconPack, iconName: Icon): string | undefined => {
  const directPath = pack.icons[iconName];
  if(directPath && pack.assets[directPath]) {
    return pack.assets[directPath];
  }
  for(const [rawKey, relPath] of Object.entries(pack.icons)) {
    if(resolveWebIconName(rawKey) === iconName && pack.assets[relPath]) {
      return pack.assets[relPath];
    }
  }
  return undefined;
};

const PreviewGlyph = (props: {icon: Icon; assetUrl?: string}) => {
  const isMono = createMemo(() => !!props.assetUrl && isMonochromeSvgDataUrl(props.assetUrl));
  return (
    <Show
      when={props.assetUrl}
      fallback={<IconTsx icon={props.icon} class="oe-icon-pack-preview-glyph" data-oe-icon-stock="1" />}
    >
      {(url) => (
        <Show
          when={isMono()}
          fallback={<img class="oe-icon-pack-preview-glyph is-img" src={url()} alt={props.icon} />}
        >
          <span
            class="oe-icon-pack-preview-glyph is-masked"
            aria-hidden="true"
            style={{
              '-webkit-mask-image': `url("${url()}")`,
              'mask-image': `url("${url()}")`
            }}
          />
        </Show>
      )}
    </Show>
  );
};

const IconPackPreviewStrip = (props: {
  icons: readonly Icon[];
  getAssetUrl: (icon: Icon) => string | undefined;
}) => (
  <div class="oe-icon-pack-preview-strip">
    <For each={props.icons}>{(icon) => (
      <PreviewGlyph icon={icon} assetUrl={props.getAssetUrl(icon)} />
    )}</For>
  </div>
);

const IconPackActions = (props: {
  pack: ExterayondIconPack;
  isActive: boolean;
  index?: number;
  totalActive?: number;
  onMove?: (delta: -1 | 1) => void;
  onEdit: () => void;
  onExport: () => void;
  onDelete: () => void;
}) => (
  <span class="exteraless-menu-move-buttons exteraless-icon-pack-actions">
    <Show when={props.isActive}>
      <button
        type="button"
        class="exteraless-menu-move-button"
        aria-label={I18n.format('Exterayond.IconPacks.MoveUp', true) as string}
        title={I18n.format('Exterayond.IconPacks.MoveUp', true) as string}
        disabled={(props.index ?? 0) === 0}
        onClick={(e) => {
          e.stopPropagation();
          props.onMove?.(-1);
        }}
      >
        <IconTsx icon="up" />
      </button>
      <button
        type="button"
        class="exteraless-menu-move-button"
        aria-label={I18n.format('Exterayond.IconPacks.MoveDown', true) as string}
        title={I18n.format('Exterayond.IconPacks.MoveDown', true) as string}
        disabled={(props.index ?? 0) >= (props.totalActive ?? 0) - 1}
        onClick={(e) => {
          e.stopPropagation();
          props.onMove?.(1);
        }}
      >
        <IconTsx icon="down" />
      </button>
    </Show>
    <button
      type="button"
      class="exteraless-menu-move-button"
      aria-label={I18n.format('Exterayond.IconPacks.Edit', true) as string}
      title={I18n.format('Exterayond.IconPacks.Edit', true) as string}
      onClick={(e) => {
        e.stopPropagation();
        props.onEdit();
      }}
    >
      <IconTsx icon="edit" />
    </button>
    <button
      type="button"
      class="exteraless-menu-move-button"
      aria-label={I18n.format('Exterayond.IconPacks.Export', true) as string}
      title={I18n.format('Exterayond.IconPacks.Export', true) as string}
      onClick={(e) => {
        e.stopPropagation();
        props.onExport();
      }}
    >
      <IconTsx icon="download" />
    </button>
    <button
      type="button"
      class="exteraless-menu-move-button danger"
      aria-label={I18n.format('Exterayond.IconPacks.Delete', true) as string}
      title={I18n.format('Exterayond.IconPacks.Delete', true) as string}
      onClick={(e) => {
        e.stopPropagation();
        props.onDelete();
      }}
    >
      <IconTsx icon="delete" />
    </button>
  </span>
);

const IconPackEditorView = (props: {
  pack: ExterayondIconPack;
  initialQuery?: string;
  onBack: () => void;
  onExport: () => void;
  onChanged: () => Promise<void>;
}) => {
  const [query, setQuery] = createSignal(props.initialQuery ?? '');
  const [visibleLimit, setVisibleLimit] = createSignal(EDITOR_PAGE_SIZE);

  const filteredIcons = createMemo(() => {
    const q = query().trim().toLowerCase();
    if(!q) return ALL_WEB_ICONS;
    return ALL_WEB_ICONS.filter((name) => name.toLowerCase().includes(q));
  });

  const visibleIcons = createMemo(() => filteredIcons().slice(0, visibleLimit()));
  const remainingCount = createMemo(() => Math.max(0, filteredIcons().length - visibleLimit()));

  const replaceIcon = (iconName: Icon) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.png,.webp,.svg,.jpg,.jpeg,.gif';
    input.onchange = async() => {
      const file = input.files?.[0];
      if(!file) return;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        await setPackIcon(props.pack.packId, iconName, bytes, mimeTypeForFile(file));
        await props.onChanged();
        toastNew({langPackKey: 'Exterayond.IconPacks.IconUpdated', langPackArguments: [iconName]});
      } catch(err) {
        toastNew({
          langPackKey: 'Exterayond.IconPacks.IconUpdateFailed',
          langPackArguments: [err instanceof Error ? err.message : String(err)]
        });
      }
    };
    input.click();
  };

  const resetIcon = async(iconName: Icon) => {
    await removePackIcon(props.pack.packId, iconName);
    await props.onChanged();
    toastNew({langPackKey: 'Exterayond.IconPacks.IconReset', langPackArguments: [iconName]});
  };

  return (
    <>
      <Section>
        <Row clickable={props.onBack}>
          <Row.Icon icon="back" />
          <Row.Title>{i18n('Exterayond.IconPacks.Back')}</Row.Title>
        </Row>
        <Row>
          <Row.Title>{props.pack.packName}</Row.Title>
          <Row.Subtitle>
            {I18n.format('Exterayond.IconPacks.Editor.Count', true, [Object.keys(props.pack.icons).length]) as string}
          </Row.Subtitle>
        </Row>
        <Row clickable={props.onExport}>
          <Row.Icon icon="download" />
          <Row.Title>{i18n('Exterayond.IconPacks.Export')}</Row.Title>
        </Row>
      </Section>

      <Section>
        <div class="exteraless-icon-pack-search-wrap">
          <input
            type="search"
            class="input-field-input exteraless-icon-pack-search"
            placeholder={I18n.format('Exterayond.IconPacks.SearchPlaceholder', true) as string}
            value={query()}
            onInput={(e) => {
              setQuery(e.currentTarget.value);
              setVisibleLimit(EDITOR_PAGE_SIZE);
            }}
          />
        </div>
        <Show when={visibleIcons().length} fallback={
          <Row>
            <Row.Title>{i18n('Exterayond.IconPacks.NoMatches')}</Row.Title>
          </Row>
        }>
          <For each={visibleIcons()}>{(iconName) => {
            const overrideUrl = () => resolvePackAssetForWebIcon(props.pack, iconName);
            return (
              <Row>
                <Row.Title
                  titleRight={
                    <span class="exteraless-icon-pack-editor-actions">
                      <Show when={overrideUrl()}>{(url) => (
                        <PreviewGlyph icon={iconName} assetUrl={url()} />
                      )}</Show>
                      <button
                        type="button"
                        class="btn-primary btn-color-primary exteraless-icon-pack-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          replaceIcon(iconName);
                        }}
                      >
                        {i18n('Exterayond.IconPacks.Replace')}
                      </button>
                      <Show when={overrideUrl()}>
                        <button
                          type="button"
                          class="btn-primary btn-color-primary exteraless-icon-pack-btn is-secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            void resetIcon(iconName);
                          }}
                        >
                          {i18n('Exterayond.IconPacks.Reset')}
                        </button>
                      </Show>
                    </span>
                  }
                >
                  <span class="exteraless-icon-pack-name-cell">
                    <IconTsx icon={iconName} data-oe-icon-stock="1" />
                    <span>{iconName}</span>
                  </span>
                </Row.Title>
              </Row>
            );
          }}</For>
          <Show when={remainingCount() > 0}>
            <Row clickable={() => setVisibleLimit((n) => n + EDITOR_PAGE_SIZE)}>
              <Row.Title>
                {I18n.format('Exterayond.IconPacks.ShowMore', true, [remainingCount()]) as string}
              </Row.Title>
            </Row>
          </Show>
        </Show>
      </Section>
    </>
  );
};

const getCustomPackPreviewIcons = (pack: ExterayondIconPack): Icon[] => {
  const chosen: Icon[] = [];
  for(const icon of DEFAULT_PREVIEW_ICONS) {
    if(resolvePackAssetForWebIcon(pack, icon)) {
      chosen.push(icon);
    }
  }
  if(chosen.length < 6) {
    for(const rawKey of Object.keys(pack.icons)) {
      const resolved = resolveWebIconName(rawKey);
      if(resolved && !chosen.includes(resolved)) {
        chosen.push(resolved);
        if(chosen.length >= 6) break;
      }
    }
  }
  return chosen.length ? chosen : [...DEFAULT_PREVIEW_ICONS];
};

const ExterayondIconPacks = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [packs, setPacks] = createSignal<ExterayondIconPack[]>([]);
  const [builtInPacks, setBuiltInPacks] = createSignal<readonly BuiltInBasePackMeta[]>([]);
  const [previewIcons, setPreviewIcons] = createSignal<readonly Icon[]>(DEFAULT_PREVIEW_ICONS);
  const [builtInPreviewFn, setBuiltInPreviewFn] = createSignal<((packId: 1 | 2 | 3, icon: Icon) => string | undefined) | null>(null);
  const [showCreateForm, setShowCreateForm] = createSignal(false);
  const [newName, setNewName] = createSignal('');
  const [newAuthor, setNewAuthor] = createSignal('');
  const [newVersion, setNewVersion] = createSignal('1.0');
  const [pickedQuery, setPickedQuery] = createSignal('');

  const refreshPacks = async() => {
    setPacks(await listInstalledIconPacks());
  };

  onMount(() => {
    void refreshPacks();
    void import('@lib/exterayondBuiltInIconPacks').then((mod) => {
      setBuiltInPacks(mod.BUILT_IN_BASE_PACKS);
      setPreviewIcons(mod.BUILT_IN_PREVIEW_ICONS);
      setBuiltInPreviewFn(() => mod.getBuiltInPreviewSvgUrl);
    });
  });

  const activeIds = createMemo(() => {
    void exterayondSettings.OEIconPacksActive;
    return getActiveIconPackIds();
  });

  const activePacks = createMemo(() => {
    const byId = new Map(packs().map((p) => [p.packId, p]));
    return activeIds().map((id) => byId.get(id)).filter((p): p is ExterayondIconPack => !!p);
  });

  const inactivePacks = createMemo(() => {
    const activeSet = new Set(activeIds());
    return packs().filter((p) => !activeSet.has(p.packId));
  });

  const editingPack = createMemo(() => {
    const editingId = exterayondSettings.OEIconPacksEditing;
    return editingId ? packs().find((p) => p.packId === editingId) : undefined;
  });

  const selectBasePack = (id: BaseIconPackId) => {
    setExterayondSetting('OEAppearanceBaseIconPack', id);
  };

  const handlePickIconOnScreen = () => {
    startIconPickerMode((icon) => {
      void (async() => {
        try {
          const targetPack = await getOrCreateQuickReplacementsPack();
          await refreshPacks();
          setPickedQuery(icon);
          setExterayondSetting('OEIconPacksEditing', targetPack.packId);
          toastNew({langPackKey: 'Exterayond.IconPacks.PickedIcon', langPackArguments: [icon]});
        } catch(err) {
          toastNew({
            langPackKey: 'Exterayond.IconPacks.IconUpdateFailed',
            langPackArguments: [err instanceof Error ? err.message : String(err)]
          });
        }
      })();
    });
  };

  const handleInstall = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.icons,.zip';
    input.onchange = async() => {
      const file = input.files?.[0];
      if(!file) return;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const parsed = parseIconPackArchive(bytes);
        const saved = await installIconPack(parsed);
        await refreshPacks();
        toastNew({langPackKey: 'Exterayond.IconPacks.Installed', langPackArguments: [saved.packName]});
      } catch(err) {
        toastNew({
          langPackKey: 'Exterayond.IconPacks.InstallFailed',
          langPackArguments: [err instanceof Error ? err.message : String(err)]
        });
      }
    };
    input.click();
  };

  const handleCreateSubmit = async(e: Event) => {
    e.preventDefault();
    try {
      const created = await createCustomIconPack({
        packName: newName(),
        author: newAuthor(),
        version: newVersion()
      });
      setNewName('');
      setNewAuthor('');
      setNewVersion('1.0');
      setShowCreateForm(false);
      await refreshPacks();
      toastNew({langPackKey: 'Exterayond.IconPacks.Created', langPackArguments: [created.packName]});
    } catch(err) {
      toastNew({
        langPackKey: 'Exterayond.IconPacks.CreateFailed',
        langPackArguments: [err instanceof Error ? err.message : String(err)]
      });
    }
  };

  const handleExport = (pack: ExterayondIconPack) => {
    const archiveBytes = exportIconPackArchive(pack);
    triggerDownload(`${pack.packId}.icons`, archiveBytes);
  };

  const handleDelete = (pack: ExterayondIconPack) => {
    const managers = bindManagersToSession(rootScope.managers);
    confirmationPopup({
      managers,
      titleLangKey: 'Exterayond.IconPacks.Delete',
      descriptionLangKey: 'Exterayond.IconPacks.Delete.Confirm',
      descriptionLangArgs: [pack.packName],
      button: {langKey: 'Delete', isDanger: true}
    }).then(async() => {
      await deleteIconPack(pack.packId);
      await refreshPacks();
      toastNew({langPackKey: 'Exterayond.IconPacks.Deleted'});
    }).catch(noop);
  };

  return (
    <Show
      when={editingPack()}
      keyed
      fallback={
        <>
          <Section name="Exterayond.IconPacks.BuiltIn" caption="Exterayond.IconPacks.BuiltIn.Info">
            <div class="oe-icon-pack-base-grid">
              <For each={builtInPacks()}>{(meta) => {
                const isSelected = () => exterayondSettings.OEAppearanceBaseIconPack === meta.id;
                const getUrl = (icon: Icon): string | undefined => {
                  const fn = builtInPreviewFn();
                  if(!fn || meta.id === 0) return undefined;
                  return fn(meta.id, icon);
                };
                return (
                  <button
                    type="button"
                    class="oe-icon-pack-base-card"
                    classList={{'is-selected': isSelected()}}
                    aria-pressed={isSelected()}
                    onClick={() => selectBasePack(meta.id)}
                  >
                    <span class="oe-icon-pack-base-card-header">
                      <span class="oe-icon-pack-base-card-title">{i18n(meta.nameKey)}</span>
                      <Show when={isSelected()}>
                        <IconTsx icon="check" class="oe-icon-pack-base-card-check" data-oe-icon-stock="1" />
                      </Show>
                    </span>
                    <span class="oe-icon-pack-base-card-desc">{i18n(meta.subtitleKey)}</span>
                    <IconPackPreviewStrip icons={previewIcons()} getAssetUrl={getUrl} />
                  </button>
                );
              }}</For>
            </div>
          </Section>

          <Section caption="Exterayond.IconPacks.Info">
            <Row>
              <Row.CheckboxFieldToggle>
                <CheckboxFieldTsx
                  toggle
                  checked={exterayondSettings.OEIconPacksEnabled}
                  onChange={(value) => setExterayondSetting('OEIconPacksEnabled', value)}
                />
              </Row.CheckboxFieldToggle>
              <Row.Title>{i18n('Exterayond.IconPacks.Enabled')}</Row.Title>
            </Row>
            <Row clickable={handlePickIconOnScreen}>
              <Row.Icon icon="colorize" />
              <Row.Title>{i18n('Exterayond.IconPacks.PickOnScreen')}</Row.Title>
              <Row.Subtitle>{i18n('Exterayond.IconPacks.PickOnScreen.Info')}</Row.Subtitle>
            </Row>
          </Section>

          <Section>
            <Row clickable={handleInstall}>
              <Row.Icon icon="add" />
              <Row.Title>{i18n('Exterayond.IconPacks.Install')}</Row.Title>
            </Row>
            <Row clickable={() => setShowCreateForm((v) => !v)}>
              <Row.Icon icon="edit" />
              <Row.Title>{i18n('Exterayond.IconPacks.Create')}</Row.Title>
            </Row>
            <Show when={showCreateForm()}>
              <form class="exteraless-icon-pack-create-form" onSubmit={(e) => void handleCreateSubmit(e)}>
                <input
                  type="text"
                  class="input-field-input"
                  required
                  placeholder={I18n.format('Exterayond.IconPacks.Create.Name', true) as string}
                  value={newName()}
                  onInput={(e) => setNewName(e.currentTarget.value)}
                />
                <input
                  type="text"
                  class="input-field-input"
                  placeholder={I18n.format('Exterayond.IconPacks.Create.Author', true) as string}
                  value={newAuthor()}
                  onInput={(e) => setNewAuthor(e.currentTarget.value)}
                />
                <input
                  type="text"
                  class="input-field-input"
                  placeholder={I18n.format('Exterayond.IconPacks.Create.Version', true) as string}
                  value={newVersion()}
                  onInput={(e) => setNewVersion(e.currentTarget.value)}
                />
                <div class="exteraless-icon-pack-create-buttons">
                  <button type="submit" class="btn-primary btn-color-primary">
                    {i18n('Exterayond.IconPacks.CreateSubmit')}
                  </button>
                  <button
                    type="button"
                    class="btn-primary btn-color-primary is-secondary"
                    onClick={() => setShowCreateForm(false)}
                  >
                    {i18n('Exterayond.IconPacks.Cancel')}
                  </button>
                </div>
              </form>
            </Show>
          </Section>

          <Show when={activePacks().length}>
            <Section name="Exterayond.IconPacks.Active" caption="Exterayond.IconPacks.Active.Info">
              <For each={activePacks()}>{(pack, index) => (
                <div class="oe-icon-pack-card-item">
                  <Row clickable={(e) => {
                    if(findUpClassName(e.target as HTMLElement, ROW_CHECKBOX_FIELD_TOGGLE_CLASS)) return;
                    setPickedQuery('');
                    setExterayondSetting('OEIconPacksEditing', pack.packId);
                  }}>
                    <Row.CheckboxFieldToggle>
                      <CheckboxFieldTsx
                        toggle
                        checked={true}
                        onChange={() => toggleIconPackActive(pack.packId)}
                      />
                    </Row.CheckboxFieldToggle>
                    <Row.Title
                      titleRight={
                        <IconPackActions
                          pack={pack}
                          isActive={true}
                          index={index()}
                          totalActive={activePacks().length}
                          onMove={(delta) => moveActiveIconPack(pack.packId, delta)}
                          onEdit={() => {
                            setPickedQuery('');
                            setExterayondSetting('OEIconPacksEditing', pack.packId);
                          }}
                          onExport={() => handleExport(pack)}
                          onDelete={() => handleDelete(pack)}
                        />
                      }
                    >
                      {pack.packName}
                    </Row.Title>
                    <Row.Subtitle>{formatPackSubtitle(pack)}</Row.Subtitle>
                  </Row>
                  <IconPackPreviewStrip
                    icons={getCustomPackPreviewIcons(pack)}
                    getAssetUrl={(icon) => resolvePackAssetForWebIcon(pack, icon)}
                  />
                </div>
              )}</For>
            </Section>
          </Show>

          <Section name="Exterayond.IconPacks.Available">
            <Show when={inactivePacks().length} fallback={
              <Show when={!activePacks().length}>
                <Row>
                  <Row.Title>{i18n('Exterayond.IconPacks.Empty')}</Row.Title>
                </Row>
              </Show>
            }>
              <For each={inactivePacks()}>{(pack) => (
                <div class="oe-icon-pack-card-item">
                  <Row clickable={(e) => {
                    if(findUpClassName(e.target as HTMLElement, ROW_CHECKBOX_FIELD_TOGGLE_CLASS)) return;
                    setPickedQuery('');
                    setExterayondSetting('OEIconPacksEditing', pack.packId);
                  }}>
                    <Row.CheckboxFieldToggle>
                      <CheckboxFieldTsx
                        toggle
                        checked={false}
                        onChange={() => toggleIconPackActive(pack.packId)}
                      />
                    </Row.CheckboxFieldToggle>
                    <Row.Title
                      titleRight={
                        <IconPackActions
                          pack={pack}
                          isActive={false}
                          onEdit={() => {
                            setPickedQuery('');
                            setExterayondSetting('OEIconPacksEditing', pack.packId);
                          }}
                          onExport={() => handleExport(pack)}
                          onDelete={() => handleDelete(pack)}
                        />
                      }
                    >
                      {pack.packName}
                    </Row.Title>
                    <Row.Subtitle>{formatPackSubtitle(pack)}</Row.Subtitle>
                  </Row>
                  <IconPackPreviewStrip
                    icons={getCustomPackPreviewIcons(pack)}
                    getAssetUrl={(icon) => resolvePackAssetForWebIcon(pack, icon)}
                  />
                </div>
              )}</For>
            </Show>
          </Section>
        </>
      }
    >
      {(pack) => (
        <IconPackEditorView
          pack={pack}
          initialQuery={pickedQuery()}
          onBack={() => {
            setPickedQuery('');
            setExterayondSetting('OEIconPacksEditing', '');
          }}
          onExport={() => handleExport(pack)}
          onChanged={refreshPacks}
        />
      )}
    </Show>
  );
};

export default ExterayondIconPacks;
