import SDP from '@lib/calls/sdp';
import SDPMediaSection from '@lib/calls/sdp/mediaSection';
import {toTelegramSource} from '@lib/calls/utils';
import {parseSourceGroups} from '@lib/calls/helpers/parseSourceGroups';

export default function parseMediaSectionInfo(sdp: SDP, channel: SDPMediaSection) {
  const clientInfo = channel.lookupAttributeKeys({
    'ice-ufrag': true,
    'ice-pwd': true,
    'fingerprint': true,
    'setup': true,
    'ssrc': true,
    'mid': true,
    'ssrc-group': false
  });

  const sessionValue = (key: string) =>
    sdp.session.lines.find((line) => line.parsed?.key === key)?.parsed?.value;

  if(!clientInfo.fingerprint) { // support Firefox/Gecko session-level attributes
    clientInfo.fingerprint = sessionValue('fingerprint') || '';
  }
  if(!clientInfo['ice-ufrag']) {
    clientInfo['ice-ufrag'] = sessionValue('ice-ufrag');
  }
  if(!clientInfo['ice-pwd']) {
    clientInfo['ice-pwd'] = sessionValue('ice-pwd');
  }
  if(!clientInfo.setup) {
    clientInfo.setup = sessionValue('setup');
  }

  const telegramSourceGroups = parseSourceGroups(clientInfo['ssrc-group']);
  const [hash, fingerprint] = (clientInfo.fingerprint || '').split(' ', 2);
  const ssrc = clientInfo.ssrc && toTelegramSource(+clientInfo.ssrc.split(' ', 1)[0]);
  // ssrc = telegramSourceGroups ? telegramSourceGroups[0].sources[0] : ssrc;

  return {
    raw: clientInfo,
    ufrag: clientInfo['ice-ufrag'],
    pwd: clientInfo['ice-pwd'],
    fingerprint: {
      fingerprint,
      setup: clientInfo.setup,
      hash
    },
    source: ssrc,
    sourceGroups: telegramSourceGroups,
    mid: clientInfo.mid
  };
}
