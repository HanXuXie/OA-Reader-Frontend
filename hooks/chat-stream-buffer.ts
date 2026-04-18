type TimeoutHandle = ReturnType<typeof setTimeout>;

type CreateBufferedTextApplierOptions = {
  delayMs?: number;
  onFlush: (text: string) => void;
  setTimer?: typeof setTimeout;
  clearTimer?: typeof clearTimeout;
};

export type BufferedTextApplier = {
  push: (text: string) => void;
  flush: () => void;
  cancel: () => void;
};

export function createBufferedTextApplier({
  delayMs = 48,
  onFlush,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}: CreateBufferedTextApplierOptions): BufferedTextApplier {
  let buffer = '';
  let timer: TimeoutHandle | null = null;

  const clearPendingTimer = () => {
    if (timer === null) {
      return;
    }
    clearTimer(timer);
    timer = null;
  };

  const flush = () => {
    const nextText = buffer;
    buffer = '';
    clearPendingTimer();
    if (!nextText) {
      return;
    }
    onFlush(nextText);
  };

  const scheduleFlush = () => {
    if (timer !== null) {
      return;
    }
    timer = setTimer(() => {
      timer = null;
      flush();
    }, delayMs);
  };

  return {
    push(text: string) {
      if (!text) {
        return;
      }
      buffer += text;
      scheduleFlush();
    },
    flush,
    cancel() {
      buffer = '';
      clearPendingTimer();
    },
  };
}
