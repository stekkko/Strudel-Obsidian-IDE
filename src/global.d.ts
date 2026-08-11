declare module '@/strudel/init.js'
declare module '@/strudel/codemirror/highlight.mjs'
declare module '@/strudel/draw/index.mjs'
declare module '@/strudel/core/index.mjs' {
  export const Pattern: any
  export function pure(value: unknown): unknown
  export function ref(accessor: () => unknown): unknown
}
declare module '@/strudel/transpiler/index.mjs' {
  export function getWidgetID(config: any): string
  export function registerWidgetType(type: string): void
}
