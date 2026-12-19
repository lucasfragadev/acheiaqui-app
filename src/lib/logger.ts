type ErrorContext = Record<string, unknown>;

export function logError(
  message: string,
  error: unknown,
  context?: ErrorContext,
) {
  if (!import.meta.env.DEV) return;

  console.error(message, {
    error,
    ...context,
  });
}
