import { test } from '@fixtures/pages.fixture';
import { TC_01_DATA } from '@data/tc-01-search-to-bag.data';

test('seed', async ({ homePage }) => {
  await homePage.openAndVerifyHomepage(TC_01_DATA.targetUrl);
});
