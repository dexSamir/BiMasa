import {allKelimeQuestions as kelimeQuestions} from '../../../packages/game-kelime/src/curated';
import type {KelimeView} from '../../../packages/shared/src/index';
import type {RarityStatistics} from '../../../packages/game-kelime/src/rarity';

const questions=new Map(kelimeQuestions.map(q=>[q.id,q]));
/** Recoverable analytics only. No network I/O, no per-guess writes, no player IDs. */
export class KelimeTelemetry {
  private pending:RarityStatistics={};
  record(before:KelimeView,after:KelimeView) {
    if(!before.party)return;
    const reveal=after.party?.lastAnswer;
    const accepted=reveal&&reveal!==before.party.lastAnswer&&reveal.id!==before.party.lastAnswer?.id;
    const skipped=after.move?.action==='kelime.skip';
    if(!accepted&&!skipped)return;
    const used=new Set(before.used.map(a=>a.id));
    for(const answer of questions.get(before.question.id)?.answers??[]) {
      if(used.has(answer.id))continue;
      const counts=this.pending[answer.id]??={selected:0,opportunities:0};
      counts.opportunities++;if(accepted&&answer.id===reveal.id)counts.selected++;
    }
  }
  flush(target:RarityStatistics) {
    const pending=this.pending;this.pending={};
    for(const [id,counts] of Object.entries(pending)) {
      const current=target[id]??={selected:0,opportunities:0};
      current.selected+=counts.selected;current.opportunities+=counts.opportunities;
    }
    return Object.keys(pending).length>0;
  }
}
