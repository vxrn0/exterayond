import confirmationPopup from '@components/confirmationPopup';
import rootScope from '@lib/rootScope';
import {exterayondSettings} from '@stores/exterayondSettings';

/**
 * AYU-20 (`NaConfig.askBeforeOpeningStory`): asks for confirmation before
 * opening the story viewer when enabled; immediate pass-through when off.
 */
export default async function confirmOpenStory(): Promise<boolean> {
  if(!exterayondSettings.AskBeforeOpeningStory) {
    return true;
  }

  try {
    await confirmationPopup({
      managers: rootScope.managers,
      titleLangKey: 'Exterayond.Ayu.AskStory.Title',
      descriptionLangKey: 'Exterayond.Ayu.AskStory.Confirm',
      button: {langKey: 'Open'}
    });
    return true;
  } catch{
    return false;
  }
}
