// Let the on-screen keyboard close before Checkout measures its viewport.
export async function prepareCheckoutViewport() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  const viewport = window.visualViewport;
  if (!viewport) return;
  await new Promise(resolve => {
    let quiet;
    const finish = () => {
      clearTimeout(quiet);
      clearTimeout(limit);
      viewport.removeEventListener('resize', settle);
      viewport.removeEventListener('scroll', settle);
      resolve();
    };
    const settle = () => { clearTimeout(quiet); quiet = setTimeout(finish, 200); };
    const limit = setTimeout(finish, 900);
    viewport.addEventListener('resize', settle);
    viewport.addEventListener('scroll', settle);
    settle();
  });
}
