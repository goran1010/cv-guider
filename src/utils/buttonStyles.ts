const button =
  "inline-flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

export const buttonStyles = {
  primary: `${button} bg-accent-700 text-white hover:bg-accent-800`,
  secondary: `${button} border border-stone-300 bg-white text-stone-800 hover:bg-stone-100`,
  danger: `${button} border border-red-300 bg-white text-red-700 hover:bg-red-50`,
  quiet: `${button} text-stone-700 hover:bg-stone-100`,
  // what sends something to the AI, or leads there, has its own color
  ai: `${button} bg-indigo-700 text-white hover:bg-indigo-800`,
  askAi: `${button} border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100`,
};

export type ButtonVariant = keyof typeof buttonStyles;
