/* A deliberately fictional 28-day budget. All quantities are in fen. */
(function(g){
 const plan={
  account:327653,
  reserve:60000,
  expected:32018,
  expectedName:'展位押金退回',
  obligations:[
   {label:'工作室分摊',day:'02.03',value:48050},
   {label:'公交月票',day:'02.06',value:16875},
   {label:'云端存储',day:'02.18',value:5615}
  ],
  dates:['02.01 – 02.07','02.08 – 02.14','02.15 – 02.21','02.22 – 02.28'],
  limit:9999999
 };
 g.February=plan;
 if(typeof module!=='undefined')module.exports=plan;
})(globalThis);
