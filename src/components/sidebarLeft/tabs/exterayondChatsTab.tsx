import {createSignal, For, onMount} from 'solid-js';
import Row from '@components/rowTsx';
import Section from '@components/section';
import RangeSettingSelector from '@components/rangeSettingSelector';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import LottieAnimation from '@components/lottieAnimation';
import {toastNew} from '@components/toast';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import I18n, {i18n, LangPackKey} from '@lib/langPack';
import {
  getTrackingFilterStatus,
  resetTrackingFilterRules,
  updateTrackingFilterRules,
  type TrackingFilterStatus
} from '@lib/linkCleaner';
import {
  useExterayondSettings,
  getStickerTimeMode,
  setStickerTimeMode,
  getStickerScale,
  getOpenLinkConfirmation,
  setOpenLinkConfirmation,
  parseQuickReactions,
  DOUBLE_TAP_ACTIONS,
  DOUBLE_TAP_INCOMING_OPTIONS,
  DOUBLE_TAP_OUTGOING_OPTIONS,
  doubleTapActionLangKey,
  getTextStyleOrder,
  formatTextStyleOrder,
  type TextStyleButtonId
} from '@stores/exterayondSettings';
import type {ExterayondSettingsKey} from '@stores/exterayondSettings';

/**
 * The Chats category of the exteraless Preferences hub: every control is a
 * ported Android `ChatsConfig` setting with its behavior wired into Web K.
 * Labels and ranges follow strings_oe_chats.xml / `OpenExteraChatsActivity`.
 */
const ToggleRow = (props: {
  settingKey: ExterayondSettingsKey;
  title: LangPackKey;
  subtitle?: LangPackKey;
}) => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  return (
    <Row>
      <Row.CheckboxFieldToggle>
        <CheckboxFieldTsx
          toggle
          checked={exterayondSettings[props.settingKey] as boolean}
          onChange={(value) => setExterayondSetting(props.settingKey, value)}
        />
      </Row.CheckboxFieldToggle>
      <Row.Title>{i18n(props.title)}</Row.Title>
      {props.subtitle && <Row.Subtitle>{i18n(props.subtitle)}</Row.Subtitle>}
    </Row>
  );
};

const STRIP_TRACKING_TOGGLES: Array<[key: ExterayondSettingsKey, langKey: LangPackKey]> = [
  ['OEChatsStripTrackingOnOpen', 'Exterayond.StripTrackingOnOpen'],
  ['OEChatsStripTrackingOnPaste', 'Exterayond.StripTrackingOnPaste']
];

const PAUSE_TOGGLES: Array<[key: ExterayondSettingsKey, langKey: LangPackKey]> = [
  ['AutoPauseVideo', 'Exterayond.PauseVideo'],
  ['OEChatsPauseVoice', 'Exterayond.PauseVoice'],
  ['OEChatsPauseRound', 'Exterayond.PauseRound']
];

const REACTION_TOGGLES: Array<[key: ExterayondSettingsKey, langKey: LangPackKey]> = [
  ['OEChatsHideReactionsChannels', 'Exterayond.HideReactions.Channels'],
  ['OEChatsHideReactionsGroups', 'Exterayond.HideReactions.Groups'],
  ['OEChatsHideReactionsPrivate', 'Exterayond.HideReactions.Private']
];

const TEXT_STYLE_LABELS: Record<TextStyleButtonId, LangPackKey> = {
  bold: 'KeyboardShortcuts.Action.Bold',
  italic: 'KeyboardShortcuts.Action.Italic',
  underline: 'KeyboardShortcuts.Action.Underline',
  strikethrough: 'KeyboardShortcuts.Action.Strikethrough',
  quote: 'Quote',
  spoiler: 'KeyboardShortcuts.Action.Spoiler',
  date: 'AddDate',
  link: 'KeyboardShortcuts.Action.Link',
  monospace: 'KeyboardShortcuts.Action.Monospace',
  highlight: 'Chat.Input.Editor.Format.Highlight',
  subscript: 'Chat.Input.Editor.Format.Subscript',
  superscript: 'Chat.Input.Editor.Format.Superscript'
};

