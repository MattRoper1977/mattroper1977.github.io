'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const oldRoute = '/Matt-s-Apps-/ChoreoStudio.html';
const studio = '/Matt-s-Apps-/StageSightlineStudio.html';

// The Apps rename retained an immediate forwarding page. A card for the old
// page would duplicate the new one. Require a real link to the studio as well
// as both expected public files. The studio page is the 27 December Apps #278 review
// (labels, contrast, and timeline keyframes that work with a mouse, a finger and the keyboard).
const pages = [
  [oldRoute, 'd2d2baae5df6303e6477a2c9d0ccdb86cc228c3a04597647f43de93924c93595'],
  [studio, 'bba75cbbdbfab50d8e5e37aa219f0c9c4226ebdf34c8335c513b893d62664d0e'],
];

async function verifyStudioMove(page, origin, destinations) {
  assert(destinations.has(studio), 'Stage & Sightline Studio is missing from discovery');
  for (const [route, expected] of pages) {
    const response = await page.request.get(origin + route, { maxRedirects: 0 });
    assert.equal(response.status(), 200, route);
    const body = await response.body();
    assert.equal(createHash('sha256').update(body).digest('hex'), expected, route + ' changed');
    if (route === oldRoute) {
      const text = body.toString('utf8');
      for (const part of ['<meta http-equiv="refresh" content="0; url=StageSightlineStudio.html">',
                          '<link rel="canonical" href="StageSightlineStudio.html">',
                          '<a href="StageSightlineStudio.html">']) {
        assert(text.includes(part), 'Old studio address must take users to the reviewed replacement');
      }
    }
  }
  return studio;
}

module.exports = { oldRoute, verifyStudioMove };
