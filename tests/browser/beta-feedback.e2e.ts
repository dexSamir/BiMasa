import { expect, test } from '@playwright/test'
import { addRenkPlayer } from './helpers'

test('beta feedback keeps the draft after a failed send and acknowledges only a successful retry', async ({browser, baseURL}) => {
  const {page, context, wire} = await addRenkPlayer(browser, baseURL!, 'Feedback Fixture')
  try {
    await page.route('**/api/config', async route => {
      const response = await route.fetch()
      await route.fulfill({response, json:{...await response.json(), beta:{feedback:true}}})
    })
    const submissions: unknown[] = []
    await page.route('**/api/beta/feedback', async route => {
      submissions.push(route.request().postDataJSON())
      if (submissions.length === 1) await route.fulfill({status:503, json:{error:'storage_unavailable'}})
      else await route.fulfill({json:{ok:true}})
    })
    await page.goto('/')
    await page.getByRole('button',{name:'Beta feedback',exact:true}).click()
    const dialog = page.getByRole('dialog',{name:'Beta feedback'})
    const text = dialog.getByRole('textbox')
    const send = dialog.getByRole('button',{name:'Send',exact:true})
    await text.fill('   short   ')
    await expect(send).toBeDisabled()
    await dialog.getByRole('combobox',{name:'Category'}).selectOption('bug')
    await text.fill('  Synthetic feedback about a button.  ')
    await send.click()
    await expect(dialog.getByRole('alert')).toContainText('Feedback could not be sent')
    await expect(text).toHaveValue('  Synthetic feedback about a button.  ')
    await send.click()
    await expect(dialog.getByRole('status')).toHaveText('Feedback submitted.')
    expect(submissions).toHaveLength(2)
    expect(submissions[0]).toMatchObject({kind:'bug',text:'Synthetic feedback about a button.',requestId:expect.any(String)})
    expect(submissions[1]).toEqual(submissions[0])
  } finally {
    wire.close()
    await context.close()
  }
})
