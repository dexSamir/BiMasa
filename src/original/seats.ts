// Clockwise from the local player at the bottom. Separate perimeter rows keep
// avatars and labels clear of the situation card, including on 320px screens.
const layouts: Record<number, readonly (readonly [number,number])[]> = {
  3:[[50,92],[25,8],[75,8]],
  4:[[50,92],[8,50],[50,8],[92,50]],
  5:[[50,92],[8,50],[25,8],[75,8],[92,50]],
  6:[[50,92],[8,50],[18,8],[50,8],[82,8],[92,50]],
  7:[[50,92],[18,92],[8,50],[33,8],[67,8],[92,50],[82,92]],
  8:[[50,92],[18,92],[8,50],[18,8],[50,8],[82,8],[92,50],[82,92]],
}
export function goygoySeat(count: number,index: number) {
  const [x,y] = layouts[count]?.[index] ?? [50,92]
  return {'--goygoy-seat-x':`${x}%`,'--goygoy-seat-y':`${y}%`}
}
