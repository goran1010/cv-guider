export type LogEntry = Record<string, string | number | undefined>;

export type Log = (event: string, entry?: LogEntry) => void;

export const log: Log = (event, entry = {}) => {
  console.log(
    JSON.stringify({ time: new Date().toISOString(), event, ...entry }),
  );
};
