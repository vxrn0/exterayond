import Row from '@components/rowTsx';
import Section from '@components/section';
import RangeSettingSelector from '@components/rangeSettingSelector';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import LottieAnimation from '@components/lottieAnimation';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import {i18n, LangPackKey} from '@lib/langPack';
import {
  useExterayondSettings,
  getStickerTimeMode,
  setStickerTimeMode,
  getStickerScale,
  getOpenLinkConfirmation,
  setOpenLinkConfirmation,
  DOUBLE_TAP_ACTIONS,
  DOUBLE_TAP_INCOMING_OPTIONS,
  DOUBLE_TAP_OUTGOING_OPTIONS,
  doubleTapActionLangKey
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

const ExterayondChats = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [tab] = useSuperTab();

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
      <Section name="Exterayond.Chats.StickersAndInput">
        <ToggleRow settingKey="OEChatsInlineMathResult" title="Exterayond.InlineMath" subtitle="Exterayond.InlineMath.Info" />
        <ToggleRow settingKey="OEChatsInlineCurrency" title="Exterayond.InlineCurrency" subtitle="Exterayond.InlineCurrency.Info" />
        <ToggleRow settingKey="OEChatsSendPremiumEmojiAsSticker" title="Exterayond.PremiumEmojiFallback" subtitle="Exterayond.PremiumEmojiFallback.Info" />
        <ToggleRow settingKey="OEChatsClickToggleRecordMode" title="Exterayond.ClickToggleRecordMode" subtitle="Exterayond.ClickToggleRecordMode.Info" />
        <ToggleRow settingKey="OEMediaVoiceNoiseSuppression" title="Exterayond.VoiceNoiseSuppression" subtitle="Exterayond.VoiceNoiseSuppression.Info" />
        <ToggleRow settingKey="OEMediaVoiceGainBoost" title="Exterayond.VoiceGainBoost" subtitle="Exterayond.VoiceGainBoost.Info" />
        <ToggleRow settingKey="DontSendGreetingSticker" title="Exterayond.DisableGreetingSticker" subtitle="Exterayond.DisableGreetingSticker.Info" />
        <ToggleRow settingKey="DisableTrending" title="Exterayond.DisableTrending" subtitle="Exterayond.DisableTrending.Info" />
        <ToggleRow settingKey="hideGroupSticker" title="Exterayond.HideGroupSticker" subtitle="Exterayond.HideGroupSticker.Info" />
        <ToggleRow settingKey="hideSendAsChannel" title="Exterayond.HideSendAsPeer" subtitle="Exterayond.HideSendAsPeer.Info" />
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
      {/* MENU-06 — the text-style composition (Android's textStyleRow and
          TextStyleDialog): the formatting buttons the web tooltip carries and
          Android keys; the order editor and the Android-only items are
          recorded in the checklist */}
      <Section name="Exterayond.TextStyle" caption="Exterayond.TextStyle.Info">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextBold as boolean}
              onChange={(value) => setExterayondSetting('TextBold', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('KeyboardShortcuts.Action.Bold')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextItalic as boolean}
              onChange={(value) => setExterayondSetting('TextItalic', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('KeyboardShortcuts.Action.Italic')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextUnderline as boolean}
              onChange={(value) => setExterayondSetting('TextUnderline', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('KeyboardShortcuts.Action.Underline')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextStrikethrough as boolean}
              onChange={(value) => setExterayondSetting('TextStrikethrough', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('KeyboardShortcuts.Action.Strikethrough')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextQuote as boolean}
              onChange={(value) => setExterayondSetting('TextQuote', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Quote')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextSpoiler as boolean}
              onChange={(value) => setExterayondSetting('TextSpoiler', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('KeyboardShortcuts.Action.Spoiler')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextLink as boolean}
              onChange={(value) => setExterayondSetting('TextLink', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('KeyboardShortcuts.Action.Link')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TextCreateDate as boolean}
              onChange={(value) => setExterayondSetting('TextCreateDate', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('AddDate')}</Row.Title>
        </Row>
      </Section>
      {/* MENU-07 — the media viewer menu composition (Android's mediaViewerMenu
          group): the web viewer menu carries only the Forward row of Android's
          six; the rest are recorded in the checklist */}
      <Section name="Exterayond.MediaViewerMenu">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.MediaViewerMenuItemForward as boolean}
              onChange={(value) => setExterayondSetting('MediaViewerMenuItemForward', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.MediaViewerMenu.Forward')}</Row.Title>
        </Row>
      </Section>
      {/* MENU-08 — the selection action bar (Android's actionBarButtons group):
          the web bar carries only the forward button of Android's five; the
          rest are recorded in the checklist */}
      <Section name="Exterayond.ActionBarButtons">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.ActionBarButtonForward as boolean}
              onChange={(value) => setExterayondSetting('ActionBarButtonForward', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.ActionBarButtons.Forward')}</Row.Title>
        </Row>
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
      <Section name="Exterayond.SplitView.Label">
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
