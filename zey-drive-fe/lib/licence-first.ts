/**
 * Pages whose content follows the licence category. On phones and tablets the learner picks the category
 * first (`/practice/licence/<key>`), as in the app (ChooseLicenceScreen). Desktop has the menu on the left instead.
 */
const LICENCE_PAGES: Record<string, string> = {
  book: '/practice/book',
  practice: '/practice/revision',
  mock: '/practice/mock-test/start',
}

/** The licence grid that leads to this page, or the page itself when it does not follow the licence. */
export function licenceFirst(href: string): string {
  const key = Object.keys(LICENCE_PAGES).find((k) => LICENCE_PAGES[k] === href)
  return key ? `/practice/licence/${key}` : href
}

/** Where the grid leads after a choice; without a (known) key it was opened from Home. */
export function licencePage(key: string | undefined): string {
  return (key && Object.hasOwn(LICENCE_PAGES, key) && LICENCE_PAGES[key]) || '/practice'
}
