import { describe, expect, it } from 'vitest'

import {
  driveHandler,
  expectNoRefusalLogged,
  postHandlerOf,
  loggedBackendRefusal
} from '../../../../../../engine/test-support.js'
import { hubPath, pagePath } from '../../../../../../shared/paths.js'
import { withTrail } from '../../../../../../shared/kit.js'
import { arrivalStatusPage } from '../arrival-status/page.js'
import { originPage } from './page.js'
import { arrivalDetailsPage } from '../arrival-details/page.js'
import * as countries from '../../../../../../services/countries/index.js'
import {
  COMPLETE_NOTIFICATION,
  COMPLETE_POTATO_CONSIGNMENT,
  itSendsBackToWhereTheTraderCameFromOnRefusal,
  itSendsBackToWhereTheTraderCameFrom,
  useStubbedHighRiskPlantsJourney
} from '../../test-support.js'
import { copy } from './copy/copy.en.js'
import * as origin from './controller.js'

const get = origin.routes.find((route) => route.method === 'GET').handler
const post = postHandlerOf(origin)

const FRANCE = 'FR'
const SPAIN = 'ES'
const NORWAY = 'NO'
const GERMANY = 'DE'
const CANARY_ISLANDS = 'ES-CN'
const MARTINIQUE = 'FR-MQ'
const UNOFFERED_COUNTRY = 'ZZ'
const POTATOES = 'potatoes'
const PLANTS_FOR_PLANTING = 'plants-for-planting'
const WOOD_AND_CUT_TREES = 'wood-and-cut-trees'
const WARE_POTATOES = 'ware-potatoes'
const CONIFER_WOOD_WITHOUT_BARK = 'conifer-wood-without-bark'
const CONIFER_WOOD_WITH_BARK = 'conifer-wood-with-bark'
const EU_MEMBER_STATES = 'eu-member-states'

const WARE_POTATO_LINE = { category: WARE_POTATOES, quantity: '250' }
const CONIFER_WOOD_LINE = {
  category: CONIFER_WOOD_WITHOUT_BARK,
  quantity: '12'
}
const BARKED_CONIFER_WOOD_LINE = {
  category: CONIFER_WOOD_WITH_BARK,
  quantity: '8'
}
const PLANTS_LINE = { category: PLANTS_FOR_PLANTING, quantity: '30' }

const consignmentOf = (commodityType, ...lines) => ({
  commodityType,
  commodityLines: lines
})

describe('#meta', () => {
  it('Should own the countryOfOrigin obligation on the origin page', () => {
    expect(origin.meta).toEqual({
      id: 'origin',
      slug: 'origin',
      maturity: 'exploring',
      collects: ['countryOfOrigin']
    })
  })
})

describe('GET origin', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should render the page title as the heading and caption the section', async () => {
    const result = await driveHandler(get)

    expect(result.view.context.pageTitle).toBe('Origin of the import')
    expect(result.view.context.caption).toBe('About the consignment')
  })

  it('Should offer the select text ahead of every country and territory the service primes', async () => {
    const result = await driveHandler(get)

    expect(result.view.context.countryItems[0]).toEqual({
      value: '',
      text: copy.country.selectText
    })
    expect(result.view.context.countryItems.slice(1)).toEqual(
      await countries.originCountryOptions()
    )
    expect(result.view.context.countryItems).toContainEqual({
      value: CANARY_ISLANDS,
      text: 'Canary Islands'
    })
  })

  it('Should show no answer and no error on a notification with none', async () => {
    const result = await driveHandler(get)

    expect(result.view.context.values).toEqual({ countryOfOrigin: '' })
    expect(result.view.context.errorSummary).toBeNull()
  })

  it('Should prefill the stored country', async () => {
    const result = await driveHandler(get, {
      seed: { countryOfOrigin: FRANCE }
    })

    expect(result.view.context.values).toEqual({ countryOfOrigin: FRANCE })
  })

  itSendsBackToWhereTheTraderCameFromOnRefusal(post, {
    seed: COMPLETE_NOTIFICATION,
    payload: { countryOfOrigin: UNOFFERED_COUNTRY },
    savedPage: 'commodities'
  })

  itSendsBackToWhereTheTraderCameFrom(get, {
    seed: COMPLETE_NOTIFICATION,
    previousPage: 'commodities'
  })
})

