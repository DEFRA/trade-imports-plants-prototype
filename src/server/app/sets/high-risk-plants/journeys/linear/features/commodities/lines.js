import * as state from '../../../../../../engine/index.js'
import { isBlank } from '../../../../../../lib/answered.js'
import { CATEGORY, LINES, QUANTITY } from './fields.js'

export const linesOf = (answers, evaluation) =>
  state.collectionView(answers, [LINES], evaluation)

const hasQuantity = ({ entry }) => !isBlank(entry[QUANTITY])

const quantityOf = ({ entry }) => {
  const quantity = Number((entry[QUANTITY] ?? '').toString().trim())
  return Number.isFinite(quantity) ? quantity : 0
}

/**
 * The total of a notification's quantities across the lines given, counting
 * only the lines whose quantity is answered and reading a quantity that is
 * not a number as no contribution.
 *
 * @param {object[]} lines - commodity lines, as {@link linesOf} returns.
 * @returns {number|undefined} the total, or nothing when no line carries an
 * answered quantity.
 */
export const totalQuantity = (lines) => {
  const answeredLines = lines.filter(hasQuantity)
  return answeredLines.length === 0
    ? undefined
    : answeredLines.reduce((total, line) => total + quantityOf(line), 0)
}

/**
 * The distinct categories the lines given carry, in line order.
 *
 * @param {object[]} lines - commodity lines, as {@link linesOf} returns.
 * @returns {string[]} each category once, in the order its first line appears.
 */
export const distinctCategoriesOf = (lines) => [
  ...new Set(lines.map(({ entry }) => entry[CATEGORY]))
]
