/* Whether the app is still on the page it was opened at: no navigation inside
   it has finished yet. The front page sends a signed-in owner on to the library
   only then, so the owner can still go to the front page from inside the app. */
let first = true;

export const isFirstLoad = () => first;
export const markLoaded = () => {
  first = false;
};