describe('GET origin — amend with a stored country the reader no longer offers', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should blank the country in values so the select renders unselected', async () => {
    const result = await driveHandler(get, {
      seed: { countryOfOrigin: UNOFFERED_COUNTRY }
    })

    expect(result.view.context.values).toEqual({ countryOfOrigin: '' })
  })

  it('Should not surface the stale code in the option list', async () => {
    const result = await driveHandler(get, {
      seed: { countryOfOrigin: UNOFFERED_COUNTRY }
    })

    const offered = result.view.context.countryItems.map(({ value }) => value)
    expect(offered).not.toContain(UNOFFERED_COUNTRY)
  })

  it('Should surface a country-no-longer-available error on the country field', async () => {
    const result = await driveHandler(get, {
      seed: { countryOfOrigin: UNOFFERED_COUNTRY }
    })

    expect(result.view.context.errors.countryOfOrigin).toBe(
      'The saved country is no longer available. Select a country from the list.'
    )
  })

  it('Should leave the stored country intact — GET only reshapes what the page renders', async () => {
    const result = await driveHandler(get, {
      seed: { countryOfOrigin: UNOFFERED_COUNTRY }
    })

    expect(result.before.countryOfOrigin).toBe(UNOFFERED_COUNTRY)
    expect(result.after.countryOfOrigin).toBe(UNOFFERED_COUNTRY)
  })
})

describe('GET origin — the ware-potato scope guidance', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should show the guidance while the consignment holds a ware-potato line', async () => {
    const result = await driveHandler(get, {
      seed: consignmentOf(POTATOES, WARE_POTATO_LINE)
    })

    expect(result.view.context.guidance).toEqual([copy.guidance[WARE_POTATOES]])
  })

  it('Should show no guidance for a consignment of seed potatoes alone', async () => {
    const result = await driveHandler(get, {
      seed: COMPLETE_POTATO_CONSIGNMENT
    })

    expect(result.view.context.guidance).toEqual([])
  })

  it('Should show no guidance for a constraint that has none to give', async () => {
    const result = await driveHandler(get, {
      seed: consignmentOf(PLANTS_FOR_PLANTING, PLANTS_LINE)
    })

    expect(result.view.context.guidance).toEqual([])
  })
})

describe('POST origin — a rejected answer', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should answer 400 for no country, committing nothing', async () => {
    const result = await driveHandler(post, {
      payload: { countryOfOrigin: '' }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.countryRequired
    )
    expect(result.after).toEqual(result.before)
    expectNoRefusalLogged(result.logger)
  })

  it('Should answer 400 for a country the origin block does not offer', async () => {
    const result = await driveHandler(post, {
      payload: { countryOfOrigin: UNOFFERED_COUNTRY }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.countryRequired
    )
  })

  it('Should re-render the raw entered value and summarise the error', async () => {
    const result = await driveHandler(post, {
      payload: { countryOfOrigin: UNOFFERED_COUNTRY }
    })

    expect(result.view.context.values).toEqual({
      countryOfOrigin: UNOFFERED_COUNTRY
    })
    expect(result.view.context.errorSummary.errorList).toEqual([
      { text: copy.errors.countryRequired, href: '#countryOfOrigin' }
    ])
  })

  it('Should refuse no country on Save and return to overview, showing the required message and saving nothing', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(PLANTS_FOR_PLANTING, PLANTS_LINE),
      payload: { countryOfOrigin: '', exit: 'hub' }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.countryRequired
    )
    expect(result.after).toEqual(result.before)
  })

  it('Should refuse a country the consignment may not name on Save and return to overview', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(PLANTS_FOR_PLANTING, PLANTS_LINE),
      payload: { countryOfOrigin: NORWAY, exit: 'hub' }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.narrowing[EU_MEMBER_STATES]
    )
    expect(result.after).toEqual(result.before)
  })

  it('Should refuse no country on Save and continue', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(PLANTS_FOR_PLANTING, PLANTS_LINE),
      payload: { countryOfOrigin: '' }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.countryRequired
    )
  })
})

