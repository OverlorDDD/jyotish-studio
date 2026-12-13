/** Offline qualification counts, not production publication rate. */
const DAY=86400000;
export function publisherAgeBucket(row,now){
 if(row.publishedAccuracy!=='published')return 'unverified';
 const age=+now-Date.parse(row.publishedAt);
 if(!Number.isFinite(age))return 'unverified';
 if(age<0)return 'future';
 return age<=DAY?'last24h':age<=7*DAY?'day2to7':'olderThan7d';
}
export function freshnessBreakdown(rows,topics,now){
 const counts=()=>({unique:0,legacyEligible:0,newEligible:0});
 const byAge=Object.fromEntries(['last24h','day2to7','olderThan7d','unverified','future'].map(k=>[k,counts()]));
 const freshByRoutedTopic=Object.fromEntries(topics.map(t=>[t,0]));
 const byPublisher={};
 for(const row of rows){
  const bucket=publisherAgeBucket(row,now),g=byAge[bucket];
  g.unique++;g.legacyEligible+=Number(row.old==='accept');g.newEligible+=Number(row.new==='accept');
  const p=byPublisher[row.sourceKey]??= {raw24h:0,legacyEligible24h:0,newEligible24h:0};
  if(bucket==='last24h'){
   p.raw24h++;p.legacyEligible24h+=Number(row.old==='accept');p.newEligible24h+=Number(row.new==='accept');
   if(row.new==='accept'&&Object.hasOwn(freshByRoutedTopic,row.topic))freshByRoutedTopic[row.topic]++;
  }
 }
 return {byAge,freshByRoutedTopic,byPublisher};
}
