import { expect, test } from '@playwright/test'

import {
  amendFromCard,
  expectNoSeriousOrCriticalViolations,
  openDeleteConfirmation,
  rowFor,
  startNotification,
  startNotificationAtOverview,
  submitPotatoNotification
} from '../../../../../../../../../fit/high-risk-plants-journey.js'
import {
  BASE,
  journeyIdFromPage
} from '../../../../../../../../../fit/set-base.js'
import { signIn } from '../../../../../../../../../fit/sign-in.js'
import { copy as commodityTypeCopy } from '../commodity-type/copy/copy.en.js'
import { copy as sharedCopy } from '../../../../../../shared/copy.en.js'
import { copy } from './copy/copy.en.js'

const NOT_APPLICABLE = copy.notApplicable

test.describe('delete-notification feature', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
    const reference = await startNotificationAtOverview(page)
    await openDeleteConfirmation(page, reference)
  })

  test('shows the summary rows, the sentence, the warning and the controls to confirm or go back', async ({
    page
  }) => {
    const reference = journeyIdFromPage(page)
    const viewUrl = `${BASE}/notifications/${reference}/notification-view`

    await expect(page.getByRole('heading', { name: copy.title })).toBeVisible()
    await expect(
      rowFor(page, copy.referenceNumberLabel).getByText(reference)
    ).toBeVisible()
    await expect(
      rowFor(page, copy.commodityLabel).getByText(NOT_APPLICABLE)
    ).toBeVisible()
    await expect(
      rowFor(page, copy.numberLabel).getByText(NOT_APPLICABLE)
    ).toBeVisible()
    await expect(
      rowFor(page, copy.originLabel).getByText(NOT_APPLICABLE)
    ).toBeVisible()
    await expect(page.getByText(copy.question)).toBeVisible()
    await expect(page.getByText(copy.warning)).toBeVisible()
    await expect(
      page.getByRole('button', { name: copy.confirmButton })
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: copy.confirmButton })
    ).toHaveClass(/govuk-button--warning/)
    await expect(page.getByRole('link', { name: copy.noLink })).toHaveAttribute(
      'href',
      viewUrl
    )
    await expect(
      page.getByRole('link', { name: sharedCopy.layout.back, exact: true })
    ).toHaveAttribute('href', viewUrl)
  })

  test('the content column holds the heading, the summary list, the sentence, the warning and the button group, with nothing above the heading', async ({
    page
  }) => {
    const contentColumn = page.locator('.govuk-grid-column-two-thirds')
    const heading = page.getByRole('heading', { name: copy.title, level: 1 })
    const children = contentColumn.locator('> *')

    await expect(heading.locator('xpath=preceding-sibling::*')).toHaveCount(0)
    await expect(children).toHaveCount(5)
    await expect(children.nth(1)).toHaveClass(/govuk-summary-list/)
    await expect(children.nth(2)).toHaveText(copy.question)
    await expect(children.nth(3)).toHaveText(copy.warning)
    await expect(children.nth(4)).toHaveJSProperty('tagName', 'FORM')
    await expect(children.nth(4).locator('.govuk-button-group')).toHaveCount(1)
  })

  test('No, cancel returns to the notification view and keeps the notification', async ({
    page
  }) => {
    const reference = journeyIdFromPage(page)

    await page.getByRole('link', { name: copy.noLink }).click()

    await expect(page).toHaveURL(
      `${BASE}/notifications/${reference}/notification-view`
    )
    await expect(
      page.getByRole('heading', { name: reference, exact: true })
    ).toBeVisible()
  })

  test('confirmation removes the notification and shows the success banner', async ({
    page
  }) => {
    const reference = journeyIdFromPage(page)

    await page.getByRole('button', { name: copy.confirmButton }).click()

    await expect(page).toHaveURL(`${BASE}?deleted=1`)
    await expect(
      page.getByText(sharedCopy.notificationActions.delete.successTitle)
    ).toBeVisible()
    await expect(
      page.getByText(sharedCopy.notificationActions.delete.successBody)
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: reference, exact: true })
    ).toHaveCount(0)
  })

  test('has no serious or critical axe violations on the confirmation page or after confirming', async ({
    page
  }) => {
    await expectNoSeriousOrCriticalViolations(
      page,
      'Delete notification confirmation'
    )

    await page.getByRole('button', { name: copy.confirmButton }).click()
    await expect(page).toHaveURL(`${BASE}?deleted=1`)

    await expectNoSeriousOrCriticalViolations(
      page,
      'Dashboard after confirming a deletion'
    )
  })
})

