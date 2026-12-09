import {allKelimeQuestions as kelimeQuestions} from '../../../packages/game-kelime/src/curated';
import type {KelimeView} from '../../../packages/shared/src/index';
import type {RarityStatistics} from '../../../packages/game-kelime/src/rarity';

export type KelimeAnswerFeedback=Record<string,{unlisted:number;duplicate:number;jury:number}>;
const questions=new Map(kelimeQuestions.map(q=>[q.id,q]));
/** Recoverable analytics only. No network I/O, no per-guess writes, no player IDs. */
export class KelimeTelemetry {
  private pending:RarityStatistics={};
  private feedback:KelimeAnswerFeedback={};
  reject(question:string,reason:'unlisted'|'duplicate'|'jury') {
    // Authoritative known question IDs bound the map; never retain guesses or player identifiers.
    if(!questions.has(question))return;
    const counts=this.feedback[question]??={unlisted:0,duplicate:0,jury:0};
    counts[reason]++;
  }
  record(before:KelimeView,after:KelimeView) {
    if(!before.party)return;
    if(after.party?.jury&&!before.party.jury)this.reject(before.question.id,'jury');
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
  flush(target:RarityStatistics,feedback:KelimeAnswerFeedback={}) {
    const pending=this.pending;this.pending={};
    for(const [id,counts] of Object.entries(pending)) {
      const current=target[id]??={selected:0,opportunities:0};
      current.selected+=counts.selected;current.opportunities+=counts.opportunities;
    }
    const rejected=this.feedback;this.feedback={};
    for(const [question,counts] of Object.entries(rejected)) {
      const current=feedback[question]??={unlisted:0,duplicate:0,jury:0};
      for(const reason of ['unlisted','duplicate','jury'] as const)current[reason]+=counts[reason];
    }
    return Object.keys(pending).length>0||Object.keys(rejected).length>0;
  }
}