describe('POST origin — the per-category narrowing', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should accept any primed country while every line is seed potatoes', async () => {
    const result = await driveHandler(post, {
      seed: COMPLETE_POTATO_CONSIGNMENT,
      payload: { countryOfOrigin: NORWAY }
    })

    expect(result.after.countryOfOrigin).toBe(NORWAY)
  })

  it('Should refuse a non-EU country for plants for planting', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(PLANTS_FOR_PLANTING, PLANTS_LINE),
      payload: { countryOfOrigin: NORWAY }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.narrowing[EU_MEMBER_STATES]
    )
    expect(result.after).toEqual(result.before)
    expectNoRefusalLogged(result.logger)
  })

  it('Should refuse an EU country outside the four ware-potato countries', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(POTATOES, WARE_POTATO_LINE),
      payload: { countryOfOrigin: FRANCE }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.narrowing[WARE_POTATOES]
    )
  })

  it('Should refuse a country outside the four conifer-wood countries', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(WOOD_AND_CUT_TREES, CONIFER_WOOD_LINE),
      payload: { countryOfOrigin: GERMANY }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.narrowing[CONIFER_WOOD_WITHOUT_BARK]
    )
  })

  it('Should report the narrowest failing constraint when a consignment breaks two', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(
        WOOD_AND_CUT_TREES,
        CONIFER_WOOD_LINE,
        BARKED_CONIFER_WOOD_LINE
      ),
      payload: { countryOfOrigin: NORWAY }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.narrowing[CONIFER_WOOD_WITHOUT_BARK]
    )
  })

  it('Should accept a country every constraint on the consignment allows', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(POTATOES, WARE_POTATO_LINE),
      payload: { countryOfOrigin: SPAIN }
    })

    expect(result.after.countryOfOrigin).toBe(SPAIN)
  })

  it('Should hold a territory to its country’s constraints, accepting the Canary Islands where Spain is allowed', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(POTATOES, WARE_POTATO_LINE),
      payload: { countryOfOrigin: CANARY_ISLANDS }
    })

    expect(result.after.countryOfOrigin).toBe(CANARY_ISLANDS)
  })

  it('Should refuse a territory whose country a constraint leaves out', async ({
    skip
  }) => {
    skip(
      'MDM no longer serves France’s territories, and every territory it serves belongs to Portugal or Spain, which every origin constraint allows, so none can be refused'
    )
    const result = await driveHandler(post, {
      seed: consignmentOf(POTATOES, WARE_POTATO_LINE),
      payload: { countryOfOrigin: MARTINIQUE }
    })

    expect(result.response.statusCode).toBe(400)
    expect(result.view.context.errors.countryOfOrigin).toBe(
      copy.errors.narrowing[WARE_POTATOES]
    )
  })

  it('Should keep the guidance on the page it refuses', async () => {
    const result = await driveHandler(post, {
      seed: consignmentOf(POTATOES, WARE_POTATO_LINE),
      payload: { countryOfOrigin: FRANCE }
    })

    expect(result.view.context.guidance).toEqual([copy.guidance[WARE_POTATOES]])
  })

  it('Should narrow nothing while the consignment holds no line', async () => {
    const result = await driveHandler(post, {
      seed: { commodityType: PLANTS_FOR_PLANTING },
      payload: { countryOfOrigin: NORWAY }
    })

    expect(result.after.countryOfOrigin).toBe(NORWAY)
  })
})

describe('POST origin — an accepted answer', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should commit exactly the chosen country', async () => {
    const result = await driveHandler(post, {
      payload: { countryOfOrigin: FRANCE, crumb: 'token' }
    })

    expect(result.after).toEqual({ countryOfOrigin: FRANCE })
  })

  it('Should redirect to the arrival status, the next page that applies', async () => {
    const result = await driveHandler(post, {
      seed: { commodityType: PLANTS_FOR_PLANTING },
      payload: { countryOfOrigin: FRANCE }
    })

    expect(result.response).toEqual({
      redirect: withTrail(pagePath(result.journeyId, arrivalStatusPage.slug), [
        originPage.slug
      ])
    })
  })

  it('Should redirect a potato notification past the arrival status to the arrival details', async () => {
    const result = await driveHandler(post, {
      seed: { commodityType: POTATOES },
      payload: { countryOfOrigin: FRANCE }
    })

    expect(result.response).toEqual({
      redirect: withTrail(pagePath(result.journeyId, arrivalDetailsPage.slug), [
        originPage.slug
      ])
    })
  })

  it('Should honour Save and return to overview', async () => {
    const result = await driveHandler(post, {
      payload: { countryOfOrigin: FRANCE, exit: 'hub' }
    })

    expect(result.response).toEqual({ redirect: hubPath(result.journeyId) })
    expect(result.after).toEqual({ countryOfOrigin: FRANCE })
  })
})

describe('POST origin — save failures', () => {
  useStubbedHighRiskPlantsJourney()

  it('Should re-render a backend request failure at 500 with the banner and the value', async () => {
    const failure = loggedBackendRefusal('save answers')

    const result = await driveHandler(post, {
      saveFailure: failure,
      payload: { countryOfOrigin: FRANCE }
    })

    expect(result.response.statusCode).toBe(500)
    expect(result.view.context.recoverableError).toBe(true)
    expect(result.view.context.values).toEqual({ countryOfOrigin: FRANCE })
  })

  it('Should let a programming error escape to the promoted catch-all', async () => {
    await expect(
      driveHandler(post, {
        payload: { countryOfOrigin: FRANCE },
        saveFailure: new TypeError('programming failure')
      })
    ).rejects.toThrow(new TypeError('programming failure'))
  })
})
