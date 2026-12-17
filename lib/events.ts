/** One line of the /api/ask response, which streams newline-separated JSON. */
export type Source = { n: number; title: string; target: string }
export type AskEvent =
  | { type: 'sources'; mode: 'model' | 'quote'; sources: Source[] }
  | { type: 'text'; text: string }
export type Turn = { role: 'user' | 'assistant'; content: string }
