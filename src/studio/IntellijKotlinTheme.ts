import { HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'

export const intellijKotlinHighlightStyle = HighlightStyle.define([
  {
    tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment],
    color: 'var(--strudel-syntax-comment)',
    fontStyle: 'italic',
  },
  {
    tag: [
      tags.keyword,
      tags.controlKeyword,
      tags.definitionKeyword,
      tags.moduleKeyword,
      tags.modifier,
      tags.operatorKeyword,
      tags.self,
      tags.atom,
      tags.bool,
      tags.null,
    ],
    color: 'var(--strudel-syntax-keyword)',
    fontWeight: '500',
  },
  {
    tag: [tags.string, tags.special(tags.string), tags.character, tags.docString],
    color: 'var(--strudel-syntax-string)',
  },
  {
    tag: [tags.escape, tags.regexp],
    color: 'var(--strudel-syntax-string-escape)',
  },
  {
    tag: [tags.number, tags.integer, tags.float],
    color: 'var(--strudel-syntax-number)',
  },
  {
    tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
    color: 'var(--strudel-syntax-function)',
  },
  {
    tag: [tags.propertyName, tags.definition(tags.variableName), tags.labelName],
    color: 'var(--strudel-syntax-property)',
  },
  {
    tag: [tags.typeName, tags.className, tags.namespace],
    color: 'var(--strudel-syntax-type)',
  },
  {
    tag: [tags.constant(tags.name), tags.constant(tags.variableName)],
    color: 'var(--strudel-syntax-constant)',
    fontWeight: '500',
  },
  {
    tag: [tags.operator, tags.arithmeticOperator, tags.logicOperator, tags.compareOperator],
    color: 'var(--strudel-syntax-operator)',
  },
  {
    tag: [tags.punctuation, tags.separator, tags.bracket],
    color: 'var(--strudel-syntax-punctuation)',
  },
  {
    tag: [tags.annotation, tags.meta, tags.processingInstruction],
    color: 'var(--strudel-syntax-annotation)',
  },
  {
    tag: tags.invalid,
    color: 'var(--strudel-syntax-invalid)',
    textDecoration: 'underline wavy',
  },
])
