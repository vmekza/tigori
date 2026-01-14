type LogLevel = 'info' | 'warn' | 'error';

export function logEvent(
  level: LogLevel,
  event: string,
  data: Record<string, any> = {}
) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...data,
  };

  console.log(JSON.stringify(payload));
}
