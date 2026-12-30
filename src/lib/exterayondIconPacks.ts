import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import base64ToBytes from '@helpers/string/base64ToBytes';
import {hotListen} from '@helpers/hotModule';
import Icons from '@/icons';
import rootScope from '@lib/rootScope';
import {exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';

/**
 * Icon Packs subsystem (`ICONS-01..06`).
 *
 * Ports Android's `IconPack` / `IconPackStorage` / `IconPacksConfig` contract:
 * `.icons` ZIP archives (`metadata.json` + images) are validated against
 * zip-slip, size/entry limits, non-image extensions, and unsafe SVG payloads,
 * then persisted in IndexedDB (`exterayond_icon_packs`) with an in-memory Map
 * fallback when `indexedDB` is unavailable.
 *
 * Active packs resolve in `OEIconPacksActive` priority order (index 0 wins)
 * into `<style id="oe-icon-packs-style">`, gated by `:root.oe-icon-packs-enabled`
 * so stock Web K stays untouched whenever `OEIconPacksEnabled` is false.
 */

export interface ExterayondIconPack {
  schemaVersion: 1;
  packId: string;
  packName: string;
  author: string;
  version: string;
  /** Maps raw icon key (Web K `Icon` or Android drawable name) to relative path. */
  icons: Record<string, string>;
  /** Maps relative path to validated `data:image/...;base64,...` URI. */
  assets: Record<string, string>;
}

export const MAX_ENTRIES = 3000;
export const MAX_METADATA_SIZE = 262144; // 256 KB
export const MAX_SINGLE_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_TOTAL_UNCOMPRESSED_SIZE = 100 * 1024 * 1024; // 100 MB
export const MAX_ARCHIVE_SIZE = 100 * 1024 * 1024; // 100 MB

export const ICON_PACK_STYLE_ID = 'oe-icon-packs-style';

const IDB_NAME = 'exterayond_icon_packs';
const IDB_STORE = 'packs';
const IDB_VERSION = 1;
const METADATA_FILENAME = 'metadata.json';

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml'
};

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg'
};

