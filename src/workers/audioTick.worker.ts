interface StartMessage {
  type: 'start';
  intervalMs?: number;
}

interface StopMessage {
  type: 'stop';
}

type TickWorkerInMessage = StartMessage | StopMessage;

const workerScope = self as unknown as {
  postMessage: (message: { type: 'tick'; timestamp: number }) => void;
  onmessage: ((event: MessageEvent<TickWorkerInMessage>) => void) | null;
};

let tickIntervalId: ReturnType<typeof setInterval> | null = null;

function clearTickInterval(): void {
  if (tickIntervalId !== null) {
    clearInterval(tickIntervalId);
    tickIntervalId = null;
  }
}

workerScope.onmessage = (event: MessageEvent<TickWorkerInMessage>) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'start') {
    clearTickInterval();
    const intervalMs =
      typeof data.intervalMs === 'number' && Number.isFinite(data.intervalMs) && data.intervalMs >= 25
        ? Math.round(data.intervalMs)
        : 250;

    workerScope.postMessage({ type: 'tick', timestamp: Date.now() });
    tickIntervalId = setInterval(() => {
      workerScope.postMessage({ type: 'tick', timestamp: Date.now() });
    }, intervalMs);
  } else if (data.type === 'stop') {
    clearTickInterval();
  }
};
