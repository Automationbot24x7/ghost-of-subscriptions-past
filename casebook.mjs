import {makeDocs} from './documents.mjs';

// Twelve sets of independent source documents. No expected answers in these inputs.
export function casebook(){
  const all=[];
  const add=(title,first,edit)=>{
    const next=structuredClone(first);
    next.credits.asOf='2027-02-28';
    edit(next);
    all.push({title,files:[first,next]});
  };
  const single=(code,id,end,value,when='2027-02-02')=>makeDocs(code,'2027-02-10',
    [[id,end,'C-23']],[['T-10',id,when,value,'R-10']]);
  const credit=(d,id,value,refundOf='T-10',plan=d.services.rows[0].id)=>
    d.credits.rows.push({id,cents:value,date:'2027-02-20',refundOf,plan});
  const jan='2027-01-31';
  add('Three split credits',single('B-1','loom',jan,3299),d=>{
    credit(d,'F-1',1630);credit(d,'F-2',1000);credit(d,'F-3',669);
  });
  add('One cent left',single('B-2','sail',jan,865),d=>credit(d,'F-7',864));
  add('Last covered day',single('B-3','atlas','2027-02-02',1450),d=>credit(d,'F-6',300));
  add('Changed debit ID',single('B-4','post',jan,3000),d=>d.charges.rows[0].id='T-19');
  add('Repeated receipt',single('B-5','light',jan,550),d=>d.charges.rows.push({...d.charges.rows[0],id:'T-11'}));
  add('Same name, separate plans',makeDocs('B-6','2027-02-10',[['press',jan,'N-38'],['press2']],
    [['T-10','press','2027-02-02',1805,'R-10'],['T-11','press2','2027-02-02',1805,'R-11']]),
    d=>credit(d,'F-8',1805,'T-11','press2'));
  add('Receipt amount differs',single('B-7','radio',jan,2100),d=>d.receipts.rows[0].cents++);
  add('Credit exceeds debit',single('B-8','atlas',jan,900),d=>credit(d,'F-9',901));
  add('Late cancellation proof',makeDocs('B-9','2027-02-10',[['loom']],
    [['T-5','loom','2027-02-04',1921,'R-3']]),d=>Object.assign(d.services.rows[0],{end:jan,confirmation:'L-91'}));
  add('Same day, two receipts',single('B-10','light',jan,1150),d=>{
    d.charges.rows.push({...d.charges.rows[0],id:'T-11',receipt:'R-11'});
    d.receipts.rows.push({...d.receipts.rows[0],id:'R-11'});
    credit(d,'F-3',1150);
  });
  add('Refund moved across months',makeDocs('B-11','2027-02-10',[['post',jan,'P-34']],
    [['T-1','post','2027-01-01',1599,'R-1'],['T-2','post','2027-02-01',1599,'R-2']],
    [['F-1','post','2027-02-06',1599,'T-2']]),d=>d.credits.rows[0].refundOf='T-1');
  add('Late credit, active plan',makeDocs('B-12','2027-02-10',[['radio',jan,'W-17'],['light']],
    [['T-1','radio','2027-02-06',7409,'R-1'],['T-2','light','2027-02-06',879,'R-2']],
    [['F-1','radio','2027-02-08',1001,'T-1']]),d=>credit(d,'F-2',2601,'T-1'));
  return all;
}

// Separate run family used by the four-document connector trial.
// Amounts are chosen only when the trial starts.
export function newFolder(amount){
  if(!Number.isInteger(amount)||amount<2001||amount>9900)throw new Error('Invalid synthetic amount');
  const a=makeDocs('V-27','2026-12-27',[['radio','2026-11-30','LR-404'],['atlas']],
    [['T-71','radio','2026-11-11',amount,'R-71'],['T-72','radio','2026-12-11',amount,'R-72'],
    ['T-73','atlas','2026-12-12',925,'R-73']],
    [['F-71','radio','2026-12-26',1001,'T-72']]);
  const b=structuredClone(a);
  b.credits.asOf='2026-12-30';
  b.credits.rows.push({id:'F-72',plan:'radio',date:'2026-12-29',cents:amount-1001,refundOf:'T-72'});
  const c=structuredClone(b);
  c.credits.asOf='2026-12-31';
  c.credits.rows[1].refundOf='T-71';
  const d=structuredClone(b);
  d.credits.asOf='2027-01-01';
  return [a,b,c,d];
}