const DATA_URL_REGEX = /^data:image\/(png|webp|jpeg|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const ICON_KEY_REGEX = /^[A-Za-z0-9_]+$/;

/**
 * Maps Android Telegram drawable names to verified Web K `Icons` keys.
 * Every target value is statically checked against `src/icons.ts`.
 */
export const ANDROID_TO_WEB_ICON_MAP: Record<string, Icon> = {
  // Search & Navigation
  msg_search: 'search',
  ic_ab_search: 'search',
  menu_search: 'search',
  chats_search: 'search',
  settings_search: 'search',
  msg_search_menu: 'search',
  msg_back: 'back',
  ic_ab_back: 'back',
  msg_close: 'close',
  ic_close_white: 'close',
  msg_arrow_back: 'back',
  msg_arrow_forward: 'next',
  msg_arrow_right: 'next',
  msg_arrow_left: 'previous',
  msg_arrow_down: 'down',
  msg_arrow_up: 'up',
  msg_go_up: 'up',
  msg_go_down: 'down',
  msg_menu: 'menu',
  ic_ab_other: 'more',
  msg_more: 'more',
  ic_more_horiz: 'more',
  menu_more: 'more',
  msg_expand: 'expand',
  msg_collapse: 'collapse',
  msg_openin: 'newtab',
  msg_openprofile: 'user',
  msg_home: 'round_chats_filled',
  msg_tabs: 'web_tab',
  msg_right_panel: 'rightpanel',

  // Core Message Actions
  msg_delete: 'delete',
  msg_delete_auto: 'auto_delete_filled',
  msg_delete_filled: 'delete_filled',
  msg_pin: 'pin',
  msg_unpin: 'unpin',
  msg_pin_code: 'pin2_filled',
  msg_pin_mini: 'pinnedchat',
  msg_edit: 'edit',
  msg_edit_filled: 'textedit',
  msg_forward: 'forward',
  msg_forward_replace: 'forward_filled',
  msg_reply: 'reply',
  msg_reply_small: 'reply',
  msg_reply_filled: 'reply_filled',
  msg_copy: 'copy',
  msg_copy_filled: 'copy_filled',
  msg_copy_photo: 'copy_alt',
  msg_send: 'send2',
  msg_send_filled: 'send_filled',
  msg_send_circle: 'send_filled',
  msg_send_plain: 'send2',
  msg_select: 'select',
  msg_select_between: 'select',
  msg_share: 'forward',
  msg_share_filled: 'forward_filled',
  msg_shareout: 'forward',
  msg_download: 'download',
  msg_cloud_download: 'clouddownload',
  msg_upload: 'upload',
  msg_retry: 'reload_star',
  msg_repeat: 'loop',
  msg_saved: 'savedmessages',
  msg_saved_14: 'saved_filled',
  msg_markread: 'readchats',
  msg_markunread: 'unread',
  msg_seen: 'eye',
  msg_eye: 'eye',
  msg_eye_off: 'eyecross',
  msg_info: 'info',
  msg_info_filled: 'info_filled',
  msg_info_solar: 'info',
  msg_help: 'help',
  msg_report: 'flag',
  msg_flag: 'flag',
  msg_flag_filled: 'flag_filled',
  msg_clear: 'clear',
  msg_clear_input: 'crossround',
  msg_clear_recent: 'history_clear',
  msg_clear_cache: 'cache_clear',
  msg_quote: 'quote',
  msg_quote_filled: 'quote_filled',
  msg_spoiler: 'spoiler',
  msg_spoiler_off: 'mediaspoileroff',
  msg_translate: 'premium_translate',
  msg_transcribe: 'transcribe',
  msg_factcheck: 'factcheck',
  msg_jump: 'message_jump',
  msg_message: 'message',
  msg_message_filled: 'message_filled',
  msg_message_unread: 'messageunread',
  msg_message_quote: 'message_quote',
  msg_message_add: 'message_add',
  msg_comments: 'comments',
  msg_recent: 'recent',
  msg_schedule: 'schedule',
  msg_scheduled: 'scheduled',
  msg_timer: 'timer_filled',
  msg_calendar: 'calendar',
  msg_calendar2: 'calendarfilter',
  msg_clock: 'clock_filled',
  msg_autodelete: 'auto_delete_circle_clock',

  // Reactions & Stars / Gifts
  msg_reactions: 'reactions',
  msg_reactions2: 'reactions',
  msg_reactions_filled: 'reactions_filled',
  msg_add_reaction: 'add_reaction',
  msg_star: 'star',
  msg_star_filled: 'star_filled',
  msg_star_circle: 'star_circle_filled',
  msg_favourites: 'favourites',
  msg_gift: 'gift',
  msg_gift_filled: 'gift_filled',
  msg_gift_premium: 'gift_premium_filled',
  msg_premium: 'premium',
  msg_premium_badge: 'premium_badge',
  msg_boost: 'boost_filled',
  msg_addboost: 'addboost',
  msg_like: 'like',
  msg_dislike: 'dislike',
  msg_fire: 'fire',
  msg_crown: 'crown',
  msg_crown_filled: 'crown_filled',
  msg_gem: 'gem',
  msg_ton: 'ton',
  msg_wallet: 'wallet',

  // Chat List, Folders & Filters
  msg_folder: 'folder',
  msg_folder_add: 'folder_add',
  msg_folder_crossed: 'folder_crossed',
  msg_folder_download: 'folder_download',
  msg_folder_upload: 'folder_upload',
  folders_all: 'round_chats_filled',
  folders_private: 'user',
  folders_groups: 'group',
  folders_channels: 'channel',
  folders_bots: 'bots',
  folders_unread: 'unread',
  folders_muted: 'muted',
  folders_personal: 'user_circle',
  folders_custom: 'folder',
  folders_edit: 'edit',
  folders_add: 'folder_add',
  filter_all: 'filter',
  filter_circle: 'filter_circle',
  filter_name: 'tag_filter',
  filter_unread: 'unread',
  filter_groups: 'group',
  filter_channels: 'channel',
  filter_bots: 'bots',
  filter_contacts: 'user',
  filter_noncontacts: 'noncontacts',
  filter_sort_date: 'sort_date',
  filter_sort_name: 'sort_name',
  filter_sort_online: 'sort_online',
  msg_archive: 'archive',
  msg_archive_filled: 'archive_filled',
  msg_unarchive: 'unarchive',
  chats_archive: 'archive',
  chats_pin: 'pin',
  chats_unpin: 'unpin',
  chats_mute: 'mute',
  chats_unmute: 'unmute',
  chats_delete: 'delete',
  chats_clear: 'clear',
  chats_read: 'readchats',
  chats_unread: 'unread',
  chats_new_chat: 'newchat_filled',
  chats_new_group: 'newgroup',
  chats_new_channel: 'newchannel',
  chats_new_secret: 'newprivate',
  msg_topics: 'topics',
  msg_topics_filled: 'topics_filled',
  msg_list: 'list',
  msg_new_group: 'newgroup',
  msg_new_channel: 'newchannel',
  msg_new_private: 'newprivate',
  msg_new_chat: 'newchat_filled',
  msg_channel: 'channel',
  msg_channel_filled: 'channel_filled',
  msg_groups: 'group',
  msg_group_filled: 'group_filled',
  msg_group_star: 'group_star',
  msg_bot: 'bots',
  msg_bot_filled: 'bot_filled',
  msg_bot_add: 'bot_add',
  msg_botcom: 'botcom',
  msg_nochannel: 'nochannel',
  msg_noncontacts: 'noncontacts',

  // Calls & Audio / Video
  msg_calls: 'phone',
  msg_call_in: 'phone',
  msg_call_out: 'phone',
  msg_call_filled: 'phone_filled',
  calls_phone: 'phone',
  calls_phone_filled: 'phone_filled',
  calls_video: 'videocamera',
  calls_video_filled: 'videocamera_filled',
  calls_video_off: 'videocamera_crossed',
  calls_end: 'endcall_filled',
  calls_mute: 'microphone_crossed',
  calls_unmute: 'microphone',
  calls_speaker: 'speaker',
  calls_speaker_off: 'speakeroff',
  calls_bluetooth: 'speaker_filled',
  calls_screenshare: 'sharescreen_filled',
  calls_pip: 'pip',
  msg_videocall: 'videocamera',
  msg_videocall_filled: 'videocamera_filled',
  msg_videocall_off: 'videocamera_crossed_filled',
  msg_videochat: 'videochat',
  msg_voice: 'microphone',
  msg_voice_filled: 'microphone_filled',
  msg_voice_off: 'microphone_crossed',
  msg_voice_muted: 'microphone_crossed_filled',
  msg_record_round: 'recordround_filled',
  msg_video_message: 'video_message',
  msg_video_message_off: 'video_message_crossed',
  msg_mute: 'mute',
  msg_muted: 'muted',
  msg_unmute: 'unmute',
  msg_speaker: 'speaker',
  msg_speaker_off: 'speakeroff',
  msg_volume_up: 'volume_up_filled',
  msg_volume_down: 'volume_down_filled',
  msg_volume_mute: 'volume_mute_filled',
  msg_volume_off: 'volume_off_filled',
  msg_nosound: 'nosound_filled',
  msg_livestream: 'livestream',
  msg_groupmedia: 'groupmedia',
  msg_groupmedia_off: 'groupmediaoff',

  // Composer & Input
  input_attach: 'attach',
  input_smile: 'smile',
  input_sticker: 'stickers',
  input_gif: 'gifs',
  input_mic: 'microphone',
  input_video: 'video_message',
  input_keyboard: 'keyboard',
  input_keyboard_filled: 'keyboard_filled',
  input_bot_to_keyboard: 'keyboard',
  input_send: 'send2',
  input_schedule: 'schedule',
  input_clear: 'cross',
  input_message: 'message',
  input_bold: 'bold',
  input_italic: 'italic',
  input_underline: 'underline',
  input_strike: 'strikethrough',
  input_mono: 'monospace',
  input_link: 'link',
  input_spoiler: 'spoiler',
  input_quote: 'quote',
  msg_attach: 'attach',
  msg_attach_edit: 'attach_edit',
  msg_smile: 'smile',
  msg_sticker: 'stickers',
  msg_sticker_add: 'sticker_add',
  msg_sticker_filled: 'sticker_filled',
  msg_gif: 'gifs',
  msg_keyboard: 'keyboard',
  msg_mention: 'mention',
  msg_mention_filled: 'mention_filled',
  msg_tag: 'tag',
  msg_tag_add: 'tag_add',
  msg_poll: 'poll',
  msg_location: 'location',
  msg_location_filled: 'location_filled',
  msg_livelocation: 'livelocation',
  msg_document: 'document',
  msg_file: 'document',
  msg_bold: 'bold',
  msg_italic: 'italic',
  msg_underline: 'underline',
  msg_strikethrough: 'strikethrough',
  msg_monospace: 'monospace',
  msg_undo: 'undo',
  msg_redo: 'redo',
  msg_text: 'text',
  msg_fontsize: 'fontsize',
  msg_checklist: 'checklist_add',
  msg_table: 'table',

  // Media, Player & Editor
  media_photo: 'image',
  media_photos: 'image',
  media_video: 'videocamera',
  media_music: 'music_filled',
  media_file: 'document',
  media_link: 'link',
  media_voice: 'microphone',
  media_gif: 'gifs',
  media_spoiler: 'mediaspoiler',
  media_spoiler_off: 'mediaspoileroff',
  media_crop: 'crop',
  media_rotate: 'rotate',
  media_rotate_left: 'rotate_left',
  media_rotate_right: 'rotate_right',
  media_flip: 'flip',
  media_brush: 'brush',
  media_enhance: 'enhance',
  media_brightness: 'brightness',
  media_contrast: 'contrast',
  media_saturation: 'saturation',
  media_warmth: 'warmth',
  media_vignette: 'vignette',
  media_sharpen: 'sharpen',
  media_grain: 'grain',
  media_shadows: 'shadows',
  media_fade: 'fade',
  media_zoom_in: 'zoomin',
  media_zoom_out: 'zoomout',
  media_fullscreen: 'fullscreen',
  media_smallscreen: 'smallscreen',
  media_pip: 'pip',
  media_pip_enter: 'pip_enter',
  media_pip_exit: 'pip_exit',
  player_play: 'play_filled',
  player_pause: 'pause_filled',
  player_pause_circle: 'pause_circle',
  player_large_play: 'largeplay_filled',
  player_large_pause: 'largepause_filled',
  player_stop: 'stop',
  player_next: 'forward_25',
  player_prev: 'backward_5',
  player_ff: 'fast_forward_filled',
  player_rw: 'fast_rewind_filled',
  player_shuffle: 'shuffle',
  player_repeat: 'audio_repeat',
  player_repeat_one: 'audio_repeat_single',
  player_speed: 'mediaspeed_empty',
  player_speed_05: 'playback_05',
  player_speed_1: 'playback_1x',
  player_speed_15: 'playback_15',
  player_speed_2: 'playback_2x',
  player_equalizer: 'equalizer',
  player_music: 'music_filled',
  msg_photos: 'image',
  msg_photo_filled: 'photo_filled',
  msg_image_add: 'image_add',
  msg_image_original: 'image_original',
  msg_camera: 'camera',
  msg_camera_add: 'cameraadd',
  msg_stories: 'stories',
  msg_stories_add: 'stories_add',
  msg_stories_archive: 'stories_archive',
  msg_stories_filled: 'stories_filled',
  msg_story: 'story',

  // Profile, People & Admin
  profile_user: 'user',
  profile_edit: 'edit',
  profile_call: 'phone',
  profile_video: 'videocamera',
  profile_mute: 'mute',
  profile_unmute: 'unmute',
  profile_search: 'search',
  profile_more: 'more',
  profile_qr: 'qr',
  profile_share: 'forward',
  profile_add_member: 'addmember_filled',
  profile_admin: 'admin',
  profile_permissions: 'permissions',
  profile_restrict: 'restrict',
  profile_promote: 'promote',
  profile_block: 'user_block',
  profile_username: 'username',
  profile_link: 'link',
  profile_bio: 'info',
  msg_contacts: 'user',
  msg_user: 'user',
  msg_person_filled: 'person_filled',
  msg_addperson: 'adduser',
  msg_addmember: 'addmember_filled',
  msg_deleteuser: 'deleteuser',
  msg_user_check: 'user_check',
  msg_user_search: 'user_search',
  msg_block: 'user_block',
  msg_admin: 'admin',
  msg_admin_filled: 'admin_filled',
  msg_permissions: 'permissions',
  msg_restrict: 'restrict',
  msg_promote: 'promote',
  msg_online: 'online',
  msg_username: 'username',
  msg_account_filled: 'account_filled',
  msg_account_add: 'account_add_filled',
  msg_birthday: 'birthday_filled',
  msg_business: 'business_filled',
  msg_stats: 'statistics_chart',
  msg_stats_filled: 'statistics_filled',
  msg_revenue: 'revenue',
  msg_recent_actions: 'recent_actions_filled',

  // Settings & System
  msg_settings: 'settings',
  msg_settings_filled: 'settings_filled',
  settings_general: 'settings',
  settings_appearance: 'appearance_filled',
  settings_notifications: 'bell_filled',
  settings_privacy: 'lock',
  settings_data: 'data',
  settings_storage: 'data_filled',
  settings_folders: 'folder',
  settings_devices: 'devices',
  settings_language: 'language',
  settings_stickers: 'stickers',
  settings_emoji: 'emoji_filled',
  settings_animations: 'animations',
  settings_power: 'lamp',
  settings_darkmode: 'darkmode',
  settings_theme: 'brush',
  settings_wallpaper: 'chat_background',
  settings_chat_bg: 'chat_background',
  settings_faq: 'faq_filled',
  settings_policy: 'privacypolicy',
  settings_logout: 'logout',
  settings_bug: 'bug',
  settings_ai: 'ai_filled',
  settings_tools: 'tools',
  settings_proxy: 'shield',
  settings_security: 'shield_star',
  settings_2fa: 'two_factor_auth_filled',
  settings_key: 'key',
  settings_key_filled: 'key_filled',
  settings_email: 'email',
  settings_qr: 'qr',
  settings_sessions: 'activesessions',
  msg_notifications: 'bell_filled',
  msg_data: 'data',
  msg_theme: 'brush',
  msg_palette: 'colorize',
  msg_darkmode: 'darkmode',
  msg_darkmode_filled: 'darkmode_filled',
  msg_language: 'language',
  msg_qr_mini: 'qr',
  msg_link: 'link',
  msg_link_filled: 'link_filled',
  msg_link_paid: 'link_paid',
  msg_secret: 'lock',
  msg_lock: 'lock',
  msg_lock_filled: 'lock_filled',
  msg_unlock: 'lockoff',
  msg_key: 'key',
  msg_shield: 'shield',
  msg_shield_crossed: 'shield_crossed',
  msg_logout: 'logout',
  msg_devices: 'devices',
  msg_devices_filled: 'devices_filled',
  msg_sessions: 'activesessions',
  msg_cloud: 'cloud',
  msg_web: 'webview',
  msg_apps: 'apps',
  msg_add: 'add',
  msg_plus: 'plus',
  msg_plus_round: 'plusround',
  msg_minus: 'minus',
  msg_check: 'check',
  msg_checks: 'checks',
  msg_check_round: 'checkround',
  msg_check_round_filled: 'checkround_filled',
  msg_checkbox: 'checkbox',
  msg_checkbox_empty: 'checkboxempty',
  msg_checkbox_on: 'checkboxon',
  msg_radio_on: 'radioon',
  msg_radio_off: 'radiooff',
  msg_warning: 'warning_filled',
  msg_error: 'sendingerror_filled',
  msg_exclamation: 'exclamation_circle',
  msg_hourglass: 'hourglass',
  msg_sending: 'sending',
  msg_drag: 'dragfiles',
  msg_drag_media: 'dragmedia',
  msg_ai: 'ai_filled',
  msg_ai_letters: 'ai_letters',
  msg_ai_star: 'ai_star1',
  menu_settings: 'settings',
  menu_saved: 'savedmessages',
  menu_contacts: 'user',
  menu_calls: 'phone',
  menu_new_group: 'newgroup',
  menu_new_channel: 'newchannel',
  menu_night: 'darkmode',
  menu_invite: 'adduser',
  menu_help: 'help',
  menu_archive: 'archive',
  ic_ab_done: 'check',
  ic_ab_new: 'add',
  ic_ab_reply: 'reply',
  ic_ab_forward: 'forward',
  ic_ab_delete: 'delete',
  ic_ab_edit: 'edit',
  ic_ab_copy: 'copy',
  ic_ab_pin: 'pin',
  ic_ab_share: 'forward',
  ic_ab_download: 'download',
  ic_ab_info: 'info',
  ic_ab_settings: 'settings',
  ic_ab_more: 'more',
  ic_ab_close: 'close',
  ic_ab_attach: 'attach',
  ic_ab_send: 'send2',
  ic_ab_voice: 'microphone',
  ic_ab_camera: 'camera',
  ic_ab_mute: 'mute',
  ic_ab_unmute: 'unmute',
  ic_ab_call: 'phone',
  ic_ab_videocall: 'videocamera',
  ic_ab_archive: 'archive',
  ic_ab_qr: 'qr',
  ic_ab_folder: 'folder',
  ic_ab_star: 'star',
  ic_ab_check: 'check',
  ic_ab_add: 'add',
  ic_ab_menu: 'menu'
};

/** Validates a pack ID (safe directory/key identifier). */
export const isValidPackId = (packId: unknown): packId is string => {
  if(typeof packId !== 'string') return false;
  const trimmed = packId.trim();
  if(!trimmed || trimmed !== packId || trimmed.length > 128) return false;
  if(trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('\0')) return false;
  return trimmed !== '.' && trimmed !== '..';
};

/** Rejects absolute paths, `..` / `.` segments, backslashes, drive prefixes, and null bytes. */
export const isSafeRelativePath = (path: unknown): path is string => {
  if(typeof path !== 'string' || !path) return false;
  if(path.startsWith('/') || path.startsWith('\\') || path.includes('\\') || path.includes('\0')) return false;
  if(/^[a-zA-Z]:/.test(path)) return false;
  const segments = path.split('/');
  return !segments.some((seg) => !seg || seg === '..' || seg === '.');
};

export const isValidImageDataUrl = (url: unknown): url is string =>
  typeof url === 'string' && DATA_URL_REGEX.test(url);

const SVG_BASE64_PREFIX = 'data:image/svg+xml;base64,';
const MONO_COLOR_TOKENS = new Set([
  'none',
  'currentcolor',
  'transparent',
  'black',
  '#000',
  '#000000',
  'white',
  '#fff',
  '#ffffff',
  'inherit'
]);

const isMonochromeColorValue = (rawValue: string): boolean => {
  const normalized = rawValue.trim().toLowerCase();
  if(!normalized) return true;
  if(MONO_COLOR_TOKENS.has(normalized)) return true;
  if(/^url\(/i.test(normalized)) return false;
  if(/^rgba?\(\s*0\s*,\s*0\s*,\s*0(?:\s*,\s*[\d.]+)?\s*\)$/.test(normalized)) return true;
  if(/^rgba?\(\s*255\s*,\s*255\s*,\s*255(?:\s*,\s*[\d.]+)?\s*\)$/.test(normalized)) return true;
  return false;
};

/**
 * Detects whether a base64 SVG data URL is monochrome so it can be rendered via
 * CSS `mask-image` + `background-color: currentColor` for live theme/state tinting.
 * Returns `false` for raster images and multicolor SVGs.
 */
export const isMonochromeSvgDataUrl = (dataUrl: string): boolean => {
  if(!dataUrl.startsWith(SVG_BASE64_PREFIX)) return false;
  const b64 = dataUrl.slice(SVG_BASE64_PREFIX.length);
  if(!b64) return false;
  let svgText: string;
  try {
    svgText = strFromU8(base64ToBytes(b64));
  } catch(e) {
    return false;
  }

  if(/<(?:image|foreignObject)\b/i.test(svgText)) return false;

  const attrPattern = /\b(?:fill|stroke|stop-color)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match: RegExpExecArray | null;
  while((match = attrPattern.exec(svgText)) !== null) {
    const value = match[1] ?? match[2] ?? '';
    if(!isMonochromeColorValue(value)) return false;
  }

  const stylePattern = /(?:^|[;"'\s])(?:fill|stroke|stop-color)\s*:\s*([^;"'}]+)/gi;
  while((match = stylePattern.exec(svgText)) !== null) {
    const value = match[1] ?? '';
    if(!isMonochromeColorValue(value)) return false;
  }

  return true;
};

/** Strips `<script>` elements, `on*=` event handlers, and `javascript:` URIs from SVG markup. */
export const sanitizeSvg = (svgText: string): string => {
  return svgText
  .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
  .replace(/<script\b[^>]*\/\s*>/gi, '')
  .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  .replace(/javascript\s*:/gi, '');
};

/** Resolves a direct Web K `Icon` name or a mapped Android drawable name to a verified Web K `Icon`. */
export const resolveWebIconName = (rawKey: string): Icon | undefined => {
  if(Object.prototype.hasOwnProperty.call(Icons, rawKey)) {
    return rawKey as Icon;
  }
  if(Object.prototype.hasOwnProperty.call(ANDROID_TO_WEB_ICON_MAP, rawKey)) {
    return ANDROID_TO_WEB_ICON_MAP[rawKey];
  }
  return undefined;
};

const isDirectWebIcon = (rawKey: string): rawKey is Icon =>
  Object.prototype.hasOwnProperty.call(Icons, rawKey);

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const CHUNK = 0x8000;
  for(let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
};

const getExtension = (filePath: string): string => {
  const dot = filePath.lastIndexOf('.');
  if(dot <= 0 || dot === filePath.length - 1) return '';
  return filePath.slice(dot + 1).toLowerCase();
};

const normalizeMimeType = (mimeType: string): string | undefined => {
  const clean = mimeType.trim().toLowerCase().split(';')[0];
  if(clean === 'image/jpg') return 'image/jpeg';
  return MIME_TO_EXT[clean] ? clean : undefined;
};

const encodeAssetDataUrl = (bytes: Uint8Array, mimeType: string): string => {
  const normalizedMime = normalizeMimeType(mimeType);
  if(!normalizedMime) {
    throw new Error(`Unsupported image MIME type: ${mimeType}`);
  }
  let payload = bytes;
  if(normalizedMime === 'image/svg+xml') {
    payload = strToU8(sanitizeSvg(strFromU8(bytes)));
  }
  const dataUrl = `data:${normalizedMime};base64,${bytesToBase64(payload)}`;
  if(!isValidImageDataUrl(dataUrl)) {
    throw new Error('Encoded image failed data URL validation');
  }
  return dataUrl;
};

const clonePack = (pack: ExterayondIconPack): ExterayondIconPack => ({
  schemaVersion: 1,
  packId: pack.packId,
  packName: pack.packName,
  author: pack.author,
  version: pack.version,
  icons: {...pack.icons},
  assets: {...pack.assets}
});

// ── `.icons` ZIP codec ───────────────────────────────────────────────────────

/**
 * Parses and validates a `.icons` ZIP archive into an `ExterayondIconPack`.
 * Rejects zip-slip paths, invalid `packId`s, oversized archives/entries,
 * malformed `metadata.json`, and non-image icon targets.
 */
export const parseIconPackArchive = (bytes: Uint8Array): ExterayondIconPack => {
  if(!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new Error('Archive is empty or invalid');
  }
  if(bytes.byteLength > MAX_ARCHIVE_SIZE) {
    throw new Error('Archive exceeds maximum allowed size');
  }

  let entryCount = 0;
  let declaredTotalSize = 0;

  let rawEntries: Record<string, Uint8Array>;
  try {
    rawEntries = unzipSync(bytes, {
      filter(file) {
        if(file.name.endsWith('/')) {
          // Directory entries may still carry traversal segments.
          const trimmedDir = file.name.slice(0, -1);
          if(trimmedDir && !isSafeRelativePath(trimmedDir)) {
            throw new Error(`Unsafe archive path: ${file.name}`);
          }
          return false;
        }
        if(!isSafeRelativePath(file.name)) {
          throw new Error(`Unsafe archive path: ${file.name}`);
        }
        entryCount++;
        if(entryCount > MAX_ENTRIES) {
          throw new Error('Archive contains too many entries');
        }
        if(file.originalSize > MAX_SINGLE_FILE_SIZE) {
          throw new Error(`Archive entry too large: ${file.name}`);
        }
        declaredTotalSize += file.originalSize;
        if(declaredTotalSize > MAX_TOTAL_UNCOMPRESSED_SIZE) {
          throw new Error('Archive uncompressed size exceeds limit');
        }
        return true;
      }
    });
  } catch(err) {
    if(err instanceof Error && (
      err.message.startsWith('Unsafe archive path') ||
      err.message.startsWith('Archive ')
    )) {
      throw err;
    }
    throw new Error('Invalid icon pack ZIP archive');
  }

  let actualTotalSize = 0;
  for(const [name, data] of Object.entries(rawEntries)) {
    if(!isSafeRelativePath(name)) {
      throw new Error(`Unsafe archive path: ${name}`);
    }
    if(data.byteLength > MAX_SINGLE_FILE_SIZE) {
      throw new Error(`Archive entry too large: ${name}`);
    }
    actualTotalSize += data.byteLength;
    if(actualTotalSize > MAX_TOTAL_UNCOMPRESSED_SIZE) {
      throw new Error('Archive uncompressed size exceeds limit');
    }
  }

  // Support archives wrapped in a single top-level directory (like Android).
  let entries = rawEntries;
  if(!entries[METADATA_FILENAME]) {
    const names = Object.keys(entries);
    const firstSlash = names[0]?.indexOf('/') ?? -1;
    if(firstSlash > 0) {
      const prefix = names[0].slice(0, firstSlash + 1);
      if(names.every((n) => n.startsWith(prefix)) && entries[prefix + METADATA_FILENAME]) {
        const flattened: Record<string, Uint8Array> = {};
        for(const [name, data] of Object.entries(entries)) {
          flattened[name.slice(prefix.length)] = data;
        }
        entries = flattened;
      }
    }
  }

  const metadataBytes = entries[METADATA_FILENAME];
  if(!metadataBytes) {
    throw new Error('Missing metadata.json in icon pack archive');
  }
  if(metadataBytes.byteLength > MAX_METADATA_SIZE) {
    throw new Error('metadata.json exceeds maximum size');
  }

  let meta: any;
  try {
    meta = JSON.parse(strFromU8(metadataBytes));
  } catch(e) {
    throw new Error('Invalid metadata.json');
  }

  if(!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    throw new Error('Invalid metadata.json structure');
  }
  if(meta.schemaVersion !== 1) {
    throw new Error(`Unsupported icon pack schemaVersion: ${String(meta.schemaVersion)}`);
  }

  const rawPackId = typeof meta.packId === 'string' ? meta.packId.trim() : '';
  if(!isValidPackId(rawPackId)) {
    throw new Error('Invalid packId in metadata.json');
  }

  const packName = typeof meta.packName === 'string' ? meta.packName.trim() : '';
  if(!packName) {
    throw new Error('Missing packName in metadata.json');
  }

  const author = typeof meta.author === 'string' ? meta.author.trim() : '';
  const version = typeof meta.version === 'string' && meta.version.trim() ? meta.version.trim() : '1.0';

  const icons: Record<string, string> = {};
  const assets: Record<string, string> = {};

  if(meta.icons !== undefined) {
    if(!meta.icons || typeof meta.icons !== 'object' || Array.isArray(meta.icons)) {
      throw new Error('Invalid icons map in metadata.json');
    }
    for(const [rawKey, rawRelPath] of Object.entries(meta.icons as Record<string, unknown>)) {
      if(!ICON_KEY_REGEX.test(rawKey)) {
        throw new Error(`Invalid icon key: ${rawKey}`);
      }
      if(!isSafeRelativePath(rawRelPath)) {
        throw new Error(`Unsafe icon path for ${rawKey}`);
      }
      const ext = getExtension(rawRelPath);
      const mimeType = EXT_TO_MIME[ext];
      if(!mimeType) {
        throw new Error(`Unsupported image file for ${rawKey}: ${rawRelPath}`);
      }
      const fileBytes = entries[rawRelPath];
      if(!fileBytes) {
        throw new Error(`Missing icon asset: ${rawRelPath}`);
      }
      if(!assets[rawRelPath]) {
        assets[rawRelPath] = encodeAssetDataUrl(fileBytes, mimeType);
      }
      icons[rawKey] = rawRelPath;
    }
  }

  return {
    schemaVersion: 1,
    packId: rawPackId,
    packName,
    author,
    version,
    icons,
    assets
  };
};

/** Encodes an `ExterayondIconPack` into a `.icons` ZIP archive. */
export const exportIconPackArchive = (pack: ExterayondIconPack): Uint8Array => {
  if(!isValidPackId(pack.packId)) {
    throw new Error('Invalid packId');
  }
  const zipEntries: Record<string, Uint8Array> = {};
  const icons: Record<string, string> = {};

  for(const [rawKey, relPath] of Object.entries(pack.icons)) {
    if(!ICON_KEY_REGEX.test(rawKey) || !isSafeRelativePath(relPath)) continue;
    const dataUrl = pack.assets[relPath];
    if(!isValidImageDataUrl(dataUrl)) continue;
    icons[rawKey] = relPath;
    if(!zipEntries[relPath]) {
      const commaIdx = dataUrl.indexOf(',');
      zipEntries[relPath] = base64ToBytes(dataUrl.slice(commaIdx + 1));
    }
  }

  const metadata = {
    schemaVersion: 1 as const,
    packId: pack.packId,
    packName: pack.packName,
    author: pack.author,
    version: pack.version,
    icons
  };
  zipEntries[METADATA_FILENAME] = strToU8(JSON.stringify(metadata, null, 2));

  return zipSync(zipEntries);
};

// ── Persistence (IndexedDB + in-memory fallback) ─────────────────────────────

const memoryPacks = new Map<string, ExterayondIconPack>();
let cachedPacks: Map<string, ExterayondIconPack> | null = null;

const hasIndexedDB = () => typeof globalThis.indexedDB !== 'undefined';

const openPacksDb = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const req = globalThis.indexedDB.open(IDB_NAME, IDB_VERSION);
  req.onupgradeneeded = () => {
    const db = req.result;
    if(!db.objectStoreNames.contains(IDB_STORE)) {
      db.createObjectStore(IDB_STORE, {keyPath: 'packId'});
    }
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error ?? new Error('Failed to open icon packs database'));
});

const readAllFromStorage = async(): Promise<Map<string, ExterayondIconPack>> => {
  if(cachedPacks) {
    return cachedPacks;
  }
  const map = new Map<string, ExterayondIconPack>();
  if(!hasIndexedDB()) {
    for(const [id, pack] of memoryPacks) {
      map.set(id, clonePack(pack));
    }
    cachedPacks = map;
    return map;
  }

  try {
    const db = await openPacksDb();
    try {
      const rows = await new Promise<ExterayondIconPack[]>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result ?? []) as ExterayondIconPack[]);
        req.onerror = () => reject(req.error ?? new Error('Failed to read icon packs'));
      });
      for(const row of rows) {
        if(row && isValidPackId(row.packId)) {
          map.set(row.packId, clonePack(row));
        }
      }
      cachedPacks = map;
      return map;
    } finally {
      db.close();
    }
  } catch(e) {
    for(const [id, pack] of memoryPacks) {
      map.set(id, clonePack(pack));
    }
    cachedPacks = map;
    return map;
  }
};

