/**
 * Light or dark, before anything is drawn. The name is the one of TypeDoc, whose pages about the
 * interface belong to the website too and keep the same choice there.
 */
{
  const chosen = localStorage.getItem('tsd-theme')
  if (chosen === 'light' || chosen === 'dark') document.documentElement.dataset.theme = chosen
}
