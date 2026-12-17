// Run against the local storefront with node scripts/check-bouquet.mjs.
// Read live prices, but intercept all Storefront mutations before transmission.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
});
try {
  for (const [width, height] of [[1360, 844], [320, 568], [390, 844], [844, 390]]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', e => console.error(e.message));
    const mobile = width < 1024;
    await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('knotsnco_welcome10_popup', JSON.stringify({ status: 'dismissed', ts: Date.now() }));
    });
    await page.setRequestInterception(true);
    const mutations = [];
    const checkouts = [];
    let mockCart;
    page.on('request', request => {
      const body = request.postData();
      if (body && request.url().includes('graphql') && body.includes('mutation ')) {
        mutations.push(JSON.parse(body));
        const { lines } = mutations.at(-1).variables;
        const edges = lines.map(({ merchandiseId, attributes, quantity }, i) => ({ node: {
          id: 'line' + i, quantity, attributes,
          merchandise: { id: merchandiseId, title: 'Default Title', product: { title: 'Store listing' },
            price: { amount: merchandiseId.endsWith('44296315830335') ? '650' : '250', currencyCode: 'INR' } },
        } }));
        const cart = mockCart = { id: 'mock', checkoutUrl: '', totalQuantity: edges.length,
          cost: { subtotalAmount: { amount: '1150' }, totalAmount: { amount: '1150' } }, lines: { edges } };
        return request.respond({ status: 200, contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ data: { cartCreate: { cart, userErrors: [] } } }),
        });
      }
      if (body && mockCart && request.url().includes('graphql') && body.includes('cart(id:')) {
        return request.respond({ status: 200, contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: { cart: mockCart } }) });
      }
      if (request.url().includes('/api/checkout/')) {
        if (body) checkouts.push(JSON.parse(body));
        return request.respond({ status: 400, contentType: 'application/json', body: '{"error":"Intercepted before payment"}' });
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
    const inspect = () => page.$$eval(shelf + ' article', async cards => {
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
    const options = await inspect();
    assert.deepEqual(options, { count: 26, priced: 22 });
    await click('White-Pink Doll');
    await click('Add one White-Pink Doll');
    assert.equal(await page.$eval(shelf + ' [aria-label="Remove one White-Pink Doll"]', b =>
      b.closest('article').querySelector('p').innerText), '₹1,000');
    await click('Remove one White-Pink Doll');
    await click('Fillers & Decorative Sticks');
    assert.equal(await page.$$eval(shelf + ' article', cards => cards.length), 13);
    assert.deepEqual(await inspect(), { count: 19, priced: 19 });
    await click('Add one Dog');
    await click('All Flowers');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await click('View All');
    assert.equal(await page.$$eval('[role="dialog"] article', cards => cards.length), 12);
    await click('Close all designs view');
    await page.type('input[type="search"]', 'lotus');
    assert.equal(await page.$$eval(shelf + ' article', cards => cards.length), 0);
    await click('Clear search');
    await page.$eval(shelf + ' article[aria-label="Tulip"] button[aria-label="Blue"]', b => b.click());
    await click('Add one Tulip (Blue)');
    await click('SEND MY BOUQUET');
    await page.waitForFunction(() => [...document.querySelectorAll('[role="alert"]')].some(el => el.offsetWidth && el.innerText.includes("preview only")));
    assert.equal(mutations.length, 0);
    await click('Remove one Tulip (Blue)');
    await click('Add one Spider-Man Tulip (Red)');
    await click('Add one Batman Tulip (Black)');
    await click('Add one XL Rose (Red)');
    await click('Add one Rose (Off White)');
    await click('Add one Rose (Off White)');
    await click('Add one Sunflower (Yellow)');
    assert.equal(await visibleCount(), '7');
    await click('Remove one Rose (Off White)');
    assert.equal(await visibleCount(), '6');
    await page.waitForFunction(sel => [...document.querySelectorAll(sel)].find(n => n.offsetWidth)
      .querySelectorAll('img[src^="/bouquet-blooms/"]').length === 6, {}, canvas);
    const ids = ['44296315830335', '44933492834367', '44407731060799'];
    const total = '₹' + (350 + priceOf(ids[1]) + 250 * 4).toLocaleString('en-IN');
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
      if (tab === 'Wrap') await page.waitForSelector(canvas + ' img[src$="printed-open.webp"]');
    }
    await click('Tie Burgundy Ribbon');
    await page.waitForSelector(canvas + ' img[src$="printed.webp"]');
    if (mobile) {
      await tap('View itemized receipt');
      await tap('Close receipt');
    }
    await click('Note Card');
    await click('Write a Note');
    await click('Close note editor');
    await click('Write a Note');
    await page.type('#bouquet-typed-note', 'Made for you');
    const drawing = '[data-testid="handwriting-canvas"]';
    const draw = async (y, rgb) => {
      const { x, top } = await page.$eval(drawing, el => {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, top: r.top };
      });
      if (mobile) {
        await page.touchscreen.touchStart(x - 24, top + y);
        await page.touchscreen.touchMove(x + 24, top + y);
        await page.touchscreen.touchEnd();
      } else {
        await page.mouse.move(x - 24, top + y);
        await page.mouse.down();
        await page.mouse.move(x + 24, top + y, { steps: 5 });
        await page.mouse.up();
      }
      await page.waitForFunction((sel, rgb) => {
        const pixels = document.querySelector(sel).getContext('2d').getImageData(0, 0, 560, 340).data;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] === 255 && rgb.every((v, j) => v === pixels[i + j])) return true;
        }
      }, {}, drawing, rgb);
    };
    for (const [label, rgb, y] of [['Grey / Black', [59,24,32], 25], ['Burgundy Ink', [129,27,43], 49], ['Blue Ink', [43,76,126], 73]]) {
      await click(label);
      assert.equal(await page.$eval('[aria-label="' + label + '"]', el => el.getAttribute('aria-pressed')), 'true');
      assert.equal(await page.$eval('[role="dialog"] p::-p-text(Made for you)', el => getComputedStyle(el).color), 'rgb(' + rgb.join(', ') + ')');
      await draw(y, rgb);
    }
    await click('Undo stroke');
    assert.equal(await page.$eval(drawing, el => {
      const data = el.getContext('2d').getImageData(0, 0, 560, 340).data;
      return data.some((value, i) => i % 4 === 2 && value === 126 && data[i + 1] === 255);
    }), false);
    await click('Clear handwriting');
    assert.equal(await page.$eval(drawing, el => el.getContext('2d').getImageData(0, 0, 560, 340).data.some(Boolean)), false);
    assert.equal(await page.$eval('#bouquet-typed-note', el => el.value), 'Made for you');
    await draw(42, [43,76,126]);
    await click('Add This Note');
    await click('Edit Personal Note');
    assert.equal(await page.$eval('[aria-label="Blue Ink"]', el => el.getAttribute('aria-pressed')), 'true');
    await click('Add This Note');
    await click('SEND MY BOUQUET');
    const amount = '[role="dialog"] [data-testid="receipt-grand-total"]';
    await page.waitForSelector(amount, { visible: true });
    assert.equal(await page.$eval(amount, el => el.innerText), total);
    await click('Add to Cart');
    await page.waitForSelector('[role="dialog"] ::-p-text(Proceed to Checkout)');
    assert.equal(mutations.length, 1);
    const lines = mutations[0].variables.lines;
    assert.deepEqual(lines.map(l => [l.merchandiseId, l.quantity]), ids.map(id => ['gid://shopify/ProductVariant/' + id, 1]));
    assert.ok(lines.every(l => l.attributes.some(a => a.key === 'Wrapping Paper' && a.value === 'Floral Printed Wrap')));
    assert.ok(lines.every(l => l.attributes.some(a => a.key === 'Ribbon' && a.value === 'Burgundy Ribbon')));
    assert.ok(lines.every(l => l.attributes.some(a => a.key === 'Personal Note' && a.value === 'Made for you')));
    assert.ok(lines.every(l => l.attributes.some(a => a.key === 'Note Ink' && a.value === '#2B4C7E')));
    await click('Proceed to Checkout');
    await page.waitForSelector('[aria-label="Remove Dog"]', { visible: true });
    assert.equal(await page.$$eval('[aria-label="Remove Batman Tulip (Black)"]', nodes => nodes.length), 1);
    assert.equal(await page.$$eval('[aria-label="Remove Spider-Man Tulip (Red)"]', nodes => nodes.length), 1);
    if (width === 390) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="header-cart-count"]')].some(n => n.offsetWidth && n.innerText === '6'));
      await click('Open shopping cart with 6 bouquets');
      await page.waitForSelector('[aria-label="Remove Dog"]', { visible: true });
    }
    for (const action of ['Increase', 'Decrease']) {
      const quantity = await page.$eval('[aria-label="Remove Dog"]', (button, action) => {
        const controls = button.parentElement.nextElementSibling;
        controls.querySelector('[aria-label="' + action + ' quantity"]').click();
        return new Promise(resolve => requestAnimationFrame(() => resolve(controls.innerText)));
      }, action);
      assert.ok(quantity.includes(action === 'Increase' ? '2' : '1'));
    }
    await page.waitForFunction(() => document.body.innerText.includes('CHECKOUT •'));
    await click('CHECKOUT •');
    await page.waitForSelector('input[type="email"]', { visible: true });
    if (mobile) await click('Show order summary');
    await page.waitForFunction(total => document.body.innerText.includes(total) && document.body.innerText.includes('Sunflower (Yellow)'), {}, total);
    // The checkout route above is always intercepted. No order or payment is created.
    for (const [field, value] of Object.entries({
      name: 'Test Buyer', email: 'demo@example.invalid', phone: '9999999999',
      city: 'Test City', address1: 'Example test address', zip: '380001',
    })) await page.type('input[name="' + field + '"]', value);
    const captured = page.waitForRequest(request => request.url().endsWith('/api/checkout/create-order'));
    await click('Pay ₹');
    await captured;
    assert.equal(checkouts.length, 1);
    const [{ items, bouquetDrawings }] = checkouts;
    assert.equal(items.length, 6);
    assert.equal(items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0), 1600);
    assert.equal(items.find(item => item.title === 'XL Rose (Red)').unitPrice, 350);
    assert.ok(items.every(item => item.bouquet.some(a => a.key === 'Note Ink' && a.value === '#2B4C7E')));
    assert.equal(Object.keys(bouquetDrawings).length, 1);
    assert.match(Object.values(bouquetDrawings)[0], /^data:image\/png;base64,iVBOR/);
    console.log(width, options, total, 'cart and checkout verified');
    await context.close();
  }
} finally {
  await browser.close();
}
