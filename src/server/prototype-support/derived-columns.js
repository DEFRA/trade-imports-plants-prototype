import { projectAnswers } from '../app/bridge/fulfilments/index.js'
import { journeyLogArguments } from '../common/helpers/logging/journey-log-arguments.js'
import { createLogger } from '../common/helpers/logging/logger.js'

/** `wood-and-cut-trees` as `Wood and cut trees`. */
export const commodityTypeName = (value) => {
  if (typeof value !== 'string' || value.trim() === '') {
    return null
  }
  const words = value.trim().replaceAll('-', ' ')
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}

/**
 * One row with a missing Commodity filled from the answers. A commodity the
 * row already has is never changed.
 */
export const fillFromAnswers = (row, answers = {}) => {
  const name = commodityTypeName(answers.commodityType)
  return {
    ...row,
    commodity: row.commodity ?? (name ? { name } : null)
  }
}

const answersFromRecord = async (records, journeyId) => {
  try {
    const record = await records.load({ journeyId })
    return record?.fulfilment ? projectAnswers(record.fulfilment) : {}
  } catch (err) {
    createLogger().warn(
      ...journeyLogArguments(
        { journeyId, err },
        'Dashboard commodity left empty: the notification could not be read'
      )
    )
    return {}
  }
}

/**
 * Every row with a missing Commodity filled, reading each notification that
 * lacks one through the store's own `load`.
 *
 * @param {object} records - the upstream records store.
 * @param {object[]} rows - the rows its `list` answered.
 * @param {object} [options]
 * @param {Function} [options.answersOf] - `(records, journeyId) => answers`.
 */
export const withDerivedColumns = async (
  records,
  rows,
  { answersOf = answersFromRecord } = {}
) =>
  Promise.all(
    rows.map(async (row) =>
      row.commodity
        ? row
        : fillFromAnswers(row, await answersOf(records, row.journeyId))
    )
  )