const writePackToStorage = async(pack: ExterayondIconPack): Promise<void> => {
  const plain = clonePack(pack);
  memoryPacks.set(plain.packId, plain);
  const cache = await readAllFromStorage();
  cache.set(plain.packId, clonePack(plain));

  if(!hasIndexedDB()) return;

  try {
    const db = await openPacksDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(plain);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to store icon pack'));
      });
    } finally {
      db.close();
    }
  } catch(e) {
    // Keep in-memory cache populated if IndexedDB is blocked in the current context.
  }
};

const deletePackFromStorage = async(packId: string): Promise<void> => {
  memoryPacks.delete(packId);
  const cache = await readAllFromStorage();
  cache.delete(packId);

  if(!hasIndexedDB()) return;

  try {
    const db = await openPacksDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(packId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete icon pack'));
      });
    } finally {
      db.close();
    }
  } catch(e) {
    // Ignore storage errors after cache eviction.
  }
};

// ── CRUD & priority configuration ────────────────────────────────────────────

export const listInstalledIconPacks = async(): Promise<ExterayondIconPack[]> => {
  const map = await readAllFromStorage();
  return Array.from(map.values(), clonePack);
};

export const getInstalledIconPack = async(packId: string): Promise<ExterayondIconPack | undefined> => {
  if(!isValidPackId(packId)) return undefined;
  const map = await readAllFromStorage();
  const pack = map.get(packId);
  return pack ? clonePack(pack) : undefined;
};

