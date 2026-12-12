import {describe, expect, it} from 'vitest';
import {
  buildMessageDetailsRows,
  serializeMessageDetailsJson,
  verifyMessageDetailsContext
} from '@lib/exterayondMessageDetails';

describe('exterayond message details helper (W-4)', () => {
  it('gates context menu visibility on showMessageDetails and a message object', () => {
    expect(verifyMessageDetailsContext(false, {_: 'message', mid: 1})).toBe(false);
    expect(verifyMessageDetailsContext(true, undefined)).toBe(false);
    expect(verifyMessageDetailsContext(true, null)).toBe(false);
    expect(verifyMessageDetailsContext(true, {_: 'message', mid: 1})).toBe(true);
  });

  it('extracts IDs, timestamps, forward info, restrictions, and document metadata', () => {
    const msg = {
      _: 'message',
      id: 42,
      mid: 42,
      peerId: -100123456 as PeerId,
      from_id: {_: 'peerUser', user_id: 777},
      fromId: 777 as PeerId,
      post_author: 'Alice',
      grouped_id: BigInt('9876543210123'),
      date: 1700000000,
      edit_date: 1700000123,
      views: 120,
      forwards: 5,
      pFlags: {is_scheduled: true},
      fwd_from: {
        _: 'messageFwdHeader',
        pFlags: {},
        from_name: 'Origin Channel',
        from_id: {_: 'peerChannel', channel_id: 555},
        channel_post: 99,
        date: 1699999000
      },
      restriction_reason: [
        {_: 'restrictionReason', platform: 'all', reason: 'sensitive', text: '18+'}
      ],
      media: {
        _: 'messageMediaDocument',
        pFlags: {},
        document: {
          _: 'document',
          id: BigInt(9001),
          dc_id: 2,
          mime_type: 'application/pdf',
          size: 2048,
          attributes: [
            {_: 'documentAttributeFilename', file_name: 'report.pdf'}
          ]
        }
      }
    } as any;

    const rows = buildMessageDetailsRows(msg);
    const byKey = new Map(rows.map((r) => [r.key, r.value]));

    expect(byKey.get('id')).toBe('42');
    expect(byKey.get('peer_id')).toBe('-100123456');
    expect(byKey.get('from_id')).toBe('777');
    expect(byKey.get('post_author')).toBe('Alice');
    expect(byKey.get('grouped_id')).toBe('9876543210123');
    expect(byKey.get('date')).toBe('2023-11-14 22:13:20 UTC (1700000000)');
    expect(byKey.get('edit_date')).toBe('2023-11-14 22:15:23 UTC (1700000123)');
    expect(byKey.get('scheduled')).toBe('Yes');
    expect(byKey.get('views')).toBe('120');
    expect(byKey.get('forwards')).toBe('5');
    expect(byKey.get('fwd_from')).toContain('Origin Channel');
    expect(byKey.get('fwd_from')).toContain('peer:-100555');
    expect(byKey.get('fwd_from')).toContain('post:99');
    expect(byKey.get('restriction_reason')).toBe('all:sensitive (18+)');
    expect(byKey.get('media_type')).toBe('messageMediaDocument');
    expect(byKey.get('document_id')).toBe('9001');
    expect(byKey.get('dc_id')).toBe('2');
    expect(byKey.get('file_name')).toBe('report.pdf');
    expect(byKey.get('mime_type')).toBe('application/pdf');
    expect(byKey.get('file_size')).toBe('2 KB (2048 B)');
  });

  it('extracts service action and photo metadata', () => {
    const serviceMsg = {
      _: 'messageService',
      id: 7,
      mid: 7,
      date: 1700000000,
      action: {_: 'messageActionPinMessage'}
    } as any;
    const serviceRows = buildMessageDetailsRows(serviceMsg, 123 as PeerId);
    expect(serviceRows.find((r) => r.key === 'peer_id')?.value).toBe('123');
    expect(serviceRows.find((r) => r.key === 'action')?.value).toBe('messageActionPinMessage');

    const photoMsg = {
      _: 'message',
      id: 8,
      mid: 8,
      date: 1700000000,
      media: {
        _: 'messageMediaPhoto',
        photo: {_: 'photo', id: BigInt(333), dc_id: 4}
      }
    } as any;
    const photoRows = buildMessageDetailsRows(photoMsg);
    expect(photoRows.find((r) => r.key === 'photo_id')?.value).toBe('333');
    expect(photoRows.find((r) => r.key === 'dc_id')?.value).toBe('4');
  });

  it('serializes BigInt values and circular references safely to JSON', () => {
    const obj: any = {id: BigInt(123), nested: {ok: true}, fn: () => {}};
    obj.self = obj;

    const json = serializeMessageDetailsJson(obj);
    const parsed = JSON.parse(json);
    expect(parsed).toEqual({
      id: '123',
      nested: {ok: true},
      self: '[Circular]'
    });
  });
});
