// Compare the full annual quotes in one currency. Prices and volume stay in this page.
(() => {
  const section = document.querySelector('[data-billing-comparison]')
  if (!section) return
  const find = id => section.querySelector('#' + id)
  const inputs = ['one-user-price', 'two-user-price', 'monthly-invoices'].map(find)
  const currency = find('quote-currency')
  const output = find('quote-result')
  const quote = find('quote-change')

  function compare() {
    const invalid = inputs.find(input => !input.validity.valid || input.value === '')
    if (invalid) {
      output.textContent = invalid === inputs[2]
        ? 'Enter a whole number of invoices from 1 to 100,000.'
        : 'Enter both yearly prices from 0 to 1,000,000, with up to two decimals.'
      return
    }
    const [solo, team, count] = inputs.map(input => input.valueAsNumber)
    const format = new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.value })
    const cents = Math.round(team * 100) - Math.round(solo * 100)
    const difference = cents === 0
      ? 'The yearly prices are equal.'
      : 'Two users cost ' + format.format(Math.abs(cents) / 100) + (cents > 0 ? ' more' : ' less') + ' per year.'
    const perInvoice = cost => cost > 0 && cost / (count * 12) < 0.01
      ? 'under ' + format.format(0.01) : format.format(cost / (count * 12))
    output.textContent = difference + ' At ' + (count * 12).toLocaleString('en-US') +
      ' invoices a year, each costs ' + perInvoice(solo) + ' for one user or ' + perInvoice(team) + ' for two.'
  }
  inputs.forEach(input => input.addEventListener('input', compare))
  currency.addEventListener('change', () => {
    // An exchange rate cannot be inferred from the currency selector.
    inputs[0].value = ''
    inputs[1].value = ''
    quote.textContent = 'Enter both quotes in ' + currency.value + '. No currency conversion is applied.'
    compare()
  })
  find('use-example').addEventListener('click', () => {
    currency.value = 'USD'
    inputs.forEach(input => { input.value = input.defaultValue })
    quote.textContent = quote.dataset.example
    compare()
  })
  compare()
  section.hidden = false
})()