export const installIconPack = async(pack: ExterayondIconPack): Promise<ExterayondIconPack> => {
  if(!isValidPackId(pack.packId)) {
    throw new Error('Invalid packId');
  }
  const cleanName = pack.packName.trim();
  if(!cleanName) {
    throw new Error('Pack name cannot be empty');
  }

  const sanitizedIcons: Record<string, string> = {};
  const sanitizedAssets: Record<string, string> = {};
  for(const [rawKey, relPath] of Object.entries(pack.icons)) {
    if(!ICON_KEY_REGEX.test(rawKey) || !isSafeRelativePath(relPath)) {
      throw new Error(`Invalid icon mapping: ${rawKey}`);
    }
    const dataUrl = pack.assets[relPath];
    if(!isValidImageDataUrl(dataUrl)) {
      throw new Error(`Invalid asset data URL for ${relPath}`);
    }
    sanitizedIcons[rawKey] = relPath;
    sanitizedAssets[relPath] = dataUrl;
  }

  const normalized: ExterayondIconPack = {
    schemaVersion: 1,
    packId: pack.packId,
    packName: cleanName,
    author: pack.author.trim(),
    version: pack.version.trim() || '1.0',
    icons: sanitizedIcons,
    assets: sanitizedAssets
  };

  await writePackToStorage(normalized);
  await applyActiveIconPacks();
  return clonePack(normalized);
};

