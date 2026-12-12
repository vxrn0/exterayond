import {Accessor, createEffect, createSignal, JSX, on} from 'solid-js';
import {AppManagers} from '@lib/managers';
import {NULL_PEER_ID} from '@appManagers/constants';
import Chat from '@components/chat/chat';
import ChatTopbar from '@components/chat/topbar';
import {createTopbarPlate, TopbarPlateController} from '@components/chat/topbarPlate';

export type ChatSponsoredPlate = TopbarPlateController & {
  setPeerId: (peerId: PeerId) => void
};

function SponsoredPlateBody(props: {
  peerId: Accessor<PeerId>,
  setHidden: (hidden: boolean) => void
}): JSX.Element {
  createEffect(on(props.peerId, () => {
    props.setHidden(true);
  }));

  return null;
}

export default function createChatSponsoredPlate(
  topbar: ChatTopbar,
  _chat: Chat,
  _managers: AppManagers
): ChatSponsoredPlate {
  const [peerId, setPeerIdSignal] = createSignal<PeerId>(NULL_PEER_ID);

  const plate = createTopbarPlate({
    modifier: 'sponsored',
    height: 'auto',
    onVisibilityChange: () => topbar.setFloating(),
    render: ({setHidden}) => (
      <SponsoredPlateBody
        peerId={peerId}
        setHidden={setHidden}
      />
    )
  });

  return {
    ...plate,
    setPeerId: (next) => setPeerIdSignal(next)
  };
}
