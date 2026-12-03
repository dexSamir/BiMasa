import {memeCatalog} from '../packages/game-goygoy/src/content'
import {createGoygoy} from '../packages/game-goygoy/src'

export const goygoyFixture = createGoygoy((deck = 'mixed') =>
  memeCatalog.filter(card => deck === 'mixed' || card.pack === deck).map(card => card.id),
)