const ExterayondChats = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [tab] = useSuperTab();
  const [filterStatus, setFilterStatus] = createSignal<TrackingFilterStatus>();
  const [filterBusy, setFilterBusy] = createSignal(false);

  onMount(() => {
    void getTrackingFilterStatus().then(setFilterStatus).catch(() => {});
  });

  const filterStatusLabel = () => {
    const status = filterStatus();
    if(!status) return i18n('Exterayond.StripTracking.StatusLoading');
    const source = I18n.format(status.isCustom ? 'Exterayond.StripTracking.SourceCustom' : 'Exterayond.StripTracking.SourceBundled', true);
    const updated = status.updatedAt || '—';
    return I18n.format('Exterayond.StripTracking.StatusValue', true, [source, status.ruleCount, updated]);
  };

  const handleUpdateFilter = async() => {
    if(filterBusy()) return;
    setFilterBusy(true);
    try {
      const next = await updateTrackingFilterRules();
      setFilterStatus(next);
      toastNew({langPackKey: 'Exterayond.StripTracking.UpdateDone', langPackArguments: [next.ruleCount]});
    } catch{
      toastNew({langPackKey: 'Exterayond.StripTracking.UpdateFailed'});
    } finally {
      setFilterBusy(false);
    }
  };

  const handleResetFilter = async() => {
    if(filterBusy()) return;
    setFilterBusy(true);
    try {
      const next = await resetTrackingFilterRules();
      setFilterStatus(next);
      toastNew({langPackKey: 'Exterayond.StripTracking.ResetDone'});
    } catch{
      toastNew({langPackKey: 'Error.AnError'});
    } finally {
      setFilterBusy(false);
    }
  };

  // * CHAT-10 — the selector offers the filtered option list (Android's
  // * showDoubleTapOptions minus the values the web cannot back), while the
  // * store keeps the Android enum verbatim. An imported value outside the
  // * list displays as Disable until the selector moves it.
  const doubleTapSection = (
    <Section name="Exterayond.DoubleTap" caption="Exterayond.DoubleTap.Info">
      <ExterayondSelectRow
        title="Exterayond.DoubleTapIncoming"
        value={exterayondSettings.DoubleTapAction}
        options={DOUBLE_TAP_INCOMING_OPTIONS.map((value) => ({
          value,
          label: doubleTapActionLangKey(value)
        }))}
        onChange={(value) => setExterayondSetting('DoubleTapAction', value)}
      />
      <ExterayondSelectRow
        title="Exterayond.DoubleTapOutgoing"
        value={exterayondSettings.DoubleTapActionOut}
        options={DOUBLE_TAP_OUTGOING_OPTIONS.map((value) => ({
          value,
          label: doubleTapActionLangKey(value)
        }))}
        onChange={(value) => setExterayondSetting('DoubleTapActionOut', value)}
      />
      {/* CHAT-11 — the reaction row exists only while an action sends one
          (OpenExteraChatsActivity's doubleTapReactionRow condition); it opens
          the stock quick-reaction subtab, the web's own reaction chooser */}
      {(exterayondSettings.DoubleTapAction === DOUBLE_TAP_ACTIONS.SEND_REACTIONS ||
        exterayondSettings.DoubleTapActionOut === DOUBLE_TAP_ACTIONS.SEND_REACTIONS) && (
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppQuickReactionTab).open()}>
          <Row.Title>{i18n('Exterayond.DoubleTapReaction')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.DoubleTap.ReactionInfo')}</Row.Subtitle>
        </Row>
      )}
    </Section>
  );

  return (
    <>
      <Section name="Exterayond.Chats.Messages">
        <ToggleRow settingKey="OEChatsRemoveMessageTail" title="Exterayond.RemoveMessageTail" />
        <ToggleRow settingKey="UseEditedIcon" title="Exterayond.UseEditedIcon" />
        <ToggleRow settingKey="DateOfForwardedMsg" title="Exterayond.DateOfForwardedMsg" subtitle="Exterayond.DateOfForwardedMsg.Info" />
        <ToggleRow settingKey="ShowTimeHint" title="Exterayond.MessageTimeDetails" subtitle="Exterayond.MessageTimeDetails.Info" />
        <ToggleRow settingKey="OEChatsShowResultsBeforeVoting" title="Exterayond.ShowResultsBeforeVoting" subtitle="Exterayond.ShowResultsBeforeVoting.Info" />
        <ToggleRow settingKey="ShowOnlineStatus" title="Exterayond.ShowOnlineStatus" subtitle="Exterayond.ShowOnlineStatus.Info" />
        <ToggleRow settingKey="OEChatsAlwaysSendInHD" title="Exterayond.AlwaysSendInHD" />
        <ToggleRow settingKey="OEChatsPreferOriginalQuality" title="Exterayond.PreferOriginalQuality" />
        <ToggleRow settingKey="DontAutoPlayNextVoice" title="Exterayond.DontAutoPlayNextVoice" />
      </Section>
      <Section name="Exterayond.Chats.Replies">
        <ToggleRow settingKey="OEChatsReplyColors" title="Exterayond.ReplyColors" />
        <ToggleRow settingKey="OEChatsReplyEmoji" title="Exterayond.ReplyEmoji" />
        <ToggleRow settingKey="OEChatsReplyBackground" title="Exterayond.ReplyBackground" />
      </Section>
      <Section name="Exterayond.InlineResults" caption="Exterayond.InlineResults.Info">
        <ToggleRow settingKey="OEChatsInlineResults" title="Exterayond.InlineResults" subtitle="Exterayond.InlineResults.Info" />
        <details open={exterayondSettings.OEChatsInlineResults}>
          <summary style={{padding: '0.375rem 1rem', cursor: 'pointer', 'font-size': '0.8125rem', color: 'var(--secondary-text-color)'}}>
            {i18n('Exterayond.InlineResults.Options')}
          </summary>
          <ToggleRow settingKey="OEChatsInlineMathResult" title="Exterayond.InlineMath" subtitle="Exterayond.InlineMath.Info" />
          <ToggleRow settingKey="OEChatsInlineCurrency" title="Exterayond.InlineCurrency" subtitle="Exterayond.InlineCurrency.Info" />
          <ToggleRow settingKey="OEChatsInlineAutoTargetCurrency" title="Exterayond.InlineAutoTargetCurrency" subtitle="Exterayond.InlineAutoTargetCurrency.Info" />
          <ToggleRow settingKey="OEChatsInlineUnitConversion" title="Exterayond.InlineUnits" subtitle="Exterayond.InlineUnits.Info" />
          <ToggleRow settingKey="OEChatsInlineTimeZones" title="Exterayond.InlineTimeZones" subtitle="Exterayond.InlineTimeZones.Info" />
          <ToggleRow settingKey="OEChatsInlineDigitGrouping" title="Exterayond.InlineDigitGrouping" subtitle="Exterayond.InlineDigitGrouping.Info" />
          <ToggleRow settingKey="OEChatsInlineGhostPreview" title="Exterayond.InlineGhostPreview" subtitle="Exterayond.InlineGhostPreview.Info" />
          <ExterayondSelectRow
            title="Exterayond.InlineAngleUnit"
            value={exterayondSettings.OEChatsInlineAngleUnit}
            options={[
              {value: 0, label: 'Exterayond.InlineAngleUnit.Rad'},
              {value: 1, label: 'Exterayond.InlineAngleUnit.Deg'}
            ]}
            onChange={(value) => setExterayondSetting('OEChatsInlineAngleUnit', value)}
          />
        </details>
      </Section>
      <Section name="Exterayond.Chats.StickersAndInput">
        <ToggleRow settingKey="OEChatsSendPremiumEmojiAsSticker" title="Exterayond.PremiumEmojiFallback" subtitle="Exterayond.PremiumEmojiFallback.Info" />
        <ToggleRow settingKey="OEChatsClickToggleRecordMode" title="Exterayond.ClickToggleRecordMode" subtitle="Exterayond.ClickToggleRecordMode.Info" />
        <ToggleRow settingKey="OEMediaVoiceNoiseSuppression" title="Exterayond.VoiceNoiseSuppression" subtitle="Exterayond.VoiceNoiseSuppression.Info" />
        <ToggleRow settingKey="OEMediaVoiceGainBoost" title="Exterayond.VoiceGainBoost" subtitle="Exterayond.VoiceGainBoost.Info" />
        <ToggleRow settingKey="DontSendGreetingSticker" title="Exterayond.DisableGreetingSticker" subtitle="Exterayond.DisableGreetingSticker.Info" />
        <ToggleRow settingKey="DisableTrending" title="Exterayond.DisableTrending" subtitle="Exterayond.DisableTrending.Info" />
        <ToggleRow settingKey="hideGroupSticker" title="Exterayond.HideGroupSticker" subtitle="Exterayond.HideGroupSticker.Info" />
        <ToggleRow settingKey="hideSendAsChannel" title="Exterayond.HideSendAsPeer" subtitle="Exterayond.HideSendAsPeer.Info" />
        <ToggleRow settingKey="OEChatsKeepAttachButton" title="Exterayond.KeepAttachButton" subtitle="Exterayond.KeepAttachButton.Info" />
        <ToggleRow settingKey="OEChatsHideMoneyButton" title="Exterayond.HideMoneyButton" subtitle="Exterayond.HideMoneyButton.Info" />
        <ToggleRow settingKey="OEChatsDisableMarkdown" title="Exterayond.DisableMarkdown" subtitle="Exterayond.DisableMarkdown.Info" />
      </Section>
      <Section name="Exterayond.Chats.Interface">
        <ToggleRow settingKey="OEChatsHideCallButton" title="Exterayond.HideCallButton" />
        <ToggleRow settingKey="OEChatsHideChannelSearchButton" title="Exterayond.HideSearchButton" />
        <ToggleRow settingKey="HideShareButtonInChannel" title="Exterayond.HideShareButton" />
        <ToggleRow settingKey="HideGiftButtonInChannel" title="Exterayond.HideGiftButton" />
        <ToggleRow settingKey="HidePremiumSection" title="Exterayond.HidePremiumSection" />
        <ToggleRow settingKey="HideHelpSection" title="Exterayond.HideHelpSection" />
        <ToggleRow settingKey="HideStoriesFromHeader" title="Exterayond.HideStories" subtitle="Exterayond.HideStories.Info" />
        <ToggleRow settingKey="HideDialogsSearchField" title="Exterayond.HideSearchBar" />
        <ToggleRow settingKey="OEAppearanceHideAiEditor" title="Exterayond.HideAiEditor" />
        <ToggleRow settingKey="OEAppearanceHideMessageSummary" title="Exterayond.HideMessageSummary" />
        <ToggleRow settingKey="DisableDialogsFloatingButton" title="Exterayond.HideFloatingButton" />
        <ToggleRow settingKey="HideAllTab" title="Exterayond.HideAllChats" />
        <ToggleRow settingKey="OEChatsUnreadCapsule" title="Exterayond.UnreadCapsule" subtitle="Exterayond.UnreadCapsule.Info" />
        <ToggleRow settingKey="OEChatsDontAutoplayWidgets" title="Exterayond.DontAutoplayWidgets" subtitle="Exterayond.DontAutoplayWidgets.Info" />
      </Section>
      <Section name="Exterayond.Chats.Confirmations">
        <ToggleRow settingKey="DeleteChatForBothSides" title="Exterayond.DeleteChatForBothSides" subtitle="Exterayond.DeleteChatForBothSides.Info" />
        <ToggleRow settingKey="ConfirmAVMessage" title="Exterayond.AskBeforeAVMessage" subtitle="Exterayond.AskBeforeAVMessage.Info" />
        <ToggleRow settingKey="AskBeforeCalling" title="Exterayond.AskBeforeCalling" />
        <ToggleRow settingKey="repeatConfirm" title="Exterayond.AskWhenRepeating" />
        <ToggleRow settingKey="DisableClickCommandToSend" title="Exterayond.AskBeforeBotCommand" />
      </Section>
      <Section name="Exterayond.BottomButton">
        <ExterayondSelectRow
          title="Exterayond.BottomButton"
          value={exterayondSettings.OEChatsBottomButton}
          options={[
            {value: 0, label: 'Exterayond.BottomButton.Hide'},
            {value: 1, label: 'Exterayond.BottomButton.Mute'},
            {value: 2, label: 'Exterayond.BottomButton.Discuss'}
          ]}
          onChange={(value) => setExterayondSetting('OEChatsBottomButton', value)}
        />
      </Section>
      <Section name="Exterayond.OpenLinkPolicy" caption="Exterayond.OpenLinkPolicy.Info">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.FixLinkPreview}
              onChange={(value) => setExterayondSetting('FixLinkPreview', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.FixLinkPreview')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.FixLinkPreview.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.DisableLinkPreviewByDefault}
              onChange={(value) => setExterayondSetting('DisableLinkPreviewByDefault', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.DisableLinkPreviewByDefault')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.DisableLinkPreviewByDefault.Info')}</Row.Subtitle>
        </Row>
        <ExterayondSelectRow
          title="Exterayond.OpenLinkPolicy"
          value={getOpenLinkConfirmation()}
          options={[
            {value: 0, label: 'Exterayond.OpenLinkPolicy.Hidden'},
            {value: 1, label: 'Exterayond.OpenLinkPolicy.All'},
            {value: 2, label: 'Exterayond.OpenLinkPolicy.Never'}
          ]}
          onChange={setOpenLinkConfirmation}
        />
      </Section>
      <Section name="Exterayond.DisableGlobalSearch">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.DisableGlobalSearch}
              onChange={(value) => setExterayondSetting('DisableGlobalSearch', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.DisableGlobalSearch')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.HashtagSearch" caption="Exterayond.HashtagSearch.Info">
        <ExterayondSelectRow
          title="Exterayond.HashtagSearch.Chats"
          value={exterayondSettings.SearchHashtagDefaultPageChat}
          options={[
            {value: 0, label: 'Search.Types.ThisChat'},
            {value: 1, label: 'Search.Types.MyMessages'},
            {value: 2, label: 'Search.Types.PublicPosts'}
          ]}
          onChange={(value) => setExterayondSetting('SearchHashtagDefaultPageChat', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.HashtagSearch.Channels"
          value={exterayondSettings.SearchHashtagDefaultPageChannel}
          options={[
            {value: 0, label: 'Search.Types.ThisChat'},
            {value: 1, label: 'Search.Types.MyMessages'},
            {value: 2, label: 'Search.Types.PublicPosts'}
          ]}
          onChange={(value) => setExterayondSetting('SearchHashtagDefaultPageChannel', value)}
        />
      </Section>
      <Section name="Exterayond.StripTracking">
        {STRIP_TRACKING_TOGGLES.map(([key, langKey]) => (
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings[key] as boolean}
                onChange={(value) => setExterayondSetting(key, value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n(langKey)}</Row.Title>
          </Row>
        ))}
        <Row>
          <Row.Title>{i18n('Exterayond.StripTracking.Status')}</Row.Title>
          <Row.Subtitle>{filterStatusLabel()}</Row.Subtitle>
        </Row>
        <Row disabled={filterBusy()} clickable={() => void handleUpdateFilter()}>
          <Row.Icon icon="reload_star" />
          <Row.Title>{i18n('Exterayond.StripTracking.Update')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.StripTracking.UpdateInfo')}</Row.Subtitle>
        </Row>
        <Row disabled={filterBusy() || !filterStatus()?.isCustom} clickable={() => void handleResetFilter()}>
          <Row.Icon icon="delete" />
          <Row.Title>{i18n('Exterayond.StripTracking.Reset')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.ChannelPosts" caption="Exterayond.ChannelPosts.Info">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEChatsWideChannelPosts}
              onChange={(value) => setExterayondSetting('OEChatsWideChannelPosts', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.WideChannelPosts')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEShowFeedTab}
              onChange={(value) => setExterayondSetting('OEShowFeedTab', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Feed.ShowTab')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Feed.ShowTab.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEShowFeedUnreadCounter}
              onChange={(value) => setExterayondSetting('OEShowFeedUnreadCounter', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Feed.ShowUnreadCounter')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEChatsWideFeedPosts}
              onChange={(value) => setExterayondSetting('OEChatsWideFeedPosts', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Feed.WidePosts')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondFeedTab).open()}>
          <Row.Icon icon="channel" />
          <Row.Title>{i18n('Exterayond.Feed.Open')}</Row.Title>
        </Row>
      </Section>
      {/* MENU-03 — the chat menu composition (Android's chatMenu group): the
          web rows only where Web K's header menu carries the item; the rest of
          Android's 13 are recorded in the checklist with their dispositions */}
      <Section name="Exterayond.ChatMenu">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.ChatMenuItemBoostGroup as boolean}
              onChange={(value) => setExterayondSetting('ChatMenuItemBoostGroup', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('BoostGroup')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.ChatMenuItemLinkedChat as boolean}
              onChange={(value) => setExterayondSetting('ChatMenuItemLinkedChat', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('ViewDiscussion')}</Row.Title>
        </Row>
      </Section>
      {/* MENU-05 — the message menu composition (Android's messageMenu group):
          the toggles with a real web handler behind them, in Android's row
          order (Repeat < Reactions < CopyLink < AddToFavorites) plus the
          message-menu visibility toggles */}
      <Section name="Exterayond.MessageMenu">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.showRepeat}
              onChange={(value) => setExterayondSetting('showRepeat', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.MenuRepeat')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.MenuRepeat.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.Reactions as boolean}
              onChange={(value) => setExterayondSetting('Reactions', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Reactions')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.MenuReactions.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.CopyLink as boolean}
              onChange={(value) => setExterayondSetting('CopyLink', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('CopyLink')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.AddToFavorites as boolean}
              onChange={(value) => setExterayondSetting('AddToFavorites', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('AddToFavorites')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.MenuAddToFavorites.Info')}</Row.Subtitle>
        </Row>
        <ToggleRow settingKey="showAddToSavedMessages" title="Exterayond.MenuAddToSaved" />
        <ToggleRow settingKey="CopyPhoto" title="Exterayond.MenuCopyPhoto" />
        <ToggleRow settingKey="showViewHistory" title="Exterayond.MenuHistory" />
        <ToggleRow settingKey="showReport" title="Exterayond.MenuReport" />
        <ToggleRow settingKey="showMessageDetails" title="Exterayond.MenuDetails" />
      </Section>
      {/* MENU-06 — all 13/13 composer formatting tooltip buttons (12 Text* keys + AI editor) */}
      <Section name="Exterayond.TextStyle" caption="Exterayond.TextStyle.Info">
        <details class="exterayond-options-reveal">
          <summary>{i18n('Exterayond.TextStyle.Customize')}</summary>
          <ToggleRow settingKey="TextBold" title="KeyboardShortcuts.Action.Bold" />
          <ToggleRow settingKey="TextItalic" title="KeyboardShortcuts.Action.Italic" />
          <ToggleRow settingKey="TextUnderline" title="KeyboardShortcuts.Action.Underline" />
          <ToggleRow settingKey="TextStrikethrough" title="KeyboardShortcuts.Action.Strikethrough" />
          <ToggleRow settingKey="TextQuote" title="Quote" />
          <ToggleRow settingKey="TextSpoiler" title="KeyboardShortcuts.Action.Spoiler" />
          <ToggleRow settingKey="TextLink" title="KeyboardShortcuts.Action.Link" />
          <ToggleRow settingKey="TextCreateDate" title="AddDate" />
          <ToggleRow settingKey="TextMonospace" title="KeyboardShortcuts.Action.Monospace" />
          <ToggleRow settingKey="TextHighlight" title="Chat.Input.Editor.Format.Highlight" />
          <ToggleRow settingKey="TextSubscript" title="Chat.Input.Editor.Format.Subscript" />
          <ToggleRow settingKey="TextSuperscript" title="Chat.Input.Editor.Format.Superscript" />
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={!exterayondSettings.OEAppearanceHideAiEditor}
                onChange={(value) => setExterayondSetting('OEAppearanceHideAiEditor', !value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n('Chat.Input.Editor.Toolbar.AI')}</Row.Title>
          </Row>
        </details>
        <details class="exterayond-options-reveal">
          <summary>{i18n('Exterayond.TextStyle.Order')}</summary>
          <div class="oe-textstyle-order-list">
            <For each={getTextStyleOrder(exterayondSettings.OEChatsTextStyleOrder)}>
              {(id, idx) => {
                const move = (delta: number) => {
                  const list = getTextStyleOrder(exterayondSettings.OEChatsTextStyleOrder);
                  const from = list.indexOf(id);
                  const to = from + delta;
                  if(from < 0 || to < 0 || to >= list.length) return;
                  [list[from], list[to]] = [list[to], list[from]];
                  setExterayondSetting('OEChatsTextStyleOrder', formatTextStyleOrder(list));
                };
                return (
                  <div class="oe-textstyle-order-row">
                    <span class="oe-textstyle-order-label">{i18n(TEXT_STYLE_LABELS[id])}</span>
                    <button
                      type="button"
                      class="oe-textstyle-order-btn"
                      disabled={idx() === 0}
                      onClick={() => move(-1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      class="oe-textstyle-order-btn"
                      disabled={idx() === getTextStyleOrder(exterayondSettings.OEChatsTextStyleOrder).length - 1}
                      onClick={() => move(1)}
                    >
                      ↓
                    </button>
                  </div>
                );
              }}
            </For>
          </div>
          <Row clickable={() => setExterayondSetting('OEChatsTextStyleOrder', '')}>
            <Row.Title>{i18n('Exterayond.TextStyle.ResetOrder')}</Row.Title>
          </Row>
        </details>
      </Section>
      {/* MENU-07 — all 6/6 media viewer action controls */}
      <Section name="Exterayond.MediaViewerMenu">
        <details class="exterayond-options-reveal">
          <summary>{i18n('Exterayond.MediaViewerMenu.Customize')}</summary>
          <ToggleRow settingKey="MediaViewerMenuItemForward" title="Exterayond.MediaViewerMenu.Forward" />
          <ToggleRow settingKey="MediaViewerMenuItemDownload" title="MediaViewer.Context.Download" />
          <ToggleRow settingKey="MediaViewerMenuItemCopy" title="Copy" />
          <ToggleRow settingKey="MediaViewerMenuItemEdit" title="Edit" />
          <ToggleRow settingKey="MediaViewerMenuItemDelete" title="Delete" />
          <ToggleRow settingKey="MediaViewerMenuItemRotate" title="MediaEditor.RotateLeft" />
          <ToggleRow settingKey="MediaViewerMenuItemNoQuoteForward" title="Exterayond.MediaMenu.NoQuoteForward" />
          <ToggleRow settingKey="MediaViewerMenuItemScanQRCode" title="Exterayond.MediaMenu.ScanQRCode" />
          <ToggleRow settingKey="MediaViewerMenuItemSetProfilePhoto" title="SetAsMain" />
        </details>
      </Section>
      {/* MENU-08 — selection action bar controls */}
      <Section name="Exterayond.ActionBarButtons">
        <details class="exterayond-options-reveal">
          <summary>{i18n('Exterayond.ActionBarButtons.Customize')}</summary>
          <ToggleRow settingKey="ActionBarButtonForward" title="Exterayond.ActionBarButtons.Forward" />
          <ToggleRow settingKey="ActionBarButtonDelete" title="Delete" />
          <ToggleRow settingKey="ActionBarButtonSendNow" title="MessageScheduleSend" />
          <ToggleRow settingKey="ActionBarButtonCopy" title="Copy" />
          <ToggleRow settingKey="ActionBarButtonSave" title="SavedMessages" />
          <ToggleRow settingKey="ActionBarButtonEdit" title="Edit" />
          <ToggleRow settingKey="ActionBarButtonReply" title="Reply" />
          <ToggleRow settingKey="ActionBarButtonSelectBetween" title="Exterayond.ActionBarButtons.SelectBetween" />
        </details>
      </Section>
      <Section name="Exterayond.ChatMenu.Extras">
        <details class="exterayond-options-reveal">
          <summary>{i18n('Exterayond.ChatMenu.Customize')}</summary>
          <ToggleRow settingKey="ChatMenuItemToBeginning" title="Exterayond.ChatMenu.ToBeginning" />
          <ToggleRow settingKey="ChatMenuItemGoToMessage" title="Exterayond.ChatMenu.GoToMessage" />
          <ToggleRow settingKey="ChatMenuItemHideTitle" title="Exterayond.ChatMenu.HideTitle" />
          <ToggleRow settingKey="ChatMenuItemDeleteOwnMessages" title="Exterayond.ChatMenu.DeleteOwnMessages" />
          <ToggleRow settingKey="ShowCopyAsSticker" title="Exterayond.Menu.CopyAsSticker" />
          <ToggleRow settingKey="ShowReplyInPrivate" title="Exterayond.Menu.ReplyInPrivate" />
          <ToggleRow settingKey="ShowRepeatAsCopy" title="Exterayond.Menu.RepeatAsCopy" />
          <ToggleRow settingKey="ShowShareMessages" title="Exterayond.Menu.ShareMessages" />
          <ToggleRow settingKey="ShowAdminActions" title="Exterayond.Menu.AdminActions" />
          <ToggleRow settingKey="ShowChangePermissions" title="Exterayond.Menu.ChangePermissions" />
        </details>
      </Section>
      <Section name="Exterayond.DefaultDeleteMenu">
        <ToggleRow settingKey="DefaultDeleteMenuBanUsers" title="Exterayond.DefaultDeleteMenu.BanUsers" />
        <ToggleRow settingKey="DefaultDeleteMenuReportSpam" title="Exterayond.DefaultDeleteMenu.ReportSpam" />
        <ToggleRow settingKey="DefaultDeleteMenuDeleteAll" title="Exterayond.DefaultDeleteMenu.DeleteAll" />
      </Section>
      {doubleTapSection}
      <Section name="Exterayond.StickerSize" caption="Exterayond.StickerSize.Info">
        <RangeSettingSelector
          textLeft={i18n('Exterayond.StickerSize')}
          textRight={(value) => '' + Math.round(value * 10) / 10}
          value={exterayondSettings.stickerSize}
          minValue={4}
          maxValue={20}
          step={0.1}
          onChange={(value) => setExterayondSetting('stickerSize', value)}
        />
        <div aria-hidden="true" style="height:280px;display:grid;place-items:center;">
          <div style={{width: '200px', height: '200px', transform: `scale(${getStickerScale()})`}}>
            <LottieAnimation lottieLoader={hotReloadGuard.lottieLoader} name="UtyanDiscussion" size={200} lottieOptions={{autoplay: false}} />
          </div>
        </div>
      </Section>
      <Section name="Exterayond.StickerShape">
        <ExterayondSelectRow
          title="Exterayond.StickerShape"
          value={exterayondSettings.OEChatsStickerShape}
          options={[
            {value: 0, label: 'Exterayond.StickerShape.Default'},
            {value: 1, label: 'Exterayond.StickerShape.Rounded'},
            {value: 2, label: 'Exterayond.StickerShape.AsMessage'}
          ]}
          onChange={(value) => setExterayondSetting('OEChatsStickerShape', value)}
        />
      </Section>
      <Section name="Exterayond.StickerTime">
        <ExterayondSelectRow
          title="Exterayond.StickerTime"
          value={getStickerTimeMode()}
          options={[
            {value: 0, label: 'Exterayond.StickerTime.Default'},
            {value: 1, label: 'Exterayond.StickerTime.Side'},
            {value: 2, label: 'Exterayond.StickerTime.Hidden'}
          ]}
          onChange={setStickerTimeMode}
        />
      </Section>
      <Section caption="Exterayond.ShowSmallGIF.Info">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.ShowSmallGIF}
              onChange={(value) => setExterayondSetting('ShowSmallGIF', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.ShowSmallGIF')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.PauseOnMinimize">
        {PAUSE_TOGGLES.map(([key, langKey]) => (
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings[key] as boolean}
                onChange={(value) => setExterayondSetting(key, value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n(langKey)}</Row.Title>
          </Row>
        ))}
      </Section>
      <Section name="Exterayond.HideReactions">
        {REACTION_TOGGLES.map(([key, langKey]) => (
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings[key] as boolean}
                onChange={(value) => setExterayondSetting(key, value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n(langKey)}</Row.Title>
          </Row>
        ))}
      </Section>
      <Section name="Exterayond.QuickReactions" caption="Exterayond.QuickReactions.Info">
        <div style="padding:8px 16px 12px;display:flex;flex-direction:column;gap:8px;">
          <input
            type="text"
            value={exterayondSettings.OEChatsQuickReactions}
            placeholder={I18n.format('Exterayond.QuickReactions.Placeholder', true)}
            style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid var(--border-color);background:var(--background-color);color:var(--primary-text-color);font-size:14px;"
            onChange={(e) => setExterayondSetting('OEChatsQuickReactions', e.currentTarget.value.trim())}
          />
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            {['👍', '❤️', '🔥', '😂', '🎉', '😢', '👏', '🤯', '🙏', '👎'].map((emoji) => {
              const active = () => parseQuickReactions(exterayondSettings.OEChatsQuickReactions).includes(emoji);
              return (
                <button
                  type="button"
                  style={{
                    'padding': '4px 10px',
                    'border-radius': '999px',
                    'border': active() ? '1px solid var(--primary-color)' : '1px solid var(--border-color)',
                    'background': active() ? 'var(--light-filled-primary-color)' : 'transparent',
                    'font-size': '16px',
                    'cursor': 'pointer'
                  }}
                  onClick={() => {
                    const list = parseQuickReactions(exterayondSettings.OEChatsQuickReactions);
                    const next = list.includes(emoji) ? list.filter((x) => x !== emoji) : [...list, emoji];
                    setExterayondSetting('OEChatsQuickReactions', next.join(','));
                  }}
                >
                  {emoji}
                </button>
              );
            })}
            <button
              type="button"
              style="padding:4px 10px;border-radius:999px;border:1px solid var(--border-color);background:transparent;color:var(--secondary-text-color);font-size:12px;cursor:pointer;"
              onClick={() => setExterayondSetting('OEChatsQuickReactions', '')}
            >
              {i18n('Reset')}
            </button>
          </div>
        </div>
      </Section>
      <Section name="Exterayond.SplitView.Label">
        <ToggleRow settingKey="OEChatsShowSpoilersDirectly" title="Exterayond.Chats.ShowSpoilersDirectly" />
        <ToggleRow settingKey="OEChatsSendCommentAfterForward" title="Exterayond.Chats.SendCommentAfterForward" />
        <ToggleRow settingKey="OEChatsIgnoreBlocked" title="Exterayond.Chats.IgnoreBlocked" />
        <ToggleRow settingKey="OEChatsSwipeActionsEnabled" title="Exterayond.Chats.SwipeActions" />
        <ExterayondSelectRow
          title="Exterayond.Chats.SwipeLeft"
          value={exterayondSettings.OEChatsSwipeLeftAction}
          options={[
            {value: 0, label: 'Exterayond.Swipe.Off'},
            {value: 1, label: 'Reply'},
            {value: 2, label: 'Forward'},
            {value: 3, label: 'Copy'},
            {value: 4, label: 'Delete'}
          ]}
          onChange={(value) => setExterayondSetting('OEChatsSwipeLeftAction', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Chats.SwipeRight"
          value={exterayondSettings.OEChatsSwipeRightAction}
          options={[
            {value: 0, label: 'Exterayond.Swipe.Off'},
            {value: 1, label: 'Reply'},
            {value: 2, label: 'Forward'},
            {value: 3, label: 'Copy'},
            {value: 4, label: 'Delete'}
          ]}
          onChange={(value) => setExterayondSetting('OEChatsSwipeRightAction', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopSplitView}
              onChange={(value) => setExterayondSetting('OEDesktopSplitView', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.SplitView.Enable')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.SplitView.Info')}</Row.Subtitle>
        </Row>
      </Section>
    </>
  );
};

export default ExterayondChats;
