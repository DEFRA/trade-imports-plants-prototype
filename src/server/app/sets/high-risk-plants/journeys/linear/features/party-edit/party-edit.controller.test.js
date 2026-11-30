import { describe, expect, it } from 'vitest'

import {
  addressBookRefusingAddresses,
  addressBookRequestUrls,
  driveHandler,
  expectNoRefusalLogged,
  expectOneSaveFallbackLogged,
  resetMocksAndConfigAfterTests,
  reviewChangeLinkQuery,
<<<<<<< HEAD
  unavailableBackendError
=======
  loggedBackendRefusal
>>>>>>> upstream/main
} from '../../../../../../engine/test-support.js'
import {
  HTTP_STATUS_BAD_REQUEST,
  HTTP_STATUS_INTERNAL_SERVER_ERROR
} from '../../../../../../lib/http-status.js'
import { pagePath } from '../../../../../../shared/paths.js'
import { CYA_SLUG } from '../../../../../../shared/kit.js'
import { useStubbedHighRiskPlantsJourney } from '../../test-support.js'
import { PARTIES, partyOf } from '../../parties/index.js'
import * as partyEdit from './party-edit.controller.js'

const REVIEW_SLUG = 'notification-view'

const PLANTS_NOTIFICATION_OWING_EVERY_PARTY = {
  commodityType: 'plants-for-planting'
}

const STORED = {
  name: 'Northgate Trading AG',
  phone: '01632 960000',
  email: 'northgate@example.com',
  address: {
    addressLine1: '43 East Hague Extension',
    addressLine2: '',
    townOrCity: 'Bern',
    county: '',
    postcode: '30055',
    countryCode: 'CH'
  }
}

const FORM = {
  name: 'Northgate Trading GmbH',
  addressLine1: '45 East Hague Extension',
  addressLine2: 'Floor 2',
  townOrCity: 'Bern',
  county: 'Bern',
  postcode: '30056',
  countryCode: 'CH',
  phone: '01632 960001',
  email: 'office@northgate.example.com'
}

const handlerFor = (method, party) =>
  partyEdit.routes.find(
    (route) => route.method === method && route.path.endsWith(party.editSlug)
  ).handler

describe.each(PARTIES)('Edit $id address details', (party) => {
  useStubbedHighRiskPlantsJourney()
  resetMocksAndConfigAfterTests()

  const get = handlerFor('GET', party)
  const post = handlerFor('POST', party)
  const seed = { ...PLANTS_NOTIFICATION_OWING_EVERY_PARTY, [party.id]: STORED }

  it('Should pre-fill the form from the copy held on the notification', async () => {
    const result = await driveHandler(get, { seed })
    const { values, partyTitle } = result.view.context

    expect(partyTitle).toBe(party.title)
    expect(values).toEqual({
      name: 'Northgate Trading AG',
      addressLine1: '43 East Hague Extension',
      addressLine2: '',
      townOrCity: 'Bern',
      county: '',
      postcode: '30055',
      countryCode: 'CH',
      phone: '01632 960000',
      email: 'northgate@example.com'
    })
  })

  it('Should send the trader to pick an address when none has been copied yet', async () => {
    const result = await driveHandler(get, {
      seed: PLANTS_NOTIFICATION_OWING_EVERY_PARTY
    })

    expect(result.response).toEqual({
      redirect: pagePath(result.journeyId, party.slug)
    })
  })

  it('Should send the trader to pick an address, saving nothing, when a save arrives with no copy', async () => {
    const result = await driveHandler(post, {
      seed: PLANTS_NOTIFICATION_OWING_EVERY_PARTY,
      payload: FORM,
      query: reviewChangeLinkQuery()
    })

    expect(result.response).toEqual({
      redirect: `${pagePath(result.journeyId, party.slug)}?from=${CYA_SLUG}`
    })
    expect(result.after[party.id]).toBeUndefined()
  })

  it('Should save the edited copy and return to where the trader came from', async () => {
    const result = await driveHandler(post, {
      seed,
      payload: FORM,
      query: { return: REVIEW_SLUG }
    })

    expect(result.response).toEqual({
      redirect: pagePath(result.journeyId, REVIEW_SLUG)
    })
    expect(result.after[party.id]).toEqual({
      name: 'Northgate Trading GmbH',
      phone: '01632 960001',
      email: 'office@northgate.example.com',
      address: {
        addressLine1: '45 East Hague Extension',
        addressLine2: 'Floor 2',
        townOrCity: 'Bern',
        county: 'Bern',
        postcode: '30056',
        countryCode: 'CH'
      }
    })
  })

  it('Should forget which record the copy was picked from, so the picker no longer pre-selects it', async () => {
    const result = await driveHandler(post, {
      seed: {
        ...seed,
        [party.id]: { ...STORED, pickedFromId: 'tech-imports-ltd' }
      },
      payload: FORM
    })

    expect(result.after[party.id]).not.toHaveProperty('pickedFromId')
  })

  it('Should change only this notification, never the address book', async () => {
    addressBookRefusingAddresses()

    const result = await driveHandler(post, { seed, payload: FORM })

    expect(result.after[party.id].name).toBe(FORM.name)
    expect(addressBookRequestUrls()).toEqual([])
  })

  it('Should re-render with the address-book error messages and save nothing', async () => {
    const result = await driveHandler(post, {
      seed,
      payload: { ...FORM, postcode: '', email: 'not-an-email' }
    })

    expect(result.response.statusCode).toBe(HTTP_STATUS_BAD_REQUEST)
    expect(result.view.context.errors).toEqual({
      postcode: 'Enter a postcode',
      email: 'Enter an email address in the correct format'
    })
    expect(result.view.context.errorSummary.errorList).toEqual([
      { text: 'Enter a postcode', href: '#postcode' },
      {
        text: 'Enter an email address in the correct format',
        href: '#email'
      }
    ])
    expect(result.view.context.values.postcode).toBe('')
    expect(result.after[party.id]).toEqual(STORED)
    expectNoRefusalLogged(result.logger)
  })

  it('Should leave the copy unchanged on Cancel and return to the picker', async () => {
    const result = await driveHandler(post, {
      seed,
      payload: { ...FORM, cancel: 'true' }
    })

    expect(result.response).toEqual({
      redirect: pagePath(result.journeyId, party.slug)
    })
    expect(result.after[party.id]).toEqual(STORED)
  })
})