const slugifyPackId = (packName: string): string => {
  const base = packName
  .toLowerCase()
  .replace(/[^a-z0-9_-]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .slice(0, 64) || 'custom_pack';
  return `${base}_${Date.now().toString(36)}`;
};

export const createCustomIconPack = async(options: {
  packName: string;
  author?: string;
  version?: string;
  packId?: string;
}): Promise<ExterayondIconPack> => {
  const packName = options.packName.trim();
  if(!packName) {
    throw new Error('Pack name is required');
  }

  let packId = options.packId?.trim();
  if(packId !== undefined) {
    if(!isValidPackId(packId)) {
      throw new Error('Invalid packId');
    }
  } else {
    packId = slugifyPackId(packName);
    const existing = await readAllFromStorage();
    let suffix = 1;
    while(existing.has(packId)) {
      packId = `${slugifyPackId(packName)}_${suffix++}`;
    }
  }

  return installIconPack({
    schemaVersion: 1,
    packId,
    packName,
    author: options.author?.trim() ?? '',
    version: options.version?.trim() || '1.0',
    icons: {},
    assets: {}
  });
};

export const setPackIcon = async(
  packId: string,
  iconName: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<ExterayondIconPack> => {
  if(!isValidPackId(packId)) {
    throw new Error('Invalid packId');
  }
  if(!ICON_KEY_REGEX.test(iconName)) {
    throw new Error(`Invalid icon name: ${iconName}`);
  }
  if(!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new Error('Icon file is empty');
  }
  if(bytes.byteLength > MAX_SINGLE_FILE_SIZE) {
    throw new Error('Icon file exceeds maximum size');
  }

  const pack = await getInstalledIconPack(packId);
  if(!pack) {
    throw new Error(`Icon pack not found: ${packId}`);
  }

  const normalizedMime = normalizeMimeType(mimeType);
  if(!normalizedMime) {
    throw new Error(`Unsupported icon image type: ${mimeType}`);
  }

  const dataUrl = encodeAssetDataUrl(bytes, normalizedMime);
  const ext = MIME_TO_EXT[normalizedMime];
  const relPath = `icons/${iconName}.${ext}`;

  const oldPath = pack.icons[iconName];
  if(oldPath && oldPath !== relPath) {
    const stillReferenced = Object.entries(pack.icons).some(([k, p]) => k !== iconName && p === oldPath);
    if(!stillReferenced) {
      delete pack.assets[oldPath];
    }
  }

  pack.icons[iconName] = relPath;
  pack.assets[relPath] = dataUrl;

  await writePackToStorage(pack);
  await applyActiveIconPacks();
  return clonePack(pack);
};

export const removePackIcon = async(packId: string, iconName: string): Promise<ExterayondIconPack> => {
  const pack = await getInstalledIconPack(packId);
  if(!pack) {
    throw new Error(`Icon pack not found: ${packId}`);
  }

  const keysToRemove = Object.keys(pack.icons).filter((rawKey) =>
    rawKey === iconName || resolveWebIconName(rawKey) === iconName
  );
  if(keysToRemove.length) {
    const removedPaths = new Set<string>();
    for(const key of keysToRemove) {
      if(pack.icons[key]) removedPaths.add(pack.icons[key]);
      delete pack.icons[key];
    }
    const remainingPaths = new Set(Object.values(pack.icons));
    for(const oldPath of removedPaths) {
      if(!remainingPaths.has(oldPath)) {
        delete pack.assets[oldPath];
      }
    }
    await writePackToStorage(pack);
    await applyActiveIconPacks();
  }

  return clonePack(pack);
};

export const deleteIconPack = async(packId: string): Promise<void> => {
  if(!isValidPackId(packId)) return;
  await deletePackFromStorage(packId);

  const active = getActiveIconPackIds();
  if(active.includes(packId)) {
    setActiveIconPackIds(active.filter((id) => id !== packId));
  }
  if(exterayondSettings.OEIconPacksEditing === packId) {
    setExterayondSetting('OEIconPacksEditing', '');
  }
  await applyActiveIconPacks();
};

export const getActiveIconPackIds = (): string[] => {
  const raw = exterayondSettings.OEIconPacksActive;
  if(!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for(const part of raw.split(',')) {
    const trimmed = part.trim();
    if(trimmed && isValidPackId(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
};

export const setActiveIconPackIds = (ids: string[]): void => {
  const seen = new Set<string>();
  const clean: string[] = [];
  for(const id of ids) {
    const trimmed = id.trim();
    if(trimmed && isValidPackId(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      clean.push(trimmed);
    }
  }
  setExterayondSetting('OEIconPacksActive', clean.join(','));
};

/**
 * Toggles a pack's active state (Android `IconPacksConfig.togglePack`):
 * enabling inserts at index 0 (highest priority); disabling removes it.
 */
export const toggleIconPackActive = (packId: string): boolean => {
  if(!isValidPackId(packId)) return false;
  const ids = getActiveIconPackIds();
  const idx = ids.indexOf(packId);
  if(idx >= 0) {
    ids.splice(idx, 1);
    setActiveIconPackIds(ids);
    return false;
  }
  ids.unshift(packId);
  setActiveIconPackIds(ids);
  return true;
};

/** Moves an active pack up (-1) or down (+1) in priority order. */
export const moveActiveIconPack = (packId: string, delta: -1 | 1): boolean => {
  const ids = getActiveIconPackIds();
  const index = ids.indexOf(packId);
  const target = index + delta;
  if(index < 0 || target < 0 || target >= ids.length) {
    return false;
  }
  const next = [...ids];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  setActiveIconPackIds(next);
  return true;
};

// ── Live CSS resolution & stylesheet injection ───────────────────────────────

/**
 * Resolves icon overrides across active packs in priority order (first active
 * pack wins per Web K `Icon`; within a single pack, direct Web K `Icon` keys
 * take precedence over mapped Android drawable aliases).
 */
export const resolveActiveIconOverrides = (
  packs: readonly ExterayondIconPack[],
  activeIds: readonly string[]
): Map<Icon, string> => {
  const byId = new Map(packs.map((pack) => [pack.packId, pack]));
  const overrides = new Map<Icon, string>();

  for(const packId of activeIds) {
    const pack = byId.get(packId);
    if(!pack) continue;

    // Pass 1: direct Web K icon keys
    for(const [rawKey, relPath] of Object.entries(pack.icons)) {
      if(!isDirectWebIcon(rawKey) || overrides.has(rawKey)) continue;
      const dataUrl = pack.assets[relPath];
      if(isValidImageDataUrl(dataUrl)) {
        overrides.set(rawKey, dataUrl);
      }
    }

    // Pass 2: Android drawable aliases
    for(const [rawKey, relPath] of Object.entries(pack.icons)) {
      if(isDirectWebIcon(rawKey)) continue;
      const webIcon = resolveWebIconName(rawKey);
      if(!webIcon || overrides.has(webIcon)) continue;
      const dataUrl = pack.assets[relPath];
      if(isValidImageDataUrl(dataUrl)) {
        overrides.set(webIcon, dataUrl);
      }
    }
  }

  return overrides;
};

const QUICK_REPLACEMENTS_PACK_ID = 'custom_replacements';

/**
 * Returns the highest-priority active custom pack for live on-screen icon edits,
 * creating and activating a `custom_replacements` pack when none is active.
 */
export const getOrCreateQuickReplacementsPack = async(): Promise<ExterayondIconPack> => {
  const activeIds = getActiveIconPackIds();
  if(activeIds.length) {
    const existingActive = await getInstalledIconPack(activeIds[0]);
    if(existingActive) {
      if(!exterayondSettings.OEIconPacksEnabled) {
        setExterayondSetting('OEIconPacksEnabled', true);
      }
      return existingActive;
    }
  }

  let pack = await getInstalledIconPack(QUICK_REPLACEMENTS_PACK_ID);
  if(!pack) {
    pack = await createCustomIconPack({
      packId: QUICK_REPLACEMENTS_PACK_ID,
      packName: 'Quick Replacements',
      author: 'exterayond',
      version: '1.0'
    });
  }

  const nextActive = [pack.packId, ...activeIds.filter((id) => id !== pack.packId)];
  setActiveIconPackIds(nextActive);
  if(!exterayondSettings.OEIconPacksEnabled) {
    setExterayondSetting('OEIconPacksEnabled', true);
  }
  return pack;
};

/**
 * Parses `OEIconReplacements` JSON (`.extera` backup sync) and returns only
 * verified Web K `Icon` entries backed by valid `data:image/...;base64,...` URLs.
 */
export const parseDirectIconReplacements = (raw: string): Map<Icon, string> => {
  const out = new Map<Icon, string>();
  if(!raw) return out;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch(e) {
    return out;
  }
  if(!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return out;
  }
  for(const [rawKey, value] of Object.entries(parsed as Record<string, unknown>)) {
    if(!isValidImageDataUrl(value)) continue;
    const icon = resolveWebIconName(rawKey);
    if(!icon) continue;
    if(isDirectWebIcon(rawKey) || !out.has(icon)) {
      out.set(icon, value);
    }
  }
  return out;
};

const clearIconPackStyle = () => {
  if(typeof document === 'undefined') return;
  const styleEl = document.getElementById(ICON_PACK_STYLE_ID);
  if(styleEl) {
    styleEl.textContent = '';
  }
};

const buildIconOverrideRule = (icon: Icon, dataUrl: string): string => {
  const selector = `:root.oe-icon-packs-enabled .tgico[data-oe-icon="${icon}"]:not([data-oe-icon-stock])`;
  if(isMonochromeSvgDataUrl(dataUrl)) {
    return (
      `${selector} {\n` +
      `  display: inline-block !important;\n` +
      `  width: 1em;\n` +
      `  height: 1em;\n` +
      `  vertical-align: middle;\n` +
      `  overflow: hidden;\n` +
      `  text-indent: -9999px;\n` +
      `  white-space: nowrap;\n` +
      `  text-shadow: none !important;\n` +
      `  background-image: none !important;\n` +
      `  background-color: currentColor !important;\n` +
      `  -webkit-mask-image: url("${dataUrl}") !important;\n` +
      `  mask-image: url("${dataUrl}") !important;\n` +
      `  -webkit-mask-size: contain !important;\n` +
      `  mask-size: contain !important;\n` +
      `  -webkit-mask-repeat: no-repeat !important;\n` +
      `  mask-repeat: no-repeat !important;\n` +
      `  -webkit-mask-position: center !important;\n` +
      `  mask-position: center !important;\n` +
      `}`
    );
  }
  return (
    `${selector} {\n` +
    `  color: transparent !important;\n` +
    `  background-color: transparent !important;\n` +
    `  -webkit-mask-image: none !important;\n` +
    `  mask-image: none !important;\n` +
    `  background-image: url("${dataUrl}") !important;\n` +
    `  background-position: center !important;\n` +
    `  background-repeat: no-repeat !important;\n` +
    `  background-size: contain !important;\n` +
    `}`
  );
};

let applyGeneration = 0;

export const applyActiveIconPacks = async(): Promise<void> => {
  if(typeof document === 'undefined') return;
  const gen = ++applyGeneration;

  const customEnabled = exterayondSettings.OEIconPacksEnabled;
  const basePackId = exterayondSettings.OEAppearanceBaseIconPack;
  if(!customEnabled && basePackId <= 0) {
    clearIconPackStyle();
    return;
  }

  const overrides = new Map<Icon, string>();

  // Priority 1: active custom `.icons` packs (when OEIconPacksEnabled)
  if(customEnabled) {
    const activeIds = getActiveIconPackIds();
    if(activeIds.length) {
      const packs = await listInstalledIconPacks();
      if(gen !== applyGeneration || (!exterayondSettings.OEIconPacksEnabled && exterayondSettings.OEAppearanceBaseIconPack <= 0)) {
        return;
      }
      const customOverrides = resolveActiveIconOverrides(packs, activeIds);
      for(const [icon, dataUrl] of customOverrides) {
        overrides.set(icon, dataUrl);
      }
    }
  }

  // Priority 2: direct `OEIconReplacements` JSON data URLs
  if(customEnabled && exterayondSettings.OEIconReplacements) {
    const direct = parseDirectIconReplacements(exterayondSettings.OEIconReplacements);
    for(const [icon, dataUrl] of direct) {
      if(!overrides.has(icon)) {
        overrides.set(icon, dataUrl);
      }
    }
  }

  // Priority 3: lazy-loaded built-in base icon set
  if(basePackId === 1 || basePackId === 2 || basePackId === 3) {
    const mod = await import('@lib/exterayondBuiltInIconPacks');
    if(gen !== applyGeneration || exterayondSettings.OEAppearanceBaseIconPack !== basePackId) {
      return;
    }
    const baseOverrides = await mod.getBuiltInPackOverrides(basePackId);
    if(gen !== applyGeneration || exterayondSettings.OEAppearanceBaseIconPack !== basePackId) {
      return;
    }
    for(const [icon, dataUrl] of baseOverrides) {
      if(!overrides.has(icon)) {
        overrides.set(icon, dataUrl);
      }
    }
  }

  if(!overrides.size) {
    clearIconPackStyle();
    return;
  }

  const rules: string[] = [];
  for(const [icon, dataUrl] of overrides) {
    if(!isDirectWebIcon(icon) || !isValidImageDataUrl(dataUrl)) continue;
    rules.push(buildIconOverrideRule(icon, dataUrl));
  }

  if(!rules.length) {
    clearIconPackStyle();
    return;
  }

  let styleEl = document.getElementById(ICON_PACK_STYLE_ID) as HTMLStyleElement | null;
  if(!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = ICON_PACK_STYLE_ID;
    document.head?.append(styleEl);
  }
  styleEl.textContent = rules.join('\n');
};

if(typeof document !== 'undefined') {
  const onSettingsEvent = ({key}: {key: string}) => {
    if(
      key === 'reset' ||
      key === 'OEIconPacksEnabled' ||
      key === 'OEIconPacksActive' ||
      key === 'OEAppearanceBaseIconPack' ||
      key === 'OEIconReplacements'
    ) {
      void applyActiveIconPacks();
    }
  };

  hotListen(import.meta.hot, rootScope, 'exterayond_settings_changed', onSettingsEvent);
  hotListen(import.meta.hot, rootScope, 'exterayond_settings_updated', onSettingsEvent);

  void applyActiveIconPacks();
}

if(import.meta.hot) import.meta.hot.accept();
