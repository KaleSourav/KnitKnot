// Run against the local storefront with node scripts/check-bouquet.mjs.
// Read live prices, but intercept all Storefront mutations before transmission.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
});
try {
  for (const [width, height] of [[1360, 844], [320, 568], [390, 844], [844, 390]]) {
    const page = await browser.newPage();
    const mobile = width < 1024;
    await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('knotsnco_welcome10_popup', JSON.stringify({ status: 'dismissed', ts: Date.now() }));
    });
    await page.setRequestInterception(true);
    const mutations = [];
    page.on('request', request => {
      const body = request.postData();
      if (body && request.url().includes('graphql') && body.includes('mutation ')) {
        mutations.push(JSON.parse(body));
        return request.respond({ status: 200, contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ data: { cartCreate: { cart: null, userErrors: [{ message: 'Test interception' }] } } }),
        });
      }
      return request.continue();
    });
    const track = mobile ? 'mobile-flower-shelf-track' : 'flower-shelf-track';
    const shelf = '[data-testid="' + track + '"]';
    const canvas = '[data-testid="bouquet-canvas"]';
    const priceResponse = page.waitForResponse(res => res.request().postData()?.includes('query BouquetPrices'));
    await page.goto('http://127.0.0.1:3000/#/build-your-bouquet', { waitUntil: 'domcontentloaded' });
    const { data } = await (await priceResponse).json();
    const priceOf = id => Number(data.nodes.find(node => node?.id.endsWith('/' + id)).price.amount);
    await page.waitForSelector(shelf + ' article', { visible: true });
    await page.waitForFunction(sel => !document.querySelector(sel).innerText.includes('Checking'), {}, shelf);
    assert.equal(await page.$$eval(shelf + ' article', cards => cards.length), 12);
    // Mobile must hit the visible control, including after scrolling an overlay.
    const tap = async label => {
      const point = await page.evaluate(label => {
        const button = [...document.querySelectorAll('button')].find(b =>
          b.offsetWidth && (b.getAttribute('aria-label') === label || b.innerText.startsWith(label)));
        if (!button) throw Error('Missing button ' + label);
        button.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        const rect = button.getBoundingClientRect();
        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        if (!button.contains(document.elementFromPoint(x, y))) throw Error('Blocked button ' + label);
        return { x, y };
      }, label);
      await page.touchscreen.tap(point.x, point.y);
    };
    const click = mobile ? tap : async label => page.evaluate(label => {
      const button = [...document.querySelectorAll('button')].find(b =>
        b.offsetWidth && (b.getAttribute('aria-label') === label || b.innerText.startsWith(label)));
      if (!button) throw Error('Missing button ' + label);
      button.click();
    }, label);
    const visibleCount = () => page.$$eval(canvas, nodes => nodes.find(n => n.offsetWidth).dataset.stemCount);
    const options = await page.$$eval(shelf + ' article', async cards => {
      const images = new Set();
      let priced = 0;
      for (const card of cards) {
        const swatches = [...card.querySelectorAll('[aria-pressed]')];
        for (const button of swatches.length ? swatches : [null]) {
          button?.click();
          await new Promise(requestAnimationFrame);
          const img = card.querySelector('img');
          await img.decode();
          if (img.naturalWidth !== 480 || img.naturalHeight !== 720) throw Error(img.src);
          if (button && button.getAttribute('aria-pressed') !== 'true') throw Error(button.title);
          images.add(img.src);
          if (card.innerText.includes('₹')) priced++;
        }
        swatches[0]?.click();
      }
      return { count: images.size, priced };
    });
    assert.equal(options.count, 28);
    assert.equal(options.priced, data.nodes.length);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await click('View All');
    assert.equal(await page.$$eval('[role="dialog"] article', cards => cards.length), 12);
    await click('Close all designs view');
    await page.type('input[type="search"]', 'lotus');
    assert.equal(await page.$$eval(shelf + ' article', cards => cards.length), 0);
    await click('Clear search');
    await click('Add one Spider-Man Tulip');
    await click('SEND MY BOUQUET');
    await page.waitForFunction(() => [...document.querySelectorAll('[role="alert"]')].some(el => el.offsetWidth && el.innerText.includes("preview only")));
    assert.equal(mutations.length, 0);
    await click('Remove one Spider-Man Tulip');
    await click('Add one Rose (Off White)');
    await click('Add one Rose (Off White)');
    await click('Add one Sunflower');
    assert.equal(await visibleCount(), '3');
    await click('Remove one Rose (Off White)');
    assert.equal(await visibleCount(), '2');
    await page.waitForFunction(sel => [...document.querySelectorAll(sel)].find(n => n.offsetWidth)
      .querySelectorAll('img[src^="/bouquet-blooms/"]').length === 2, {}, canvas);
    const ids = ['44933492834367', '44407731060799'];
    const total = '₹' + (priceOf(ids[0]) + priceOf(ids[1])).toLocaleString('en-IN');
    for (const [tab, action] of [['Wrap', 'Select '], ['Ribbon', 'Tie ']]) {
      await click(tab);
      const controls = await page.evaluate(async action => {
        const choices = [...document.querySelectorAll('button[aria-pressed]')].filter(b =>
          b.offsetWidth && b.getAttribute('aria-label')?.startsWith(action));
        for (const choice of choices) {
          choice.click();
          await new Promise(requestAnimationFrame);
          if (choice.getAttribute('aria-pressed') !== 'true') throw Error(choice.innerText);
          await choice.querySelector('img').decode();
        }
        return choices.length;
      }, action);
      assert.equal(controls, 6);
    }
    await click('Tie Burgundy Ribbon');
    if (mobile) {
      await tap('View itemized receipt');
      await tap('Close receipt');
      await tap('Note Card');
      await tap('Write a Note');
      await tap('Close note editor');
      await tap('Write a Note');
      await page.type('#bouquet-typed-note', 'Made for you');
      await tap('Add This Note');
    }
    await click('SEND MY BOUQUET');
    const amount = '[role="dialog"] [data-testid="receipt-grand-total"]';
    await page.waitForSelector(amount, { visible: true });
    assert.equal(await page.$eval(amount, el => el.innerText), total);
    await click('Add to Cart');
    await page.waitForSelector('[role="dialog"] ::-p-text(Test interception)');
    assert.equal(mutations.length, 1);
    const lines = mutations[0].variables.lines;
    assert.deepEqual(lines.map(l => [l.merchandiseId, l.quantity]), ids.map(id => ['gid://shopify/ProductVariant/' + id, 1]));
    assert.ok(lines.every(l => l.attributes.some(a => a.key === 'Wrapping Paper' && a.value === 'Floral Printed Wrap')));
    assert.ok(lines.every(l => l.attributes.some(a => a.key === 'Ribbon' && a.value === 'Burgundy Ribbon')));
    if (mobile) assert.ok(lines.every(l => l.attributes.some(a => a.key === 'Personal Note' && a.value === 'Made for you')));
    console.log(width, options, total, 'cart lines verified');
    await page.close();
  }
} finally {
  await browser.close();
}
