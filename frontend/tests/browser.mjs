import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const baseURL = process.env.LANGBRIDGE_TEST_URL || 'http://localhost:3000'
const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({executablePath})
const context = await browser.newContext({baseURL, viewport:{width:1440,height:1050}})
const page = await context.newPage()
const errors = []
page.on('pageerror', error => errors.push(error.message))
const buttons = name => page.getByRole('button',{name,exact:true})
const links = name => page.getByRole('navigation').getByRole('link',{name,exact:true})

async function review() {
  await buttons('Review transcript').click()
  await buttons('Confirm and send').waitFor()
}
async function sendConfirmed() {
  await buttons('Confirm and send').click()
  await buttons('Review transcript').waitFor()
  assert.equal(await page.locator('#transcript').inputValue(), '')
}
async function sample(name) { await buttons(name).click(); await review(); await sendConfirmed() }
async function type(copy) { await page.locator('#transcript').fill(copy); await review(); await sendConfirmed() }

try {
  await page.goto('/')
  await page.getByRole('heading',{name:'Learn in your own words.'}).waitFor()
  assert.equal(await page.locator('.hero-visual img').evaluate(image => image.naturalWidth > 0), true)
  const capture = process.env.CAPTURE_SCREENSHOTS === '1'
  if (capture) {
    await mkdir('test-results',{recursive:true})
    await page.screenshot({path:'test-results/home.png'})
  }
  await links('Learn').click()
  await buttons('Review transcript').click()
  assert.match(await page.getByRole('alert').innerText(), /dictate an answer/)
  const transcript = page.locator('#transcript')
  await transcript.focus()
  await page.keyboard.insertText('Newton’s third law எனக்கு புரியல, தமிழ்ல explain பண்ணுங்க.')
  await transcript.press('Control+Enter')
  await buttons('Confirm and send').waitFor()
  assert.equal(await page.getByRole('log').locator('.turn').count(), 0)
  await sendConfirmed()
  assert.match(await page.getByRole('log').innerText(), /எதிர்திசையில் சமமான/)
  await sample('Partial answer')
  assert.match(await page.locator('.side-scores .concept strong').innerText(), /25/)
  assert.match(await page.locator('.side-scores .english').innerText(), /not assessed yet/)
  await type('The wall applies a four in the opposite direction.')
  await buttons('Use suggested correction').click()
  assert.match(await transcript.inputValue(), /force/)
  await review()
  await buttons('Edit transcript').click()
  assert.equal(await transcript.getAttribute('readonly'), null)
  await sample('Improved answer')
  assert.match(await page.locator('.side-scores .concept strong').innerText(), /50/)
  await page.getByRole('heading',{name:'English model answer'}).last().waitFor()
  await sample('English answer')
  assert.match(await page.locator('.side-scores .concept strong').innerText(), /100/)
  assert.match(await page.locator('.side-scores .english strong').innerText(), /100/)
  if (capture) await page.screenshot({path:'test-results/learning.png'})
  await links('Progress').click()
  await page.getByRole('heading',{name:'My progress'}).waitFor()
  await page.getByRole('cell',{name:'100%',exact:true}).last().waitFor()
  await page.reload()
  await page.getByRole('cell',{name:'100%',exact:true}).last().waitFor()
  await links('Learn').click()
  await buttons('Confirm and send').waitFor({state:'hidden'})
  await page.locator('#topic').selectOption('second-law')
  await page.locator('#language').selectOption('hi')
  await type('न्यूटन का दूसरा नियम समझाइए।')
  assert.match(await page.getByRole('log').locator('.turn').last().innerText(), /त्वरण/)
  await type('Explain in English.')
  assert.match(await page.getByRole('log').locator('.turn').last().innerText(), /acceleration/)
  await type('Explain photosynthesis.')
  assert.match(await page.getByRole('log').locator('.turn').last().innerText(), /covers Class 11 Laws of Motion/)
  await page.getByRole('button',{name:'Play explanation',exact:true}).click()
  if (!await page.evaluate(() => speechSynthesis.getVoices().some(voice => voice.lang.startsWith('en')))) {
    assert.match(await page.locator('.audio-status').innerText(), /No audio voice/)
  }

  await page.setViewportSize({width:390,height:844})
  for (const section of ['Home','Learn','Progress','Voice Setup']) {
    await links(section).click()
    await page.locator('h1').waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, section)
  }
  await buttons('Android').click()
  await page.getByText(/Flow Bubble and tap Done/).waitFor()
  await page.getByLabel('Dictation test').fill('The forces act on separate objects.')
  await buttons('Check text').click()
  assert.match(await page.getByRole('status').last().innerText(), /Check the wording/)
  await links('Learn').click()
  await buttons('Tamil question').click()
  await context.setOffline(true)
  await review()
  assert.equal(await buttons('Confirm and send').isDisabled(), true)
  assert.match(await page.locator('#transcript').inputValue(), /Newton/)
  await context.setOffline(false)
  await page.route('**/api/learn', route => route.abort())
  await buttons('Confirm and send').click()
  await buttons('Retry submission').waitFor()
  assert.match(await page.locator('#transcript').inputValue(), /Newton/)
  await page.unroute('**/api/learn')
  await buttons('Retry submission').click()
  await buttons('Review transcript').waitFor()
  assert.equal(await page.locator('#transcript').inputValue(), '')
  await links('Progress').click()
  await buttons('Clear progress').click()
  await buttons('Cancel').click()
  assert.equal(await buttons('Clear progress').isVisible(), true)
  await buttons('Clear progress').click()
  await buttons('Confirm deletion').click()
  await page.getByText('No learning activity yet.').waitFor()
  assert.deepEqual(errors, [])
  console.log('Browser workflow passed: native text insertion, transcript review, 25→50→100 rubric, separate English score, language changes, audio fallback, narrow layout, saved progress, offline retry, and confirmed deletion.')
} finally {
  await browser.close()
}
