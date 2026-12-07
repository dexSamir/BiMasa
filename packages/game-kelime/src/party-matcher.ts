import type {KelimeQuestion} from './catalog';
import {normalizeAnswer} from './normalize';

type Answer = KelimeQuestion['answers'][number];
// Party-only leniency. Klasik and persisted answer IDs retain their exact matcher.
const key = (text:string) => normalizeAnswer(text).replace(/[’'‘.,!?()\-–—]/g,'').replace(/\s/g,'');
function oneEdit(a:string,b:string):boolean {
  if(Math.abs(a.length-b.length)>1) return false;
  if(a.length===b.length) {
    const differences=[...a].flatMap((letter,i)=>letter===b[i]?[]:[i]);
    return differences.length===1 || differences.length===2 && differences[1]===differences[0]!+1 && a[differences[0]!]===b[differences[1]!] && a[differences[1]!]===b[differences[0]!];
  }
  const [short,long]=a.length<b.length?[a,b]:[b,a];
  let i=0,j=0;
  while(i<short.length && j<long.length) {if(short[i]===long[j]) i++;j++;if(j-i>1)return false;}
  return true;
}
export function partyMatcher(question:KelimeQuestion) {
  const exact = new Map(question.answers.flatMap(answer => [answer.text,...answer.aliases].map(text => [normalizeAnswer(text),answer] as const)));
  const folded = new Map<string,Answer|null>();
  const add=(text:string,answer:Answer)=>{
    const k=key(text),existing=folded.get(k);
    folded.set(k,existing===undefined || existing?.id===answer.id ? answer : null);
  };
  for(const answer of question.answers) for(const text of [answer.text,...answer.aliases]) {
    add(text,answer);
    // Accept the plural of an existing complete answer, never a guessed stem.
    add(`${text}lar`,answer);add(`${text}ler`,answer);
  }
  return (text:string):Answer|undefined => {
    const normalized=normalizeAnswer(text);
    const direct=exact.get(normalized);if(direct)return direct;
    const k=key(text),matched=folded.get(k);if(matched)return matched;
    if(folded.has(k) || k.length<6 || /[^a-z]/.test(k))return undefined;
    const candidates=new Map<string,Answer>();
    for(const [candidate,answer] of folded) {
      if(answer && candidate.length>=6 && /^[a-z]+$/.test(candidate) && oneEdit(k,candidate)) candidates.set(answer.id,answer);
      if(candidates.size>1)return undefined;
    }
    return candidates.values().next().value;
  };
}