test.describe('delete-notification feature (draft with no answer entered)', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
    const reference = await startNotification(page)
    await openDeleteConfirmation(page, reference)
  })

  test('shows "Not applicable" in every row but the reference, and its Back link and No, cancel link both land on the commodity-type question, leaving the notification there', async ({
    page
  }) => {
    const reference = journeyIdFromPage(page)
    const viewUrl = `${BASE}/notifications/${reference}/notification-view`
    const commodityTypeUrl = `${BASE}/notifications/${reference}/commodity-type`

    await expect(
      rowFor(page, copy.commodityLabel).getByText(NOT_APPLICABLE)
    ).toBeVisible()
    await expect(
      rowFor(page, copy.numberLabel).getByText(NOT_APPLICABLE)
    ).toBeVisible()
    await expect(
      rowFor(page, copy.originLabel).getByText(NOT_APPLICABLE)
    ).toBeVisible()
    await expect(page.getByRole('link', { name: copy.noLink })).toHaveAttribute(
      'href',
      viewUrl
    )
    await expect(
      page.getByRole('link', { name: sharedCopy.layout.back, exact: true })
    ).toHaveAttribute('href', viewUrl)

    await page.getByRole('link', { name: copy.noLink }).click()

    await expect(page).toHaveURL(commodityTypeUrl)
    await expect(
      page.getByRole('heading', { name: commodityTypeCopy.title })
    ).toBeVisible()
    await openDeleteConfirmation(page, reference)
    await expect(page.getByRole('heading', { name: copy.title })).toBeVisible()

    await page
      .getByRole('link', { name: sharedCopy.layout.back, exact: true })
      .click()

    await expect(page).toHaveURL(commodityTypeUrl)
    await expect(
      page.getByRole('heading', { name: commodityTypeCopy.title })
    ).toBeVisible()
  })
})

test.describe('delete-notification feature (submitted)', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
    const reference = await submitPotatoNotification(page)
    await openDeleteConfirmation(page, reference)
  })

  test('shows the submitted notification’s commodity category, quantity and country of origin', async ({
    page
  }) => {
    await expect(
      rowFor(page, copy.commodityLabel).getByText('Seed potatoes')
    ).toBeVisible()
    await expect(rowFor(page, copy.numberLabel).getByText('250')).toBeVisible()
    await expect(
      rowFor(page, copy.originLabel).getByText('France')
    ).toBeVisible()
  })

  test('confirmation removes a submitted notification', async ({ page }) => {
    await page.getByRole('button', { name: copy.confirmButton }).click()

    await expect(page).toHaveURL(`${BASE}?deleted=1`)
    await expect(
      page.getByText(sharedCopy.notificationActions.delete.successTitle)
    ).toBeVisible()
  })
})

test.describe('delete-notification feature (amending)', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
    const reference = await submitPotatoNotification(page)
    await amendFromCard(page, reference)
    await openDeleteConfirmation(page, reference)
  })

  test('shows no status tag, reference or Cancel amend control above the heading and still offers the confirm button, which removes the notification', async ({
    page
  }) => {
    const reference = journeyIdFromPage(page)
    const heading = page.getByRole('heading', { name: copy.title, level: 1 })

    await expect(heading.locator('xpath=preceding-sibling::*')).toHaveCount(0)

    await page.getByRole('button', { name: copy.confirmButton }).click()

    await expect(page).toHaveURL(`${BASE}?deleted=1`)
    await expect(
      page.getByRole('heading', { name: reference, exact: true })
    ).toHaveCount(0)
  })
})
