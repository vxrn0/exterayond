/**
 * Client-side message screenshot PNG composer (`MessageExport`, from `exteraGram`).
 *
 * Renders up to 100 selected messages to an offscreen HTML5 Canvas and outputs
 * a PNG `Blob` with configurable light/dark theme presets, optional author/time
 * hiding, text privacy blur, source header, and `exterayond` watermark.
 */

export interface ExportableMessage {
  author: string;
  text: string;
  time?: string;
  outgoing?: boolean;
  replySnippet?: string;
}

export interface MessageExportOptions {
  sourceTitle?: string;
  theme?: 'dark' | 'light';
  showAuthors?: boolean;
  showTime?: boolean;
  showSource?: boolean;
  blurText?: boolean;
  watermark?: boolean;
  width?: number;
}

const MAX_MESSAGES = 100;

const wrapTextLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for(const para of paragraphs) {
    if(!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for(const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if(ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if(current) lines.push(current);
        current = word;
      }
    }
    if(current) lines.push(current);
  }
  return lines.length ? lines : [''];
};

export const renderMessagesToPngBlob = async(
  messages: readonly ExportableMessage[],
  options: MessageExportOptions = {}
): Promise<Blob> => {
  if(typeof document === 'undefined') {
    throw new Error('Canvas export requires a browser environment');
  }
  const list = messages.slice(0, MAX_MESSAGES);
  if(!list.length) {
    throw new Error('No messages selected for export');
  }

  const theme = options.theme ?? 'dark';
  const showAuthors = options.showAuthors ?? true;
  const showTime = options.showTime ?? true;
  const showSource = options.showSource ?? true;
  const blurText = options.blurText ?? false;
  const watermark = options.watermark ?? true;
  const width = Math.max(420, Math.min(1200, options.width ?? 680));
  const scale = 2;
  const padX = 24;
  const padY = 20;
  const bubbleMaxW = width - padX * 2 - 48;
  const bubblePadX = 14;
  const bubblePadY = 10;
  const lineHeight = 22;

  const colors = theme === 'dark' ? {
    bg: '#14171c',
    header: '#e8edf5',
    inBubble: '#1f252e',
    outBubble: '#2a4a6e',
    text: '#eef2f7',
    muted: '#93a1b5',
    accent: '#6fa8ff',
    border: 'rgba(255,255,255,0.08)'
  } : {
    bg: '#e9eff6',
    header: '#17212b',
    inBubble: '#ffffff',
    outBubble: '#dff4d7',
    text: '#17212b',
    muted: '#6c7883',
    accent: '#2481cc',
    border: 'rgba(0,0,0,0.08)'
  };

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if(!mctx) throw new Error('Could not acquire 2D canvas context');
  mctx.font = '15px system-ui, -apple-system, sans-serif';

  interface LayoutItem {
    msg: ExportableMessage;
    lines: string[];
    replyLines: string[];
    bubbleW: number;
    bubbleH: number;
    y: number;
  }

  let cursorY = padY;
  if(showSource && options.sourceTitle) {
    cursorY += 34;
  }

  const layouts: LayoutItem[] = [];
  for(const msg of list) {
    const lines = wrapTextLines(mctx, msg.text || '[media]', bubbleMaxW - bubblePadX * 2);
    const replyLines = msg.replySnippet ?
      wrapTextLines(mctx, msg.replySnippet, bubbleMaxW - bubblePadX * 2 - 10).slice(0, 1) :
      [];
    let contentW = 120;
    for(const line of lines) {
      contentW = Math.max(contentW, mctx.measureText(line).width);
    }
    if(showAuthors && msg.author) {
      mctx.font = '600 13px system-ui, -apple-system, sans-serif';
      contentW = Math.max(contentW, mctx.measureText(msg.author).width);
      mctx.font = '15px system-ui, -apple-system, sans-serif';
    }
    const bubbleW = Math.min(bubbleMaxW, Math.ceil(contentW + bubblePadX * 2 + (showTime && msg.time ? 44 : 0)));
    const authorH = showAuthors && msg.author ? 18 : 0;
    const replyH = replyLines.length ? 22 : 0;
    const bubbleH = bubblePadY * 2 + authorH + replyH + lines.length * lineHeight;
    layouts.push({msg, lines, replyLines, bubbleW, bubbleH, y: cursorY});
    cursorY += bubbleH + 10;
  }

  if(watermark) {
    cursorY += 22;
  }
  const height = cursorY + padY;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if(!ctx) throw new Error('Could not acquire 2D canvas context');
  ctx.scale(scale, scale);

  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, width, height);

  if(showSource && options.sourceTitle) {
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = colors.header;
    ctx.fillText(options.sourceTitle, padX, padY + 18);
  }

  for(const item of layouts) {
    const x = item.msg.outgoing ? width - padX - item.bubbleW : padX;
    const y = item.y;
    const r = 14;
    ctx.fillStyle = item.msg.outgoing ? colors.outBubble : colors.inBubble;
    ctx.beginPath();
    ctx.roundRect(x, y, item.bubbleW, item.bubbleH, r);
    ctx.fill();
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    let innerY = y + bubblePadY;
    if(showAuthors && item.msg.author) {
      ctx.font = '600 13px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.accent;
      ctx.fillText(item.msg.author, x + bubblePadX, innerY + 12);
      innerY += 18;
    }

    if(item.replyLines.length) {
      ctx.fillStyle = colors.accent;
      ctx.fillRect(x + bubblePadX, innerY + 2, 2, 16);
      ctx.font = '12px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.muted;
      ctx.fillText(item.replyLines[0], x + bubblePadX + 8, innerY + 14);
      innerY += 22;
    }

    ctx.save();
    if(blurText) ctx.filter = 'blur(5px)';
    ctx.font = '15px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = colors.text;
    for(const line of item.lines) {
      ctx.fillText(line, x + bubblePadX, innerY + 16);
      innerY += lineHeight;
    }
    ctx.restore();

    if(showTime && item.msg.time) {
      ctx.font = '11px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.muted;
      const tw = ctx.measureText(item.msg.time).width;
      ctx.fillText(item.msg.time, x + item.bubbleW - bubblePadX - tw, y + item.bubbleH - 8);
    }
  }

  if(watermark) {
    ctx.font = '500 11px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = colors.muted;
    const label = 'Exported with exterayond';
    const lw = ctx.measureText(label).width;
    ctx.fillText(label, (width - lw) / 2, height - padY + 4);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if(blob) resolve(blob);
      else reject(new Error('PNG encoding failed'));
    }, 'image/png');
  });
};

export const downloadPngBlob = (blob: Blob, filename = 'exterayond-export.png'): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
