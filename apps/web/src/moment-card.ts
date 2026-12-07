/** Text-only fallback keeps restricted meme imagery out of exported cards. */
export function downloadTextCard({heading,prompt,caption,filename}:{heading:string;prompt:string;caption:string;filename:string}) {
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=900;
  const context=canvas.getContext('2d');if(!context)return;
  context.fillStyle='#132d23';context.fillRect(0,0,1080,900);
  context.fillStyle='#c8df9f';context.font='bold 30px sans-serif';context.fillText(heading,70,100);
  function lines(text:string,y:number,font:string,color:string) {
    context!.font=font;context!.fillStyle=color;
    let line='';
    for(const word of text.split(/\s+/)) {
      if(context!.measureText(`${line} ${word}`).width>930&&line){context!.fillText(line,70,y);line=word;y+=55;}
      else line=line?`${line} ${word}`:word;
    }
    context!.fillText(line,70,y);return y+80;
  }
  const y=lines(prompt,215,'36px sans-serif','#faf6e9');
  lines(caption,y,'bold 42px sans-serif','#faf6e9');
  context.fillStyle='#c8df9f';context.font='26px sans-serif';context.fillText('Oyun bahane, sohbet şahane.',70,820);
  canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
export function downloadMomentCard(prompt:string,caption:string) {
  downloadTextCard({heading:'BiMasa · Goygoy · Masanın Anı',prompt,caption,filename:'bimasa-masanin-ani.png'});
}
