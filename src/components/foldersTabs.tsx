import Badge from '@components/badge';
import Tabs from '@components/tabs';
import FolderTitleTsx from '@components/folderTitleTsx';
import {IconTsx} from '@components/iconTsx';
import {getIconForFilter} from '@components/sidebarLeft/foldersSidebarContent/utils';
import {FOLDER_ID_ALL} from '@lib/appManagers/constants';
import I18n, {i18n} from '@lib/langPack';
import {clampExterayondSetting, useExterayondSettings} from '@stores/exterayondSettings';
import {getLocalFolderIcon} from '@lib/exterayondFolderIcons';
import useFolders from '@stores/folders';
import {createEffect, For, Show} from 'solid-js';

export default function FoldersTabs(props: {
  scrollableProps?: Partial<Parameters<typeof Tabs.MenuScrollable>[0]>,
  menuProps?: Partial<Parameters<typeof Tabs.Menu>[0]>,
  gradientProps?: Parameters<typeof Tabs.MenuGradient>[0]
}) {
  const {folderItems} = useFolders();
  const [exterayondSettings] = useExterayondSettings();
  const tabTitleType = () => clampExterayondSetting('TabTitleType', exterayondSettings.TabTitleType);

  const Tab = (item: typeof folderItems[0]) => {
    const title = () => {
      if(item.id === FOLDER_ID_ALL) {
        return i18n('FilterAllChatsShort');
      }

      return <FolderTitleTsx title={item.filter.title} textColor="secondary-text-color" />;
    };

    const labelText = () => item.id === FOLDER_ID_ALL ?
      I18n.format('FilterAllChatsShort', true) :
      (item.filter.title?.text || '');

    let tabEl: HTMLDivElement | undefined;
    createEffect(() => {
      if(!tabEl) return;
      if(tabTitleType() === 1) {
        const label = labelText();
        tabEl.title = label;
        tabEl.setAttribute('aria-label', label);
      } else {
        tabEl.removeAttribute('title');
        tabEl.removeAttribute('aria-label');
      }
    });

    const localIcon = () => exterayondSettings.OEAppearanceLocalPremiumFolderIcons ?
      getLocalFolderIcon(item.filter.id) :
      undefined;

    return (
      <Tabs.MenuTab
        ref={(ref) => {
          tabEl = ref;
          ref.dataset.filterId = '' + item.filter.id;
        }}
      >
        <Show
          when={localIcon()}
          fallback={
            <Show when={tabTitleType() !== 0}>
              <IconTsx icon={getIconForFilter(item.filter)} class="folders-tab-icon" />
            </Show>
          }
        >
          {(emoji) => <span class="folders-tab-icon oe-local-folder-icon" aria-hidden="true">{emoji()}</span>}
        </Show>
        <Show when={tabTitleType() !== 1}>
          <span class="text-super" dir="auto">
            {title()}
          </span>
        </Show>
        <Badge
          tag="div"
          size={20}
          color={item.notifications.muted ? 'gray' : 'primary'}
          count={item.notifications.count}
        />
      </Tabs.MenuTab>
    );
  };

  return (
    <Tabs>
      {props.gradientProps && <Tabs.MenuGradient {...props.gradientProps} />}
      <Tabs.MenuScrollable {...(props.scrollableProps || {})}>
        <Tabs.Menu {...(props.menuProps || {})}>
          <For each={folderItems}>{Tab}</For>
        </Tabs.Menu>
      </Tabs.MenuScrollable>
    </Tabs>
  );
}
