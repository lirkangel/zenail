export const loadBookMaster = () => import('./BookMasterPage.tsx').then((m) => m.BookMasterPage)
export const loadBookProcedure = () => import('./BookProcedurePage.tsx').then((m) => m.BookProcedurePage)
export const loadBookTime = () => import('./BookTimePage.tsx').then((m) => m.BookTimePage)
export const loadBookConfirm = () => import('./BookConfirmPage.tsx').then((m) => m.BookConfirmPage)
export const loadBookSuccess = () => import('./BookSuccessPage.tsx').then((m) => m.BookSuccessPage)

/** Fetch the later booking steps early, so moving between them does not wait on the network. */
export function preloadBookingSteps() {
  void Promise.allSettled([
    loadBookMaster(),
    loadBookProcedure(),
    loadBookTime(),
    loadBookConfirm(),
    loadBookSuccess(),
  ])
}