describe('Edit address details — where the trader returns to', () => {
  useStubbedHighRiskPlantsJourney()
  resetMocksAndConfigAfterTests()

  const consignor = partyOf('consignor')
  const get = handlerFor('GET', consignor)
  const post = handlerFor('POST', consignor)
  const seed = { ...PLANTS_NOTIFICATION_OWING_EVERY_PARTY, consignor: STORED }

  it('Should point Back at the page named in the return parameter', async () => {
    const result = await driveHandler(get, {
      seed,
      query: { return: REVIEW_SLUG }
    })

    expect(result.view.context.backLink).toBe(
      pagePath(result.journeyId, REVIEW_SLUG)
    )
  })

  it('Should carry the trail on the way back to the picker', async () => {
    const result = await driveHandler(post, {
      seed,
      payload: FORM,
      query: { return: consignor.slug, ...reviewChangeLinkQuery() }
    })

    expect(result.response).toEqual({
      redirect: `${pagePath(result.journeyId, consignor.slug)}?from=${CYA_SLUG}`
    })
  })

  it('Should ignore a return parameter that is not one of its own pages', async () => {
    const result = await driveHandler(post, {
      seed,
      payload: FORM,
      query: { return: 'https://example.com/elsewhere' }
    })

    expect(result.response).toEqual({
      redirect: pagePath(result.journeyId, consignor.slug)
    })
  })

  it('Should send a potato notification, which has no consignor, back to the picker', async () => {
    const result = await driveHandler(get, {
      seed: { commodityType: 'potatoes', consignor: STORED }
    })

    expect(result.response).toEqual({
      redirect: pagePath(result.journeyId, consignor.slug)
    })
  })

  it('Should accept a country the address book allows outside the SPS origin block', async () => {
    addressBookRefusingAddresses()

    const result = await driveHandler(post, {
      seed,
      payload: { ...FORM, countryCode: 'US' }
    })

    expect(result.response).toEqual({
      redirect: pagePath(result.journeyId, consignor.slug)
    })
    expect(result.after.consignor.address.countryCode).toBe('US')
  })

  it('Should offer the address-book country list on the form', async () => {
    addressBookRefusingAddresses()

    const result = await driveHandler(get, { seed })

    expect(result.view.context.countryItems).toContainEqual({
      value: 'US',
      text: 'United States'
    })
  })

  it('Should re-render the form and log the save fallback once when saving fails', async () => {
<<<<<<< HEAD
    const failure = unavailableBackendError('save answers')
=======
    const failure = loggedBackendRefusal('save answers')
>>>>>>> upstream/main

    const result = await driveHandler(post, {
      seed,
      payload: FORM,
      saveFailure: failure
    })

    expect(result.response.statusCode).toBe(HTTP_STATUS_INTERNAL_SERVER_ERROR)
    expect(result.view.context.recoverableError).toBe(true)
    expect(result.after.consignor).toEqual(STORED)
    expectOneSaveFallbackLogged(result.logger, {
<<<<<<< HEAD
      journeyId: result.journeyId,
      err: failure
=======
      journeyId: result.journeyId
>>>>>>> upstream/main
    })
  })
})
