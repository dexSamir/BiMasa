// Original BiMasa functional test cards. No third-party imagery is used.
export const stagingCards = Array.from({length:104}, (_, index) => {
  const number = index + 1
  return {id:`staging-test-${number}`, asset:`/api/goygoy-test/cards/${number}`,
    caption:{tr:`Test kartı ${number}`, en:`Test card ${number}`}}
})

export function stagingCardSvg(number: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><rect width="320" height="240" fill="#203c30"/><text x="160" y="105" text-anchor="middle" fill="#d2efaf" font-family="sans-serif" font-size="18">BiMasa staging test</text><text x="160" y="165" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="48">${number}</text></svg>`
}
