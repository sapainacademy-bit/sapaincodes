/* Copied from the Lead Desk by scripts/sync-legacy.mjs. */
/* ================= constants ================= */
const H = 36e5, D = 864e5, MIN = 6e4;
const PLAYBOOK_URL = 'https://claude.ai/artifact/SXKYAfjRsJ2HPkMiL1B7oK';
const STAGES = [
  {id:'F1', name:'First follow-up', hint:'Share details · learn about the lead · agree the next talk'},
  {id:'R1', name:'Recovery', hint:'Find out why it failed · up to 3 tries'},
  {id:'F2', name:'Second follow-up', hint:'Clear doubts · need or not · office or Google Meet'},
  {id:'F3', name:'Third follow-up', hint:'Get a decision with a date'},
  {id:'CNV', name:'Payment', hint:'Plan · payment · registration form'},
  {id:'REG', name:'Registered', hint:'Welcome to sapAIn · instalments'},
  {id:'CLS', name:'Closed', hint:'Closed kindly · in the community'}
];
const STAGE_NAME = {...Object.fromEntries(STAGES.map(s=>[s.id,s.name])), STS:'Lead status'};
const ACTIVE = ['F1','R1','F2','F3','CNV'];
const CH = {C:'Call', M:'Message', V:'Office visit', G:'Google Meet', X:'System'};
const CH_HELP = {C:'Phone call. Always try a call first.', M:'WhatsApp message. Use when the call fails or the lead prefers chat.', V:'The lead visits the office: studio tour, student work, live demo.', G:'Video call when the lead can\'t travel. Same agenda as an office visit.'};
const STAGE_CH = {F1:['C','M'], R1:['C','M'], F2:['C','V','G','M'], F3:['C','G','M'], CNV:['C','M','V']};
const XP_CH = {C:10, M:5, V:25, G:20, X:0};
const REACH = [['#LATER','Asked to call later','Call at exactly the time they gave.'],['#BUSY','Busy, in class or at work','Try the opposite time: if morning failed, try 7–8 pm.'],['#SWOFF','Phone switched off','Send a WhatsApp message and an SMS; try again tomorrow.'],['#NOTWA','Not on WhatsApp','Send an SMS; ask for their WhatsApp number on the call.'],['#WRONG','Wrong number','Check the form for another number or email; if none, tell marketing.'],['#PARENT','A parent answered','Introduce yourself politely and ask for a good time to reach the lead.'],['#NETWORK','Poor network','Try a WhatsApp call or a message instead.']];
const OBJ = [['#FEE','Fees','"I understand. Is it the total amount, or paying it all at once? We have instalments. One freelance ad project can cover a big part of the fee."'],['#TIME','No time','"How many hours a week could you give? We have weekend, evening and online options. Many students study or work alongside."'],['#PARENT','Parents need to agree','"Of course. Would it help if I explain it to them, or we do a short Google Meet together?"'],['#OTHERCOURSE','Checking other institutes','"Good, you should compare. Look at real student work, hands-on AI tools and mentor support. Let me send you our student work."'],['#NOTSURE','Not sure it is for them','"That\'s why we have the demo. Come for a visit or a Google Meet and try one AI tool live."'],['#NOSKILL','No design background','"Most of our students start from zero. The course begins with the basics and builds step by step."'],['#JOB','Job doubt','"You\'ll finish with a portfolio of real projects, which is what clients and studios look at. We also guide you on freelancing."'],['#MOVING','Moving to another city','"When and where are you moving? The online batch, or a batch that ends before your move, could work."'],['#LATERBATCH','Wants a later batch','"Sure. When would suit you? I\'ll call you 2 weeks before it starts."'],['#THINK','Will think about it','"Absolutely. What\'s the one thing you\'re still thinking about? When can you give me a confirmation?"']];
const REASON_LABEL = Object.fromEntries([...REACH,...OBJ].map(x=>[x[0],x[1]]));
const REASON_DO = Object.fromEntries([...REACH,...OBJ].map(x=>[x[0],x[2]]));
const CLOSE_CODES = [['CLS-COM','Said no, added to the community'],['CLS-NEXT','Wants a later batch'],['CLS-FEE','Fees were the problem'],['CLS-OTHER','Joined another institute'],['CLS-UNR',"Couldn't be reached after every try"],['CLS-DND','Asked not to be contacted']];
const CLOSE_NEXT = {'CLS-COM':'Workshop invites and monthly content.','CLS-NEXT':'Call 2 weeks before that batch starts.','CLS-FEE':'Share instalment or scholarship options when you have them.','CLS-OTHER':'Community only; invite to short workshops.','CLS-UNR':'One last message, then community only.','CLS-DND':"Stop all messages. Don't add to the community."};
const PREP = ['See where the lead came from (which ad, post or workshop)','Check if they have attended a sapAIn workshop or are already in the community','Keep the brochure, fees and next batch date ready to send','Keep 2–3 student work samples ready to share on WhatsApp'];
const GOLDEN = ['Never end a call or message without a next step and a time: "I\'ll call you tomorrow at 6 pm."','Record the result in the Lead Desk within 5 minutes.','Listen more than you talk. Ask first, then recommend.','Speak in the lead\'s language, Malayalam or English. Keep messages short.','Always leave a reason for the next conversation: student work to share, batch dates to confirm, a demo to show.'];
const STATUS_COLORS = {gold:'#e9b949', green:'#3ccf91', teal:'#2fc9b3', amber:'#f4a63c', blue:'#78aaff', coral:'#f07167', violet:'#9a8cff', grey:'#97a2c6'};
const DEFAULT_STATUSES = [
  {id:'HOT', name:'Hot', color:'gold', meaning:'Wants to join now. Asks about fees, seats or batch dates.'},
  {id:'POS', name:'Positive', color:'green', meaning:'Interested and likely to join.'},
  {id:'WRM', name:'Warm', color:'amber', meaning:'Interested but has doubts or questions.'},
  {id:'CLD', name:'Cold', color:'blue', meaning:'Just exploring. Low interest for now.'},
  {id:'NEG', name:'Negative', color:'coral', meaning:'Not interested or said no.'}
];
const DEFAULT_CONCERNS = [
  {id:'money', name:'Money / fees', keys:'fee,fees,money,afford,expensive,costly,loan,emi,budget,price,cash', tackle:'Ask whether it is the total amount or paying it at once. Offer the instalment plan, and explain value: one freelance project can cover a big part of the fee.'},
  {id:'location', name:'Location / travel', keys:'far,distance,travel,location,bus,commute,km,hostel,stay near,too far', tackle:'Share the exact address and travel options. Offer the online batch, or help them find a hostel or PG nearby.'},
  {id:'relocation', name:'Relocation', keys:'relocat,shifting,moving to,move to,abroad,gulf,another city,going to bangalore,going to chennai', tackle:'Ask when and where they are moving. Offer the online batch, or a batch that finishes before the move.'},
  {id:'timing', name:'Timing / schedule', keys:'timing,schedule,college,exam,weekday,weekend,no time,busy,working hours,office hours', tackle:'Ask how many hours a week they can give. Offer weekend, evening or online options.'},
  {id:'parents', name:'Parents / family approval', keys:'parent,father,mother,dad,mom,amma,achan,family,husband,wife', tackle:'Offer to explain the course to the parents directly, or set up a Google Meet with them and the mentor.'},
  {id:'job', name:'Job / career doubt', keys:'job,placement,career,salary,scope,future', tackle:'Show real student portfolios and outcomes. Explain the freelance and studio paths; promise only the support you actually give.'},
  {id:'skill', name:'No background / skill fear', keys:'no experience,beginner,never used,not good at,difficult,too hard,no background', tackle:'Most students start from zero. Walk them through week 1 and show a beginner\'s first project.'},
  {id:'laptop', name:'Laptop / equipment', keys:'laptop,computer,system,ram,graphics card', tackle:'Share the minimum laptop spec. Mention lab access or budget options if you offer them.'},
  {id:'compare', name:'Comparing other institutes', keys:'other institute,another institute,compare,other academy,other course', tackle:'Ask them to compare three things: real student work, hands-on AI tools, and mentor support. Send your student work.'},
  {id:'notsure', name:'Not sure / needs time', keys:'not sure,think about,confused,will decide,later', tackle:'Ask: "What is the one thing you are still thinking about?" Then agree a date for the decision.'},
  {id:'language', name:'Language', keys:'english,malayalam,hindi,language', tackle:'State the teaching language clearly. Offer support in their language only if you really provide it.'}
];
const REASON_TO_CONCERN = {'#MOVING':'relocation','#FEE':'money','#TIME':'timing','#PARENT':'parents','#OTHERCOURSE':'compare','#NOTSURE':'notsure','#NOSKILL':'skill','#JOB':'job','#LATERBATCH':'timing','#THINK':'notsure'};
const REMARK_TAGS = ['Detail','Opinion','Concern','Parent / family','Payment','Other'];
const PAY_MODES = ['UPI','Cash','Bank transfer','Card','Payment link'];
const LEVELS = [[0,'Rookie'],[150,'Connector'],[400,'Follow-up Pro'],[800,'Closer'],[1500,'Admissions Star'],[2500,'Legend']];
const ROLES = ['Counsellor','Senior counsellor','Admissions head','Accounts'];
const BATCH_STATUS = ['Launching','Admissions open','Running','Completed'];
const NYX = [
  'A lead remembers how you made them feel, not the syllabus. Be the guide, not the salesperson.',
  'The first follow-up is not for closing. It is for understanding the lead and earning the second conversation.',
  'Never end a call or message without a next step and a time.',
  'Record the result within 5 minutes, while you still remember what they said.',
  'Listen more than you talk. Ask first, then recommend.',
  'A lead who has seen the studio or a live demo is far more likely to say yes.',
  'A date is a decision. Never end the third follow-up without one.',
  'People come back to the place that respected their "no". Close warmly.',
  'Where the lead came from tells you what they want. Start with that.'
];

/* what each stage means — shown in the follow-up panel and the Guide */
const STAGE_HELP = {
  F1:{goal:'Share the course details, learn about the lead, and agree a time to talk again. Don\'t try to close yet. Call first; if the call fails, send a WhatsApp message right away.',
      done:'You really spoke on a call, or the lead replied to your message.',
      notdone:'No answer, call cut, message not delivered or not seen.',
      next:'Call completed, not connected, replied or not seen → Second follow-up. Call cut or message not delivered → Recovery.',
      tip:'The first follow-up is not for closing. It\'s for understanding the lead and earning the second conversation.'},
  R1:{goal:'The first follow-up failed (call cut or message not delivered). Find out why and try again: up to 3 tries over 2 days, at different times of day.',
      done:'You reached the lead and finished the first follow-up.',
      notdone:'Still not reached. Each try is counted.',
      next:'Reached → Second follow-up. After the third failed try, move on to the second follow-up by message only.',
      tip:'If mornings failed, try 7–8 pm. If a parent answers, ask for a good time to reach the lead.'},
  F2:{goal:'Clear the lead\'s doubts, find out if they need the course, and invite interested leads to the office or a Google Meet.',
      done:'A real conversation happened (needs or doesn\'t need the course), or a visit or Meet was booked.',
      notdone:'Not reached, no reply, or didn\'t come to the visit or Meet.',
      next:'Needs or doesn\'t need the course → Third follow-up. Booked → stays here until the visit or Meet.',
      tip:'A lead who has seen the studio or a live demo is far more likely to say yes. When they say no, ask why once, gently.'},
  F3:{goal:'Get a decision with a date: a seat booked with payment, or a clear no.',
      done:'They confirmed, gave a date, booked a final Google Meet, or said a clear no.',
      notdone:'Not reached or no reply.',
      next:'Confirmed → Payment. Clear no → Closed kindly (stays in the community). Date, Meet or "no date yet" → stays here.',
      tip:'Ask: "When will we get a confirmation? Can you tell me a date?" and "Can we sit on a Google Meet?" A date is a decision.'},
  CNV:{goal:'Turn the yes into a registered student within 24 hours: choose the plan, take the payment, send the registration form.',
      done:'Payment recorded or registration completed.',
      notdone:'Nothing here is "not done". If the payment hasn\'t come, keep the follow-up date and remind them.',
      next:'Payment recorded → complete the registration checklist → Registered.',
      tip:'When they say they\'ve paid, check with accounts before you mark it received.'},
  REG:{goal:'The student is registered. Remind them before each remaining instalment and hand over to the batch coordinator.',
      done:'Each instalment recorded.', notdone:'—', next:'Stays Registered. Instalments due show on Today under "Fees due".', tip:'One week after classes start, ask for a referral.'},
  CLS:{goal:'A closed lead is not a lost lead. They stay in the sapAIn community and hear about workshops and new batches.',
      done:'—', notdone:'—', next:'Reopen as a new lead any time they come back.', tip:'People come back to the place that respected their "no". Never message a lead who asked not to be contacted.'}
};

/* message templates */
const TPL = {
  M1A:['Call not connected','Hi {name}, this is {me} from sapAIn Academy. I tried calling you about the {course}. When is a good time to talk: morning, afternoon or evening?\n\nHere\'s a look at what our students create: {sample}'],
  M1B:['After a good call','Hi {name}, thanks for your time today! Here\'s the {course} brochure: {brochure}\n\nAnd some student work: {sample}\n\nNote down any questions; I\'ll call you on {when} to clear them.'],
  M1C:['Call was cut','Hi {name}, looks like our call got cut or you were busy. No worries! Reply with a time that suits you and I\'ll call back.'],
  M1D:['First message','Hi {name}, welcome to sapAIn Academy, School of Design & Visual Culture. Thanks for your interest in {course}!\n\nTo guide you better:\n1) Are you studying or working now?\n2) Offline or online?\n\nI\'ll share the full details right after.'],
  M1E:['Replied, ask for a call','Thanks {name}! Based on what you shared, {course} is a strong fit for you. Here\'s the brochure: {brochure}\n\nIt\'s easier to explain on a quick 5-minute call. Can I call you on {when}?'],
  M1F:['Not seen after 24 hours','Hi {name}, just checking if you saw the {course} details? Seats for the {batch} batch are filling up. Reply YES and I\'ll send the full info.'],
  MR2:['Message after a failed try','Hi {name}, I tried reaching you about the {course} at sapAIn Academy. Reply with a good time and I\'ll call you.'],
  MR3:['Message after the third try','Hi {name}, I\'ve tried reaching you a few times about {course}. So you don\'t miss the {batch} batch, here are the details: {brochure}\n\nWhenever you\'re ready, just reply CALL.'],
  M2A:['Still interested?','Hi {name}, {me} from sapAIn Academy again. Many students start with zero experience and finish with their own AI ad films. Here\'s one: {sample}\n\nIs this still something you\'d like to learn?'],
  M2B:['Needs the course, invite','Great to hear, {name}! The next step is a quick visit to our office or a 20-minute Google Meet to see the course and student work. Which suits you better?'],
  M2C:['Visit or Meet confirmed','Confirmed, {name}! See you on {when}.\n\nOffice: {address}\nGoogle Meet: {meet}\n\nYou\'ll meet our mentor and see a live AI demo.'],
  M2E:["Doesn't need the course",'No problem at all, {name}. Thanks for being honest. I\'ll add you to our free sapAIn community, where we share AI tips and workshop invites: {community}'],
  M3A:['Date agreed','Thanks {name}! I\'ve kept a seat on hold for you in the {batch} batch until {when}. I\'ll call you that day. If you decide sooner, just reply CONFIRM.'],
  M3B:['Fees and payment','Hi {name}! Here are the details to confirm your seat:\n\nCourse: {course} ({duration})\nBatch: {batch}, starting {start}\nTotal fee: {total}\nRegistration fee to block your seat: {fee}\n\nPayment options:\n{plans}\n\nPay via:\n{pay}\n\nPlease share the payment screenshot here once done.'],
  M3C:['Decision-day reminder','Hi {name}! Today\'s the day we planned to confirm your seat for {course}. Shall I send the payment details?'],
  M3D:['Final Google Meet','{name}, let\'s clear all your doubts in one go. Google Meet on {when}: {meet}'],
  M3E:['Before releasing the seat','Hi {name}, I\'m releasing the held seat for the {batch} batch soon. If you\'d still like it, reply KEEP today. Either way, I\'ll add you to our community so you don\'t miss future batches.'],
  M4A:['Payment received','Payment of {paidnow} received. Thank you, {name}! Please complete your registration here: {form}\n\nKeep a photo and ID proof ready. It takes about 5 minutes.\n\nPaid so far: {paid} · Balance: {balance}'],
  M4B:['Welcome','Welcome to sapAIn Academy, {name}! You\'re officially part of {course}, {batch} batch, starting {start}.\n\nOrientation details and your batch group link are coming next. Your mentor and Nyx will guide you from day one.'],
  M4C:['Instalment reminder','Hi {name}, a gentle reminder that your next instalment for {course} ({nextpart}: {nextamt}) is due on {due}.\n\nPay via:\n{pay}\n\nReply if you need any help.'],
  M4D:['Ask for a referral','Hi {name}, hope you\'re enjoying the first week! If you know a friend who\'d love AI filmmaking, share their name and number and we\'ll take good care of them.'],
  M5A:['Close kindly','Thanks for considering sapAIn Academy, {name}. I\'ve added you to our free community for AI filmmaking tips and workshop invites: {community}\n\nWhenever you\'re ready, I\'m here.'],
  M5B:['Later batch','Hi {name}! You\'d mentioned joining a later batch. The {batch} batch for {course} starts {start}. Want me to hold a seat for you?']
};
const OPEN_TPL = {F1:'M1D', R1:'MR2', F2:'M2A', F3:'M3C', CNV:'M3B'};

const SCRIPTS = {
  F1C:[['Hello (15 seconds)','"Hi, am I speaking with {name}? This is {me} from sapAIn Academy. You showed interest in our {course}. Is this a good time for 3–4 minutes?" If not: "When can I call you back, today evening or tomorrow morning?"'],
       ['Ask, don\'t pitch (1–2 minutes)','Are you studying, working or freelancing? What made you interested? Have you used Photoshop, Premiere or AI tools? Where do you want to be in 6 months? Offline or online? Who decides on fees?'],
       ['Match the course to them (1 minute)','"Based on what you said, {course} fits well. It\'s {duration}, and you finish with real projects in your portfolio, not just a certificate."'],
       ['Agree the next talk (30 seconds)','"I\'ll send the brochure and some student work on WhatsApp now. Have a look, and I\'ll call you on [day] at [time] to answer your questions."']],
  R1C:[['Calling back','"Hi {name}, it\'s {me} from sapAIn Academy. You asked me to call around this time. Is now still good?"'],
       ['If a parent answers','"Hello, this is {me} from sapAIn Academy. {name} had asked about our {course}. When would be a good time to speak with them? I can also share the details with you."']],
  F2C:[['Reconnect','"Hi {name}, it\'s {me}. As promised, I\'m calling about {course}. Did you get a chance to see the brochure and student work?"'],
       ['Open their questions','"What did you like most? What questions came up about the course, timing, fees, or what comes after?"'],
       ['The deciding question','"If the timing and fees work for you, would you want to join the {batch} batch?"'],
       ['If yes, invite','"The best way to decide is to see it yourself. Can you visit our office, or shall we sit on a quick Google Meet?"'],
       ['If no, keep the door open','"I understand. Can I ask what\'s holding you back?" Then: "I\'ll send you a few details and check back in 2–3 days in case anything changes."']],
  F2V:[['Office visit or Google Meet (20–30 minutes)','1. Welcome them and ask what they want to achieve. 2. Show student films, ad campaigns and portfolios. 3. Walk through the {duration} course, linked to their goal. 4. Show a short live AI demo. 5. Answer questions: fees ({total}), timing ({schedule}), laptop ({requirements}), certificate, support after the course. 6. Ask: "Shall I reserve a seat for you in the {batch} batch?"']],
  F3C:[['Remind them of their goal','"Last time you told me you want to [their goal]. The {batch} batch is built for exactly that."'],
       ['Check the fit','"Are you happy with the course, the timing and how classes work?" If they\'re unsure: "Can we sit on a quick Google Meet with our mentor?"'],
       ['Ask for the seat','"Shall I reserve your seat? The registration fee is {fee} to block it. The rest can be paid as {planshort}."'],
       ['If they need time, get a date','"Of course. When will we get a confirmation? I\'ll hold the seat until then." Seats left: {seats}.'],
       ['If they said no before (last chance)','"I won\'t take much time. Has anything changed since we spoke? Was it the fee, the timing or your family? Sometimes there\'s a way around it, like instalments, a weekend batch or online classes."']],
  CNVC:[['Call right after payment','"Congratulations {name}, your seat in the {batch} batch is confirmed! I\'m sending a short registration form now. After that you\'ll get your receipt and join the batch group."']]
};
function scriptFor(stage, ch){
  if(ch==='M') return null;
  if((stage==='F2'||stage==='F3') && (ch==='V'||ch==='G')) return SCRIPTS.F2V;
  return SCRIPTS[stage+'C'] || null;
}

/* the flow: every possible result per stage + channel, with an explanation */
function outcomes(lead, ch){
  const n = (lead.recTries||0) + 1;
  const o = (key,label,code,done,to,x={}) => ({key,label,code,done,to,...x});
  switch(lead.stage){
    case 'F1': return ch==='C' ? [
        o('OK','Call completed','F1-C-OK',true,'F2',{temp:1,next:D,tpl:'M1B',help:'Send the recap message. Second follow-up at the time you agreed.'}),
        o('NC','Call not connected','F1-C-NC',false,'F2',{next:D,tpl:'M1A',help:'No answer, busy or switched off. Send the "tried calling" message now. Second follow-up tomorrow.'}),
        o('INC','Call started but not completed','F1-C-INC',false,'R1',{reason:'reach',next:3*H,tpl:'M1C',help:'Cut, "call later", in class or driving. Note why, send the reschedule message. Goes to Recovery.'})
      ] : [
        o('OK','Message replied','F1-M-OK',true,'F2',{temp:1,next:D,tpl:'M1E',help:'Continue in chat and ask for a short call. Second follow-up.'}),
        o('NS','Delivered but not seen','F1-M-NS',false,'F2',{next:D,tpl:'M1F',help:'Send a gentle reminder after 24 hours. Second follow-up.'}),
        o('ND','Message not delivered','F1-M-ND',false,'R1',{reason:'reach',next:3*H,tpl:'MR2',help:'One tick for 24 hours or not on WhatsApp. Goes to Recovery.'})
      ];
    case 'R1': return [
        o('FIX','Reached · first follow-up done','R1-OK',true,'F2',{temp:1,next:D,tpl:'M1B',bonus:10,help:'You found the problem, reached the lead and completed the first follow-up.'}),
        o('FAIL', n>=3 ? 'Still not reached · third try, move on' : `Still not reached · try ${n} of 3`, n>=3?'R1-FAIL':'R1-'+n, false, n>=3?'F2':'R1', {reason:'reach', next:n>=3?D:4*H, tpl:n>=3?'MR3':'MR2', tries:true, help: n>=3 ? 'Third failed try. The lead moves to second follow-up by message only.' : 'Try again at a different time of day. Next try is set 4 hours later.'})
      ];
    case 'F2': {
      const list = [
        o('Y','Needs the course',`F2-${ch}-Y`,true,'F3',{temp:1,next:D,tpl:'M2B',bonus:15,help:'Invite them to the office or a Google Meet, then third follow-up.'}),
        o('N','Doesn\'t need the course',`F2-${ch}-N`,true,'F3',{autoStatus:'NEG',reason:'obj',next:2*D,tpl:'M2E',help:'Ask why once, gently, and note the reason. Third follow-up uses the last-chance script.'})
      ];
      if(ch==='C'||ch==='M') list.push(
        o('VB','Booked office visit','F2-V-BKD',true,'F2',{date:'Visit date & time',tpl:'M2C',help:'Set the visit date below. The lead stays here; after the visit, log Office visit → need / don\'t need.'}),
        o('GB','Booked Google Meet','F2-G-BKD',true,'F2',{date:'Meet date & time',tpl:'M2C',help:'Set the Meet date below. After the Meet, log Google Meet → need / don\'t need.'}),
        o('NR', ch==='C'?'Not reached':'No reply', `F2-${ch}-NR`, false,'F2',{next:D,tpl:'M2A',help:'Couldn\'t talk this time. Try again tomorrow.'}));
      else list.push(o('NS','Didn\'t come',`F2-${ch}-NOSHOW`,false,'F2',{next:D,tpl:'M2A',help:'Call to reschedule.'}));
      return list;
    }
    case 'F3': return [
        o('HOT','Confirmed, paying now','F3-HOT',true,'CNV',{autoStatus:'HOT',next:2*H,tpl:'M3B',bonus:40,help:'Send the fees and payment message. The lead moves to Payment.'}),
        o('DATE','Gave a confirmation date','F3-DATE',true,'F3',{date:'Confirmation date',tpl:'M3A',help:'Hold the seat until that date and call them that day.'}),
        o('GB','Booked final Google Meet','F3-G-BKD',true,'F3',{date:'Meet date & time',tpl:'M3D',help:'Run the Meet with the mentor, then ask for the decision.'}),
        o('WRM','Interested, no date yet','F3-WRM',true,'F3',{next:2*D,tpl:'M3E',help:'One more call in 2 days, then decide.'}),
        o('N','Clear no','F3-N',true,'CLS',{autoStatus:'NEG',reason:'obj',tpl:'M5A',help:'Close the lead kindly with the reason, and add them to the community.'}),
        o('NR', ch==='M'?'No reply':'Not reached', `F3-${ch}-NR`, false,'F3',{next:D,tpl:'M3C',help:'Couldn\'t reach them. Try again tomorrow.'})
      ];
    case 'CNV': return [
        o('PEND','Says paid, checking with accounts','CNV-PEND',true,'CNV',{next:2*H,help:'They sent a screenshot. Check with accounts before recording the payment.'}),
        o('PAY','Payment received','CNV',true,'CNV',{pay:true,tpl:'M4A',bonus:30,help:'Accounts confirmed the money. Enter the amount; the balance and next due date are worked out from the payment plan.'}),
        o('REG','Registration completed','REG',true,'REG',{tpl:'M4B',bonus:100,checklist:true,help:'Payment recorded, form filled, checklist done. The student is registered.'})
      ];
  }
  return [];
}
const OUT_WORD = {OK:'completed', NC:'not connected', INC:'started but not completed', ND:'not delivered', NS:'delivered but not seen', NOSHOW:"didn't come", Y:'needs the course', N:"doesn't need the course", BKD:'booked', NR:'not reached', HOT:'confirmed', DATE:'gave a date', WRM:'interested, no date', PEND:'payment being checked', PART:'part paid'};
const CH_WORD = {C:'call', M:'message', V:'office visit', G:'Google Meet'};
const capFirst = t => t ? t[0].toUpperCase()+t.slice(1) : t;
function codeLabel(code, withStage=true){
  if(!code) return '';
  let c=String(code), reason=''; const i=c.indexOf('#'); if(i>0){ reason=c.slice(i); c=c.slice(0,i); }
  const close = CLOSE_CODES.find(x=>x[0]===c); if(close) return withStage ? 'Closed · '+close[1] : close[1];
  const fixed = {'L0-NEW':'New lead','L0-ASG':'New lead','L0-DUP':'Duplicate lead','L0-JUNK':'Wrong number','REG':'Registered','CNV':'Payment received','CNV-PEND':'Payment being checked','CNV-PART':'Part paid','R1-OK':'Reached after recovery','R1-FAIL':'Not reached after 3 tries','FEE-PART':'Instalment paid','FEE-FULL':'Fully paid'};
  let t = fixed[c];
  if(!t){ const p=c.split('-');
    if(p[0]==='STS'){ const x=statusById(p[1]); t='Lead status: '+(x?x.name:p[1]); }
    else if(p[0]==='R1' && /^\d$/.test(p[1]||'')) t=`Recovery try ${p[1]} of 3`;
    else { const st=STAGE_NAME[p[0]]||p[0]; const ch=p.length===3?CH_WORD[p[1]]:''; const res=OUT_WORD[p[p.length-1]]||p[p.length-1].toLowerCase();
      const what = p[p.length-1]==='BKD' && ch ? `${ch} booked` : `${ch?ch+' ':''}${res}`;
      t = withStage ? `${st} · ${capFirst(what)}` : capFirst(what); } }
  if(reason) t += ` (${(REASON_LABEL[reason]||reason).toLowerCase()})`;
  return t;
}
function closeFromReason(r){ return r==='#FEE'?'CLS-FEE' : r==='#LATERBATCH'?'CLS-NEXT' : r==='#OTHERCOURSE'?'CLS-OTHER' : 'CLS-COM'; }
const REG_CHECK = ['Payment checked by accounts','Receipt sent','Registration form filled (photo and ID proof)','Laptop and software requirements shared','Added to the batch WhatsApp group and the community','Orientation date and time shared','Handover note sent to the batch coordinator'];

/* ================= helpers ================= */
const $ = (s,r=document)=>r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lsGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const lsSet = (k,v) => { try{ localStorage.setItem(k,v); }catch(e){} };
const pad = n => String(n).padStart(2,'0');
const toInput = ms => { if(!ms) return ''; const d=new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fromInput = v => { if(!v) return null; const t = Date.parse(v); return isNaN(t)?null:t; };
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fmt(ms, withTime=true){ if(!ms) return '—'; const d=new Date(ms); let s=`${d.getDate()} ${MONTHS[d.getMonth()]}`; if(d.getFullYear()!==new Date().getFullYear()) s+=` ${d.getFullYear()}`; if(withTime){ let h=d.getHours(), m=d.getMinutes(); const ap=h>=12?'pm':'am'; h=h%12||12; s+=`, ${h}${m?':'+pad(m):''} ${ap}`; } return s; }
function fmtDay(iso){ if(!iso) return ''; const [y,m,d]=iso.split('-').map(Number); if(!y||!m||!d) return iso; return `${d} ${MONTHS[m-1]} ${y}`; }
const dayMs = iso => { if(!iso) return null; const [y,m,d]=iso.split('-').map(Number); return (y&&m&&d) ? new Date(y,m-1,d).getTime() : null; };
function rel(ms){ if(!ms) return 'no date'; const diff=ms-Date.now(), a=Math.abs(diff); let s; if(a<H) s=Math.max(1,Math.round(a/MIN))+' min'; else if(a<D) s=Math.round(a/H)+' h'; else s=Math.round(a/D)+' d'; return diff<0? s+' overdue' : 'in '+s; }
const startOfDay = (t=Date.now()) => { const d=new Date(t); d.setHours(0,0,0,0); return d.getTime(); };
const startOfWeek = () => { const d=new Date(); d.setHours(0,0,0,0); const day=(d.getDay()+6)%7; return d.getTime()-day*D; };
const firstName = n => String(n||'').replace(/^Sample · /,'').trim().split(/\s+/)[0] || 'there';
const digits = p => String(p||'').replace(/\D/g,'');
const key10 = p => digits(p).slice(-10);
function waNumber(p){ let d=digits(p); if(d.length===10) d='91'+d; if(d.length===11 && d[0]==='0') d='91'+d.slice(1); return d; }
const rid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const money = n => (n===null||n===undefined||n==='') ? '' : '₹' + Number(n).toLocaleString('en-IN');
const num = v => { const n = parseFloat(String(v).replace(/[^\d.]/g,'')); return isNaN(n)?0:n; };
function levelFor(xp){ let cur=LEVELS[0], nxt=null; for(let i=0;i<LEVELS.length;i++){ if(xp>=LEVELS[i][0]){cur=LEVELS[i]; nxt=LEVELS[i+1]||null;} } return {name:cur[1], idx:LEVELS.indexOf(cur)+1, next:nxt}; }
const plain = o => JSON.parse(JSON.stringify(o));
const getPath = (o,p) => p.split('.').reduce((x,k)=>x==null?x:x[k], o);
function setPath(o,p,v){ const ks=p.split('.'); let x=o; for(let i=0;i<ks.length-1;i++) x=x[ks[i]]; x[ks[ks.length-1]]=v; }

/* ================= settings model ================= */
const newPart = (label, amount, days) => ({label, amount, days});
const newPlan = (name, parts) => ({id:rid('p'), name, parts});
const defaultPlans = () => [newPlan('Full payment',[newPart('Full fee',0,0)]), newPlan('3 instalments',[newPart('Registration',0,0),newPart('Instalment 1',0,30),newPart('Instalment 2',0,60)])];
const newCourse = () => ({id:rid('c'), name:'', duration:'', mode:'Offline', schedule:'', totalFee:0, outcomes:'', requirements:'', support:'', brochure:'', sample:''});
const newBatch = courseId => ({id:rid('b'), courseId:courseId||'', name:'', start:'', timing:'', mode:'Offline', seats:30, status:'Launching', regFee:0, plans:defaultPlans()});
const newConcern = () => ({id:rid('k'), name:'', keys:'', tackle:''});
const newStatus = () => ({id:rid('s'), name:'', color:'violet', meaning:''});
const newCounsellor = () => ({id:rid('u'), name:'', phone:'', email:'', uid:'', role:'Counsellor', active:true});
const DEFAULT_SETTINGS = () => ({
  setupDone:false,
  academy:{address:'', meet:'', community:'', form:''},
  payment:{upi:'', link:'', bank:'', note:''},
  courses:[
    {...newCourse(), id:'c_aiaf', name:'AI Integrated Advertising & Filmmaking', duration:'12 weeks', mode:'Offline & online'},
    {...newCourse(), id:'c_aiag', name:'AI Automation & Agents', duration:'10 modules', mode:'Online'}
  ],
  batches:[], launchId:'',
  counsellors:[{id:'u1', name:'Counsellor 1', phone:'', role:'Counsellor', active:true}],
  statuses:plain(DEFAULT_STATUSES),
  concerns:plain(DEFAULT_CONCERNS),
  sources:['Meta ad','Instagram','WhatsApp','Website','Referral','Workshop','Walk-in'],
  rules:{firstCallMin:15, dailyGoal:20, counsellorsSeeAll:false},
  crm:{sheetUrl:'', auto:true},
  intake:{query:'', auto:true},
  report:{wa:'', hour:18}
});
function normSettings(raw){
  const d = DEFAULT_SETTINGS(); const s = raw ? plain(raw) : {};
  const out = {...d, ...s};
  out.academy = {...d.academy, ...(s.academy||{})};
  out.payment = {...d.payment, ...(s.payment||{})};
  out.rules = {...d.rules, ...(s.rules||{})};
  out.crm = {...d.crm, ...(s.crm||{})};
  out.intake = {...d.intake, ...(s.intake||{})};
  out.report = {...d.report, ...(s.report||{})};
  if(Array.isArray(s.courses)) out.courses = s.courses.map(c => typeof c==='string' ? {...newCourse(), name:c} : {...newCourse(), ...c});
  if(Array.isArray(s.counsellors)) out.counsellors = s.counsellors.map((c,i) => typeof c==='string' ? {...newCounsellor(), id:'u'+(i+1), name:c} : {...newCounsellor(), ...c});
  out.batches = (Array.isArray(s.batches)?s.batches:[]).map(b=>({...newBatch(), ...b, plans:(b.plans||[]).map(p=>({...p, parts:(p.parts||[]).map(x=>({label:x.label||'', amount:num(x.amount), days:num(x.days)}))}))}));
  if(!Array.isArray(out.sources)) out.sources = d.sources;
  out.concerns = (Array.isArray(s.concerns) && s.concerns.length ? s.concerns : d.concerns).map(x=>({id:x.id||rid('k'), name:x.name||'', keys:x.keys||'', tackle:x.tackle||''}));
  out.statuses = (Array.isArray(s.statuses) && s.statuses.length ? s.statuses : d.statuses).map(x=>({id:x.id||rid('s'), name:x.name||'', color:STATUS_COLORS[x.color]?x.color:'violet', meaning:x.meaning||''}));
  return out;
}

/* ================= state ================= */
const S = {
  leads:{}, settings:normSettings(null), settingsExists:false,
  me: lsGet('sapain-me') || '',
  view:'today', q:'', fStage:'', fStatus:'', fConcern:'', iPeriod:'all', iSource:'', iCourse:'', iCoun:'', iOpen:null, fCounsellor:'', fSource:'', fBatch:'', mine:false,
  open:null, wiz:null, edit:null, modal:null, draft:null, dirty:false,
  theme: (()=>{ const t=lsGet('sapain-theme'); return t==='light'||t==='dark'?t:'system'; })(),
  mode:'connecting', readOnly:false, nyx: Math.floor(Math.random()*NYX.length), autoSetup:false,
  reports:{}, rep:null, names:{}, codes:{}, sess:null, auth:null, authLoaded:false, login:{step:'', err:'', fails:0, wait:0},
  uid:'', head:null, signed:false, profile:null, reqs:{}, intakeSeen:[], sync:{}, intake:{}
};
let userNs = null, mcpNs = null;
/* HOSTED: running as the Next.js + Supabase website. Login, invites and roles come from Supabase there. */
const HOSTED = !!(window.__LD && window.__LD.hosted);
const HEAD_VIEWS = ['dashboard','insights','setup'];
/* A team head is the owner or anyone given edit access. Without sign-in (a file opened locally) everyone is treated as a head. */
/* The account must allow admin (owner or edit access) AND the person must have logged in as Admin with the password. */
const isHead = () => (!S.signed || S.head===true) && !!(S.sess && S.sess.role==='admin');
const visibleViews = () => isHead() ? VIEWS : VIEWS.filter(v=>!HEAD_VIEWS.includes(v[0]));
const canSee = l => isHead() || !!S.settings.rules.counsellorsSeeAll || !l.counsellor || cid(l.counsellor)===meId();
const DEFAULT_INTAKE_Q = 'newer_than:3d -in:sent -in:chats subject:(lead OR leads OR enquiry OR inquiry OR "new submission" OR "form response" OR "new response" OR "contact form" OR registration)';
const VIEWS = [['today','Today'],['pipeline','Pipeline'],['leads','CRM sheet'],['dashboard','Dashboard'],['insights','Insights'],['setup','Setup'],['guide','Guide']];
const ICON_PATHS = {
  today:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pipeline:'<rect x="3.5" y="4.5" width="4.5" height="15" rx="1.2"/><rect x="9.75" y="4.5" width="4.5" height="10" rx="1.2"/><rect x="16" y="4.5" width="4.5" height="6" rx="1.2"/>',
  leads:'<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15"/>',
  dashboard:'<path d="M4 19.5h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>',
  insights:'<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.7 10.7c.7.6 1.2 1.4 1.2 2.3h5c0-.9.5-1.7 1.2-2.3A6 6 0 0 0 12 3z"/>',
  setup:'<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6"/>',
  guide:'<path d="M5 4.5h9.5a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h9.5"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[k]||''}</svg>`;
const NYX_AVATAR = 'assets/nyx-avatar.webp', NYX_FULL = 'assets/nyx-full.webp';
const avatar = (cls='') => `<span class="avatar ${cls}" style="background-image:url(${NYX_AVATAR})" role="img" aria-label="Nyx"></span>`;
const NYX_AFTER = {
  done:['Logged. The next step is already in your queue.','Good conversation. Send the message while it is fresh.','That is how trust is built: one clear next step at a time.'],
  notdone:['Not reached is not a no. Try a different time of day.','Every attempt counts. The next try is already scheduled.','Silence is normal. Send the message so they know who called.'],
  close:['A respected "no" often comes back as a yes later. They stay in the community.'],
  win:['A new student joins sapAIn. Welcome them warmly.']
};
const pickOne = a => a[Math.floor(Math.random()*a.length)];
let db=null, downloads=null;

/* lookups */
const courses = () => S.settings.courses||[];
const batches = () => S.settings.batches||[];
const courseById = id => courses().find(c=>c.id===id);
const batchById = id => batches().find(b=>b.id===id);
const launchBatch = () => batchById(S.settings.launchId) || batches().find(b=>b.status==='Launching') || batches().find(b=>b.status==='Admissions open') || null;
let _cMemo = {src:null, names:null, out:[]};
/* A counsellor's own chosen name (set with Rename) wins over the name in Setup. */
const counsellors = () => { const src=S.settings.counsellors||[]; if(_cMemo.src===src && _cMemo.names===S.names) return _cMemo.out; const out=src.map(c=>c.uid && S.names[c.uid] ? {...c, name:S.names[c.uid], setupName:c.name} : c); _cMemo={src, names:S.names, out}; return out; };
const statuses = () => S.settings.statuses||[];
const concernsList = () => S.settings.concerns||[];
const concernById = id => concernsList().find(c=>c.id===id);
const concernName = id => (concernById(id)||{}).name || id;
function detectConcerns(text){ const t=' '+String(text||'').toLowerCase()+' '; const hit=k=>new RegExp('(^|[^a-z0-9])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(t); return concernsList().filter(c=>String(c.keys||'').split(',').map(k=>k.trim().toLowerCase()).filter(k=>k.length>2).some(hit)).map(c=>c.id); }
function addConcernTo(n, id, note, by){ if(!concernById(id)) return false; n.concerns = n.concerns||[]; if(n.concerns.some(c=>c.id===id)) return false; n.concerns.push({id, status:'open', at:Date.now(), by:by||'', note:(note||'').slice(0,400), how:'', resolvedAt:null, resolvedBy:''}); return true; }
const openConcerns = l => (l.concerns||[]).filter(c=>c.status!=='resolved');
const statusById = id => statuses().find(x=>x.id===id);
const sdot = hex => `<i class="sdot" style="background:${hex}" aria-hidden="true"></i>`;
function statusChip(id, big){ if(!id) return ''; const st=statusById(id); const hex=STATUS_COLORS[st?st.color:'grey']; return `<span class="chip" ${big?'style="font-size:13px;padding:3px 11px"':''} title="${esc(st?st.meaning:'')}">${sdot(hex)}${esc(st?st.name:id)}</span>`; }
const activeCounsellors = () => counsellors().filter(c=>c.active!==false);
function cid(x){ if(!x) return ''; const c = counsellors().find(c=>c.id===x) || counsellors().find(c=>c.name===x); return c ? c.id : x; }
function cName(x){ if(!x) return ''; const c = counsellors().find(c=>c.id===x) || counsellors().find(c=>c.name===x); return c ? (c.name||'Unnamed') : x; }
const meId = () => { if(S.sess && S.sess.role==='counsellor') return sessValid() ? S.sess.cid : ''; if(S.signed) return linkedId(); const c = counsellors().find(c=>c.id===S.me) || counsellors().find(c=>c.name===S.me); return c ? c.id : ''; };
function leadBatch(l){ return batchById(l.batchId) || null; }
function leadCourse(l){ const b=leadBatch(l); return courseById(l.courseId) || (b && courseById(b.courseId)) || courses().find(c=>c.name===l.course) || null; }
const courseName = l => (leadCourse(l)||{}).name || l.course || '';
function planOf(l){ const b=leadBatch(l); if(!b) return null; return (b.plans||[]).find(p=>p.id===l.planId) || null; }
const planTotal = p => (p&&p.parts||[]).reduce((s,x)=>s+num(x.amount),0);
function feeOf(l){
  const plan = planOf(l), c = leadCourse(l);
  const paid = (l.payments||[]).reduce((s,p)=>s+num(p.amount),0);
  const total = plan ? planTotal(plan) : num(c && c.totalFee);
  let nextDue=null, nextAmt=0, nextLabel='';
  if(plan){
    const base = l.regAt || ((l.payments||[])[0]||{}).t || null; let cum=0;
    for(const p of plan.parts){ cum += num(p.amount); if(cum>paid){ nextAmt=cum-paid; nextLabel=p.label; nextDue = base!=null ? startOfDay(base) + num(p.days)*D + 10*H : null; break; } }
  }
  return {plan, total, paid, balance:Math.max(0,total-paid), nextDue, nextAmt, nextLabel};
}
function seatsLeft(b){ if(!b) return ''; const taken = Object.values(S.leads).filter(l=>l.batchId===b.id && (l.stage==='REG'||l.stage==='CNV')).length; return Math.max(0, num(b.seats)-taken); }
function partText(p){ return `${p.label||'Part'} ${money(num(p.amount))}${num(p.days)?` after ${num(p.days)} days`:' at registration'}`; }
function plansText(b){ if(!b||!(b.plans||[]).length) return ''; return b.plans.map(p=>`• ${p.name} (${money(planTotal(p))}): ${p.parts.map(partText).join(', ')}`).join('\n'); }
function payText(){ const p=S.settings.payment; return [p.upi&&`UPI: ${p.upi}`, p.link&&`Link: ${p.link}`, p.bank&&`Bank: ${p.bank}`, p.note].filter(Boolean).join('\n'); }

/* ================= storage ================= */
function loadLocal(){ S.authLoaded=true; try{ const j=JSON.parse(lsGet('sapain-local')||'null'); if(j){ S.reports=j.reports||{}; S.codes=j.codes||{}; S.auth=j.auth||null; S.authLoaded=true; S.leads=j.leads||{}; if(j.settings){ S.settings=normSettings(j.settings); S.settingsExists=true; } } }catch(e){} }
function saveLocal(){ lsSet('sapain-local', JSON.stringify({leads:S.leads, settings:S.settings, reports:S.reports, codes:S.codes, auth:S.auth})); }
const queues = {};
function enqueue(id, fn){ const p=(queues[id]||Promise.resolve()).then(fn,fn); queues[id]=p.catch(()=>{}); return p; }
function writeErr(e){
  if(e && e.code==='invalid_argument'){ S.readOnly=true; toast('You can view but not change data. Ask the owner for Contributor access.'); }
  else if(e && e.code==='quota_exceeded'){ toast('Storage is full. Export to Excel and remove old closed leads.'); }
  else toast('Could not save. Check your connection and try again.');
  renderAll();
}
const store = {
  async saveLead(l){
    l.updatedAt = Date.now(); try{ l.sheet = sheetPack(l); }catch(e){} S.leads[l.id] = l;
    if(db){ try{ await enqueue('lead-'+l.id, ()=>db.collection('leads').doc(l.id).set(plain(l))); }catch(e){ writeErr(e); return false; } }
    else saveLocal();
    renderAll(); scheduleSync(); return true;
  },
  async deleteLead(id){
    delete S.leads[id];
    if(db){ try{ await enqueue('lead-'+id, ()=>db.collection('leads').doc(id).delete()); }catch(e){ writeErr(e); return; } }
    else saveLocal();
    renderAll();
  },
  async saveSettings(s){
    S.settings = normSettings(s); S.settingsExists = true;
    if(db){ try{ await enqueue('settings', ()=>db.doc('config/settings').set(plain(S.settings))); }catch(e){ writeErr(e); return false; } }
    else saveLocal();
    renderAll(); return true;
  }
};
async function connect(){
  const c = window.claude;
  if(!c || !c.use){ S.mode='local'; loadLocal(); firstRun(); renderAll(); return; }
  const timer = setTimeout(()=>{ if(S.mode==='connecting'){ S.mode='slow'; renderAll(); } }, 10000);
  c.use('downloads').then(d=>{ downloads=d; }).catch(()=>{});
  c.use('sample').then(f=>{ sampleFn=f||null; }).catch(()=>{});
  let d=null; try{ d = await c.use('db'); }catch(e){ d=null; }
  if(!d){ clearTimeout(timer); S.mode='local'; loadLocal(); firstRun(); renderAll(); return; }
  db = d;
  try{ userNs = await c.use('user'); }catch(e){ userNs=null; }
  if(userNs){ try{ const me = await userNs.me(); S.profile=me; S.uid=me.id||''; S.signed=!!S.uid; S.head=!!(me.isOwner||me.canEdit); }catch(e){} }
  loadSess();
  c.use('mcp').then(m=>{ mcpNs=m||null; if(S.view==='setup') renderMain(); }).catch(()=>{});
  let firstLeads = true;
  db.collection('profiles').onSnapshot(snap=>{
    const n={}; snap.docs.forEach(doc=>{ const d=doc.data()||{}; if(d.name) n[doc.id]=String(d.name).slice(0,40); }); S.names=n; renderAll();
  }, ()=>{});
  db.collection('reports').onSnapshot(snap=>{
    const r={}; snap.docs.forEach(doc=>{ r[doc.id]={...doc.data(), id:doc.id}; }); S.reports=r;
    if(S.view==='today' || S.view==='dashboard') renderMain();
  }, ()=>{});
  db.collection('leads').onSnapshot(snap=>{
    const next={}; snap.docs.forEach(doc=>{ next[doc.id]={...doc.data(), id:doc.id}; });
    S.leads = next;
    if(!snap.metadata.fromCache){ clearTimeout(timer); S.mode='cloud'; if(firstLeads){ firstLeads=false; setTimeout(backfillSheets, 1500); } }
    onRemoteChange(); scheduleSync();
  }, e=>{ clearTimeout(timer); S.mode = (e && e.code==='revoked') ? 'revoked' : 'error'; renderAll(); });
  if(S.signed && S.head){
    db.collection('requests').onSnapshot(snap=>{
      const r={}; snap.docs.forEach(doc=>{ r[doc.id]={...doc.data(), uid:doc.id}; });
      S.reqs=r; renderTabs();
      Object.keys(r).forEach(uid=>{ if(counsellors().some(c=>c.uid===uid)) db.doc('requests/'+uid).delete().catch(()=>{}); });
      if(S.view==='setup' && S.setupTab==='team' && !S.dirty) renderMain();
    }, ()=>{});
    db.doc('admin/auth').onSnapshot(snap=>{ S.auth = snap.exists ? snap.data() : null; S.authLoaded=true; if(S.modal && S.modal.type==='login') renderModal(); }, ()=>{ S.authLoaded=true; });
    db.doc('admin/codes').onSnapshot(snap=>{ S.codes = (snap.exists && snap.data().codes) || {}; S.codesLoaded=true; ensureCodes(); if(S.view==='dashboard' || (S.view==='setup' && !S.dirty)) renderMain(); }, ()=>{});
    db.doc('intake/state').onSnapshot(snap=>{ S.intakeSeen = (snap.exists && snap.data().seen) || []; }, ()=>{});
  }
  startTimers();
  let firstSettings = true;
  db.doc('config/settings').onSnapshot(snap=>{
    S.settings = normSettings(snap.exists ? snap.data() : null); S.settingsExists = snap.exists;
    if(isHead()) setTimeout(ensureCodes, 0);
    if(S.modal && S.modal.type==='login') setTimeout(renderModal, 0);
    if(HOSTED && S.booted && !S.sess && hostedSess()){ S.modal=null; renderModal(); afterLogin(); }
    if(S.modal && S.modal.type==='pending' && meId()){ S.modal=null; renderModal(); toast(`Welcome, ${firstName(cName(meId()))}. You're on the team now.`, 0, true); }
    if(S.view==='setup' && !S.dirty) S.draft = plain(S.settings);
    if(firstSettings && !snap.metadata.fromCache){ firstSettings=false; firstRun(); }
    onRemoteChange();
  }, ()=>{});
}
/* Counselor Reminder: shown the first time each counsellor opens the Lead Desk each day (per account and device). */
const todayStr = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const dailyKey = () => 'sapain-daily-'+acctId()+'-'+(meId()||'x')+'-'+todayStr();
const dailyDue = () => !!(S.sess && S.sess.role==='counsellor' && meId()) && !lsGet(dailyKey());
function showDaily(){ S.modal={type:'daily'}; renderModal(); setTimeout(()=>{ const b=$('#daily-ok'); if(b) b.focus(); }, 30); }
function hostedSess(){
  if(!HOSTED) return false;
  if(S.head){ setSess('admin',''); return true; }
  const id = linkedId(); if(id){ setSess('counsellor', id); return true; }
  return false;
}
function hostedWait(){ S.sess=null; S.modal={type:'hosted-wait'}; renderModal(); renderAll(); }
function firstRun(){
  S.booted = true;
  if(HOSTED){ if(hostedSess()) afterLogin(); else hostedWait(); return; }
  loadSess();
  if(!sessValid()){ showLogin(); return; }
  afterLogin();
}
function afterLogin(){ if(isHead()){ setTimeout(ensureCodes, 0); loadMembers(); } renderAll(); if(dailyDue()){ showDaily(); return; } if(!S.ranRest){ S.ranRest=true; firstRunRest(); } }
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState!=='visible' || !S.booted || S.modal) return; if(!sessValid()){ if(HOSTED){ if(!hostedSess()) hostedWait(); } else showLogin(); return; } if(dailyDue()) showDaily(); });
function firstRunRest(){
  S.ranRest = true;
  if(isHead() && !S.settings.setupDone && !location.hash && !S.autoSetup){ S.autoSetup=true; goView('setup'); return; }
  if(isHead()) return;
  if(S.signed){ if(!meId() && !S.modal){ requestJoin(); S.modal={type:'pending'}; renderModal(); } return; }
  if(!meId() && activeCounsellors().length>1 && !S.modal && !S.whoAsked){ S.whoAsked=true; S.modal={type:'who'}; renderModal(); }
  else if(!meId() && activeCounsellors().length===1){ S.me=activeCounsellors()[0].id; lsSet('sapain-me', S.me); }
}
let lastOpenStamp = null;
function onRemoteChange(){
  renderTabs(); renderMe();
  if(!(S.view==='setup' && S.dirty)) renderMain();
  const l = S.open && S.leads[S.open];
  if(S.open && !l){ S.open=null; renderDrawer(); return; }
  if(l && l.updatedAt!==lastOpenStamp){
    const f = document.activeElement && document.activeElement.closest && document.activeElement.closest('.drawer');
    if(!f || !S.wiz) renderDrawer();
  }
}

/* ================= derived ================= */
const leadList = () => Object.values(S.leads);
function latestRemark(l){ const r=(l.remarks||[]); return r.length ? r.reduce((a,b)=>b.t>a.t?b:a) : null; }
function lastLog(l, pred){ const lg=l.log||[]; for(let i=lg.length-1;i>=0;i--) if(pred(lg[i])) return lg[i]; return null; }
function fuStatus(l){
  const f = p => { const x=lastLog(l,p); return x? (x.done?'ok':'no') : ''; };
  return { call:f(x=>(x.stage==='F1'||x.stage==='R1') && x.ch==='C'), msg:f(x=>(x.stage==='F1'||x.stage==='R1') && x.ch==='M'), fu2:f(x=>x.stage==='F2'), fu3:f(x=>x.stage==='F3') };
}
const DOT_TXT = {ok:'✓', no:'✗', '':'·'};
const dot = (s,label) => `<span class="dot ${s}" title="${esc(label)}: ${s==='ok'?'Done':s==='no'?'Not done':'Not started'}">${DOT_TXT[s]}</span>`;
function dots(l){ const f=fuStatus(l); return dot(f.call,'First follow-up call')+dot(f.msg,'First follow-up message')+dot(f.fu2,'Second follow-up')+dot(f.fu3,'Third follow-up'); }
const isOpenLead = l => ACTIVE.includes(l.stage);
const isNew = l => l.stage==='F1' && !(l.log||[]).length;
function urgency(l){ if(!isOpenLead(l)) return ''; if(isNew(l)) return 'new'; if(l.nextAt && l.nextAt < Date.now()) return 'over'; if(l.nextAt && l.nextAt < startOfDay()+D) return 'due'; return ''; }
function allTouches(){ const out=[]; leadList().forEach(l=>(l.log||[]).forEach(t=>out.push({...t, lead:l}))); return out; }
function xpOf(id, since=0){ let x=0; leadList().forEach(l=>(l.log||[]).forEach(t=>{ if(cid(t.by)===id && t.t>=since) x+=t.xp||0; })); return x; }
function streakOf(id){ const days=new Set(); allTouches().forEach(t=>{ if(cid(t.by)===id) days.add(startOfDay(t.t)); }); let d=startOfDay(); if(!days.has(d)) d-=D; let n=0; while(days.has(d)){ n++; d-=D; } return n; }
function touchesToday(id){ const s=startOfDay(); return allTouches().filter(t=>cid(t.by)===id && t.t>=s && t.ch!=='X').length; }
function nextLeadNo(offset=0){
  const d=new Date(), tag=`${pad(d.getDate())}${pad(d.getMonth()+1)}`;
  const nums = leadList().map(l=>l.no||'').filter(n=>n.startsWith('SAP-'+tag)).map(n=>parseInt(n.split('-')[2],10)||0);
  return `SAP-${tag}-${String((nums.length?Math.max(...nums):0)+1+offset).padStart(3,'0')}`;
}
function fill(text, l, when, extra={}){
  const st=S.settings, c0=leadCourse(l), c=c0||{}, f=feeOf(l);
  const b = leadBatch(l) || (c0 ? (batches().find(x=>x.courseId===c0.id && x.id===st.launchId) || batches().find(x=>x.courseId===c0.id && x.status!=='Completed')) : launchBatch()) || {};
  const firstPlan = (b.plans||[]).find(p=>p.parts.length>1) || (b.plans||[])[0];
  const map = {
    name:firstName(l.name), me:cName(S.me)||'your counsellor', course:c.name||l.course||'the course', duration:c.duration, schedule:b.timing||c.schedule,
    outcomes:c.outcomes, requirements:c.requirements, support:c.support, brochure:c.brochure, sample:c.sample,
    batch:b.name, start:fmtDay(b.start), seats: b.id? String(seatsLeft(b)) : '', fee: num(b.regFee)? money(b.regFee):'', total: f.total? money(f.total) : (num(c.totalFee)?money(c.totalFee):''),
    plans:plansText(b), planshort: firstPlan ? firstPlan.parts.map(partText).join(', ') : '', pay:payText(),
    community:st.academy.community, form:st.academy.form, address:st.academy.address, meet:st.academy.meet,
    when: when?fmt(when):'', paid:money(f.paid), balance:money(f.balance), nextpart:f.nextLabel, nextamt:money(f.nextAmt), due:f.nextDue?fmt(f.nextDue,false):'', paidnow:'',
    ...extra
  };
  return text.replace(/\{(\w+)\}/g, (m,k)=> (map[k]!==undefined && map[k]!=='' && map[k]!==null) ? map[k] : `[${k}]`);
}
function setupChecks(s){
  s = s || S.settings;
  const lb = batchById(s.launchId) || null;
  const lbCourse = lb && (s.courses||[]).find(c=>c.id===lb.courseId);
  return [
    {k:'course', t:'Course details', ok:(s.courses||[]).some(c=>c.name && c.duration && num(c.totalFee)>0), hint:'Name, duration and total fee'},
    {k:'batch', t:'Launching batch', ok:!!(lb && lb.name && lb.start && lb.courseId), hint:'Batch name, start date, course'},
    {k:'fees', t:'Registration fee & payment plans', ok:!!(lb && num(lb.regFee)>0 && (lb.plans||[]).some(p=>planTotal(p)>0)), hint:'Fee to block a seat, at least one plan'},
    {k:'payment', t:'Payment details', ok:!!(s.payment.upi||s.payment.link||s.payment.bank), hint:'UPI, link or bank'},
    {k:'links', t:'Links for messages', ok:!!(lbCourse && lbCourse.brochure && s.academy.community && s.academy.form), hint:'Brochure, community, registration form'},
    {k:'team', t:'Counsellors', ok:(s.counsellors||[]).some(c=>c.active!==false && c.name && c.name!=='Counsellor 1'), hint:'Your real team names'}
  ];
}

/* ================= toasts & confetti ================= */
function toast(msg, xp, nyx){ const w=$('#toasts'); if([...w.children].some(c=>c.dataset.msg===msg)) return; const t=document.createElement('div'); t.className='toast'; t.dataset.msg=msg; if(nyx){ const a=document.createElement('span'); a.className='avatar'; a.style.backgroundImage=`url(${NYX_AVATAR})`; t.appendChild(a); } if(xp){ const s=document.createElement('span'); s.className='xpv'; s.textContent='+'+xp+' XP'; t.appendChild(s); } t.appendChild(document.createTextNode(msg)); w.appendChild(t); while(w.children.length>3) w.firstChild.remove(); setTimeout(()=>t.remove(), nyx?4500:3200); }
function confetti(){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c=$('#confetti'), x=c.getContext('2d'); c.width=innerWidth; c.height=innerHeight;
  const ink=getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()||'#0a0a0a'; const cols=[ink,ink,'#8c8c8c','#cfcfcf','#5a5a5a'];
  const ps=Array.from({length:140},()=>({x:innerWidth/2,y:innerHeight/3,vx:(Math.random()-.5)*14,vy:Math.random()*-12-3,s:Math.random()*6+3,c:cols[Math.floor(Math.random()*cols.length)],r:Math.random()*6}));
  let f=0; (function step(){ x.clearRect(0,0,c.width,c.height); ps.forEach(p=>{ p.vy+=.35; p.x+=p.vx; p.y+=p.vy; p.r+=.1; x.save(); x.translate(p.x,p.y); x.rotate(p.r); x.fillStyle=p.c; x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2); x.restore(); }); if(++f<120) requestAnimationFrame(step); else x.clearRect(0,0,c.width,c.height); })();
}

/* ================= header ================= */
function renderTabs(){
  const left = setupChecks().filter(c=>!c.ok).length;
  const nreq = Object.keys(S.reqs||{}).length;
  $('#tabs').innerHTML = visibleViews().map(([k,n])=>`<button data-act="view" data-v="${k}" ${S.view===k?'aria-current="page"':''}>${icon(k)}<span>${n}</span>${k==='setup'&&nreq?`<span class="badge" title="People waiting to join the team">${nreq} waiting</span>`:k==='setup'&&left?`<span class="badge" title="Setup not finished">${left} left</span>`:''}</button>`).join('');
}
function renderMe(){
  const id = meId(); const xp = id ? xpOf(id) : 0, lv=levelFor(xp), streak = id?streakOf(id):0;
  const modeTxt = {cloud:['cloud','Synced for the team'], local:['local','Saved in this browser only'], connecting:['','Connecting…'], slow:['local','Can\'t reach team data yet'], error:['local','No access to team data'], revoked:['local','Access changed']}[S.mode] || ['',''];
  const th = S.theme||'system';
  $('#me').innerHTML = `
    <label>Logged in as</label>
    <div class="who-me"><b>${esc(id ? cName(id) : (S.sess&&S.sess.role==='admin') ? 'Admin' : '—')}</b><span class="row" style="gap:4px;flex-wrap:nowrap">${id?'<button class="btn sm ghost rename-btn" data-act="rename" title="Change your name" aria-label="Change your name">Rename</button>':''}${S.sess?`<span class="chip">${S.sess.role==='admin'?'Admin':'Counsellor'}</span>`:''}</span></div>
    <div class="row small" style="gap:10px;justify-content:space-between">${S.sess?'<button class="btn sm ghost rename-btn" data-act="logout">Log out</button>':''}${isHead() && !id ? (S.signed ? '<a href="#" data-act="link-me" class="small">Link a counsellor name</a>' : '') : ''}</div>
    ${id?`<div class="xp" title="${lv.next?`${lv.next[0]-xp} XP to ${esc(lv.next[1])}`:'Top level'}"><span class="lvl">L${lv.idx}</span><b>${xp} XP</b><small>${esc(lv.name)} · ${streak}-day streak</small></div>`:''}
    <div class="seg" role="group" aria-label="Appearance">${[['system','Auto'],['light','Light'],['dark','Dark']].map(([k,t])=>`<button data-act="theme" data-t="${k}" aria-pressed="${th===k}">${t}</button>`).join('')}</div>
    <span class="mode ${modeTxt[0]}">${modeTxt[1]}</span>
    <div class="side-links"><a href="${PLAYBOOK_URL}" target="_blank" rel="noopener">Playbook</a><a href="#guide" data-act="view" data-v="guide">How it works</a></div>`;
}
function goView(v){ if(!isHead() && HEAD_VIEWS.includes(v)) v='today'; if(S.view==='setup' && v!=='setup' && S.dirty){ S.modal={type:'leave', to:v}; renderModal(); return; } S.view=v; if(v==='setup'){ S.draft=plain(S.settings); S.dirty=false; } try{ history.replaceState(null,'','#'+v); }catch(e){ location.hash=v; } renderTabs(); renderMain(); renderChat(); window.scrollTo(0,0); }

/* ================= views ================= */
function renderMain(){
  if(!S.sess){ renderTabs(); $('#main').innerHTML=''; return; }
  if(!isHead() && HEAD_VIEWS.includes(S.view)) S.view='today';
  renderTabs();
  const m=$('#main'), banners=[];
  if(S.mode==='slow') banners.push('<div class="banner">Can\'t reach team data yet. Showing what is loaded; it may be out of date.</div>');
  if(S.mode==='error') banners.push('<div class="banner">You can\'t see the team\'s leads yet. Ask your team head to share the Lead Desk with you so you can update leads.</div>');
  if(S.readOnly) banners.push('<div class="banner">You have view-only access. Ask the owner to share this page with you as a Contributor to update leads.</div>');
  if(S.view==='today'){
    const chk = setupChecks(), left = chk.filter(c=>!c.ok);
    if(left.length && !isHead()) banners.push(`<div class="banner violet">Some course details aren't filled in yet, so messages show [brackets] where they're missing. Your team head can finish them in Setup.</div>`);
    else if(left.length) banners.push(`<div class="banner violet">Setup is ${chk.length-left.length} of ${chk.length} done. Still missing: ${left.map(c=>esc(c.t)).join(', ')}. Messages show [brackets] where details are missing. <button class="btn sm" data-act="view" data-v="setup">Finish setup</button></div>`);
    if(leadList().some(l=>l.sample)) banners.push(`<div class="banner violet">Leads marked "Sample" show how the system works. <button class="btn sm" data-act="clear-samples">Remove sample leads</button></div>`);
  }
  setTimeout(fillProfiles, 0);
  const body = S.view==='pipeline'?viewPipeline(): S.view==='leads'?viewLeads(): S.view==='dashboard'?viewDash(): S.view==='insights'?viewInsights(): S.view==='setup'?viewSetup(): S.view==='guide'?viewGuide(): viewToday();
  m.innerHTML = banners.join('') + body;
}

function leadRow(l, mode){
  const u = mode==='fee' ? 'fee' : urgency(l);
  let when;
  if(mode==='fee'){ const f=feeOf(l); when = `${f.nextLabel} ${money(f.nextAmt)} due ${fmt(f.nextDue,false)}`; }
  else when = isNew(l) ? 'New lead · call now' : (l.nextAt? `${rel(l.nextAt)} · ${fmt(l.nextAt)}` : 'No follow-up set');
  const b = leadBatch(l);
  return `<button class="lead-row" data-act="open" data-id="${esc(l.id)}">
    <span class="bar ${u}"></span>
    <span><span class="nm">${esc(l.name)}</span>
      <span class="meta"><span class="st">${esc(STAGE_NAME[l.stage]||l.stage)}</span>${isNew(l)?'':`<span class="res">Last: ${esc(codeLabel(l.code,false))}</span>`}${statusChip(l.temp)}<span>${esc(b?b.name:courseName(l))}</span><span class="${u==='over'?'no':''}">${esc(when)}</span></span>
      ${latestRemark(l)||openConcerns(l).length?`<span class="meta">${openConcerns(l).length?`<span>Concerns: ${esc(openConcerns(l).map(c=>concernName(c.id)).join(', '))}</span>`:''}${latestRemark(l)?`<span class="rm-snip">“${esc(latestRemark(l).text)}”</span>`:''}</span>`:''}
    </span>
    <span class="row" style="gap:4px">${dots(l)}</span>
  </button>`;
}

function viewToday(){
  const id = meId();
  const mine = l => !id || cid(l.counsellor)===id || !l.counsellor;
  const open = leadList().filter(isOpenLead).filter(mine);
  const newL = open.filter(isNew).sort((a,b)=>a.createdAt-b.createdAt);
  const over = open.filter(l=>!isNew(l) && l.nextAt && l.nextAt<Date.now()).sort((a,b)=>a.nextAt-b.nextAt);
  const due = open.filter(l=>!isNew(l) && l.nextAt && l.nextAt>=Date.now() && l.nextAt<startOfDay()+D).sort((a,b)=>a.nextAt-b.nextAt);
  const later = open.filter(l=>!isNew(l) && (!l.nextAt || l.nextAt>=startOfDay()+D)).sort((a,b)=>(a.nextAt||9e15)-(b.nextAt||9e15)).slice(0,8);
  const fees = leadList().filter(l=>l.stage==='REG' && mine(l)).filter(l=>{ const f=feeOf(l); return f.balance>0 && f.nextDue && f.nextDue < startOfDay()+4*D; }).sort((a,b)=>feeOf(a).nextDue-feeOf(b).nextDue);
  const done = id ? touchesToday(id) : allTouches().filter(t=>t.t>=startOfDay() && t.ch!=='X').length;
  const goal = num(S.settings.rules.dailyGoal)||20, pct=Math.min(1,done/goal);
  const section = (title, explain, list, emptyTxt, mode) => `<div class="qhead"><h3>${title}</h3><span class="muted small mono">${list.length}</span></div><div class="hint" style="margin-top:-4px">${explain}</div>${list.length? `<div class="queue">${list.map(l=>leadRow(l,mode)).join('')}</div>` : `<div class="empty">${emptyTxt}</div>`}`;
  const weekXp = activeCounsellors().map(c=>[c.name||'Unnamed', xpOf(c.id, startOfWeek())]).sort((a,b)=>b[1]-a[1]);
  const lb = launchBatch(); const R=34, C=2*Math.PI*R;
  const lbC = lb && courseById(lb.courseId);
  const reg = lb ? leadList().filter(l=>l.batchId===lb.id && l.stage==='REG').length : 0;
  const hr = new Date().getHours(); const greet = hr<12?'Good morning':hr<17?'Good afternoon':'Good evening';
  const focus = over.length ? `Start with the ${over.length} overdue follow-up${over.length===1?'':'s'}; they have waited the longest.` : newL.length ? `Call the ${newL.length} new lead${newL.length===1?'':'s'} first. The first ${num(S.settings.rules.firstCallMin)||15} minutes matter most.` : due.length ? `${due.length} follow-up${due.length===1?' is':'s are'} due later today. You're on track.` : fees.length ? `No calls waiting. ${fees.length} instalment${fees.length===1?' is':'s are'} due soon.` : 'Your queue is clear. Add new leads or revisit warm ones.';
  return `
  <section class="nyx-card" aria-label="Nyx">
    ${avatar('lg')}
    <div style="flex:1;display:grid;gap:6px">
      <span class="who">Nyx · your admissions guide</span>
      <div class="say"><b>${greet}${id?', '+esc(firstName(cName(id))):''}.</b> ${esc(focus)}</div>
      <div class="small muted">Tip: ${esc(NYX[S.nyx])} <button class="btn sm ghost" data-act="nyx" style="padding:0 6px">Next tip</button></div>
    </div>
    <div class="row" style="gap:8px">${id?'<button class="btn" data-act="report">Daily report</button>':''}<button class="btn gold" data-act="add">Add lead</button></div>
  </section>
  ${reportCardToday()}
  <div class="stats">
    <div class="stat"><div class="n mono ${over.length?'no':''}">${over.length}</div><div class="l">Overdue follow-ups</div></div>
    <div class="stat"><div class="n mono">${due.length}</div><div class="l">Due today</div></div>
    <div class="stat"><div class="n mono">${newL.length}</div><div class="l">New leads waiting</div></div>
    <div class="stat"><div class="n mono">${fees.length}</div><div class="l">Fee instalments due</div></div>
  </div>
  <div class="today-grid">
    <div class="card" style="display:grid;gap:6px">
      <div class="row" style="justify-content:space-between"><h2 style="font-size:19px">${id?esc(cName(id))+'\'s queue':'Team queue'}</h2><span class="hint">Sorted by urgency</span></div>
      ${section(`New leads · call within ${num(S.settings.rules.firstCallMin)||15} min`, 'Fresh leads with no follow-up yet. Open one and log the first call.', newL, 'No new leads. Add one or import from Excel.')}
      ${section('Overdue', 'The follow-up time has passed. Do these first.', over, 'Nothing overdue. Nice.')}
      ${section('Due today', 'Follow-ups scheduled for later today.', due, 'Nothing else due today.')}
      ${section('Fees due', 'Registered students with an instalment due in the next 3 days or overdue.', fees, 'No instalments due.', 'fee')}
      ${section('Coming up', 'Next follow-ups after today.', later, 'No upcoming follow-ups.')}
    </div>
    <div style="display:grid;gap:18px;align-content:start">
      ${lb?`<div class="card batchcard"><span class="hint">Now launching</span><span class="t">${esc(lb.name||'Unnamed batch')}</span><span class="small muted">${esc(lbC?lbC.name:'')} · starts ${esc(fmtDay(lb.start)||'—')} · ${esc(lb.timing||'')}</span><span class="small">${reg} registered · <b>${seatsLeft(lb)}</b> of ${num(lb.seats)} seats left · fee ${esc(money(lb.regFee)||'—')} to block</span><div class="seatbar"><span style="width:${num(lb.seats)?Math.min(100,(num(lb.seats)-seatsLeft(lb))/num(lb.seats)*100):0}%"></span></div></div>`:`<div class="card"><h3 style="font-size:16px">No launching batch yet</h3><p class="small muted" style="margin:6px 0 10px">Set it up so messages carry the batch name, date and fees.</p><button class="btn sm" data-act="view" data-v="setup">Open Setup</button></div>`}
      ${statusSummary(open)}
      <div class="card ring">
        <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label="${done} of ${goal} follow-ups today"><circle cx="42" cy="42" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="7"/><circle cx="42" cy="42" r="${R}" fill="none" stroke="var(--ink)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C*pct} ${C}" transform="rotate(-90 42 42)"/><text x="42" y="47" text-anchor="middle" fill="var(--ink)" font-family="Geist Mono, monospace" font-size="15" font-weight="600">${done}/${goal}</text></svg>
        <div><h3 style="font-size:16px">Today's follow-ups</h3><div class="muted small">${done>=goal?'Daily goal reached. Keep the streak alive tomorrow.':`${goal-done} more to hit the daily goal.`}</div></div>
      </div>
      <div class="card"><h3 style="font-size:16px;margin-bottom:10px">This week's leaderboard</h3>
        <div class="board-list">${weekXp.length? weekXp.map(([n,x],i)=>`<div class="lb ${i===0&&x>0?'first':''}"><span class="rk">${i+1}</span><span>${esc(n)}</span><span class="mono">${x} XP</span></div>`).join('') : '<div class="muted small">Add counsellors in Setup.</div>'}</div>
        <div class="hint" style="margin-top:10px">XP: call 10 · message 5 · visit 25 · Meet 20 · +5 when done · +40 confirmed · +100 registered · +10 instalment</div>
      </div>
    </div>
  </div>`;
}

function statusSummary(list){
  const rows = statuses().map(x=>[x, list.filter(l=>l.temp===x.id).length]); const none = list.filter(l=>!l.temp).length;
  return `<div class="card"><h3 style="font-size:16px;margin-bottom:4px">Open leads by status</h3><div class="hint" style="margin-bottom:10px">Click a status to see those leads in the CRM sheet.</div><div style="display:grid;gap:6px">${rows.map(([x,c])=>`<button class="lb" style="background:none;border:none;padding:4px 0;text-align:left;grid-template-columns:auto minmax(0,1fr) auto" data-act="status-filter" data-s="${esc(x.id)}">${statusChip(x.id)}<span class="hint">${esc(x.meaning)}</span><span class="mono">${c}</span></button>`).join('')}<button class="lb" style="background:none;border:none;padding:4px 0;text-align:left;grid-template-columns:auto minmax(0,1fr) auto" data-act="status-filter" data-s="_none"><span class="chip">No status</span><span class="hint">Not talked to yet</span><span class="mono">${none}</span></button></div></div>`;
}
function filtered(){
  const q=S.q.trim().toLowerCase();
  return leadList().filter(l=>{
    if(S.fStage && l.stage!==S.fStage) return false;
    if(S.fStatus && (S.fStatus==='_none' ? l.temp : l.temp!==S.fStatus)) return false;
    if(S.fConcern && !(l.concerns||[]).some(c=>c.id===S.fConcern)) return false;
    if(S.fCounsellor && cid(l.counsellor)!==S.fCounsellor) return false;
    if(S.fSource && (l.source||'')!==S.fSource) return false;
    if(S.fBatch && (l.batchId||'')!==S.fBatch) return false;
    if(!canSee(l)) return false;
    if(S.mine && meId() && cid(l.counsellor)!==meId()) return false;
    if(q && !`${l.name} ${l.phone} ${l.no} ${l.code} ${l.email} ${courseName(l)} ${l.notes||''} ${(l.remarks||[]).map(r=>r.text).join(' ')} ${(l.concerns||[]).map(c=>concernName(c.id)).join(' ')}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
function filterBar(withExport){
  return `<div class="row" style="justify-content:space-between">
    <div class="filters">
      <input type="search" id="f-q" placeholder="Search name, phone, ID, code, remarks" value="${esc(S.q)}" aria-label="Search leads">
      <select id="f-stage" aria-label="Stage"><option value="">All stages</option>${STAGES.map(s=>`<option value="${s.id}" ${S.fStage===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select>
      <select id="f-status" aria-label="Lead status"><option value="">All lead statuses</option>${statuses().map(x=>`<option value="${esc(x.id)}" ${S.fStatus===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}<option value="_none" ${S.fStatus==='_none'?'selected':''}>No status yet</option></select>
      <select id="f-concern" aria-label="Concern"><option value="">All concerns</option>${concernsList().map(c=>`<option value="${esc(c.id)}" ${S.fConcern===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
      <select id="f-batch" aria-label="Batch"><option value="">All batches</option>${batches().map(b=>`<option value="${esc(b.id)}" ${S.fBatch===b.id?'selected':''}>${esc(b.name||'Unnamed batch')}</option>`).join('')}</select>
      <select id="f-coun" aria-label="Counsellor"><option value="">All counsellors</option>${counsellors().map(c=>`<option value="${esc(c.id)}" ${S.fCounsellor===c.id?'selected':''}>${esc(c.name||'Unnamed')}</option>`).join('')}</select>
      <select id="f-src" aria-label="Source"><option value="">All sources</option>${(S.settings.sources||[]).map(n=>`<option ${S.fSource===n?'selected':''}>${esc(n)}</option>`).join('')}</select>
      ${meId()?`<label class="check"><input type="checkbox" id="f-mine" ${S.mine?'checked':''}> My leads</label>`:''}
    </div>
    <div class="row">
      <button class="btn gold" data-act="add">Add lead</button>
      ${withExport&&isHead()?`<button class="btn" data-act="import">Import Excel / CSV</button><button class="btn" data-act="export">Export Excel CRM</button>`:''}
    </div>
  </div>`;
}
function viewPipeline(){
  const list = filtered();
  return `<div class="pagehead"><div><h2>Pipeline</h2><p>Every lead, by stage. Overdue leads show in red. Click a card to open the lead.</p></div></div>${filterBar(false)}
  <div class="board">${STAGES.map(s=>{
    const items = list.filter(l=>l.stage===s.id).sort((a,b)=>(a.nextAt||9e15)-(b.nextAt||9e15));
    return `<div class="col"><h3>${esc(s.name)} <span class="mono">${items.length}</span></h3><div class="hint">${esc(s.hint)}</div>
      ${items.slice(0,60).map(l=>{ const u=urgency(l); return `<button class="pcard" data-act="open" data-id="${esc(l.id)}">
        <span class="nm">${esc(l.name)}</span>
        <span class="meta">${isNew(l)?'<span class="res">New lead</span>':`<span class="res">${esc(codeLabel(l.code,false))}</span>`}${statusChip(l.temp)}</span>
        <span class="meta"><span class="dots">${dots(l)}</span><span class="${u==='over'?'no':''}">${isOpenLead(l)?(isNew(l)?'new':rel(l.nextAt)):esc(cName(l.counsellor))}</span></span>
      </button>`; }).join('') || '<div class="muted small">Empty</div>'}
    </div>`; }).join('')}</div>`;
}
function viewLeads(){
  const list = filtered().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  const c = s => s==='ok'?'<span class="ok">Done</span>': s==='no'?'<span class="no">Not done</span>':'<span class="muted">—</span>';
  return `<div class="pagehead"><div><h2>CRM sheet</h2><p>One row per lead, with follow-up results, payments and the latest remark. Export it to Excel any time.</p></div></div>${filterBar(true)}
  <input type="file" id="import-file" accept=".xlsx,.xls,.csv" hidden>
  <div class="tablewrap"><table>
    <thead><tr><th>Lead ID</th><th>Name</th><th>Phone</th><th>Source</th><th>Course</th><th>Batch</th><th>Counsellor</th><th>Stage</th><th>Last result</th><th>Lead status</th><th>First follow-up call</th><th>First follow-up message</th><th>Second follow-up</th><th>Third follow-up</th><th>Paid</th><th>Balance</th><th>Next follow-up</th><th>Concerns</th><th>Latest remark</th></tr></thead>
    <tbody>${list.map(l=>{ const f=fuStatus(l), fee=feeOf(l), u=urgency(l), b=leadBatch(l); return `<tr class="click" data-act="open" data-id="${esc(l.id)}">
      <td class="mono">${esc(l.no||'')}</td><td><span class="nm">${esc(l.name)}</span></td><td class="mono">${esc(l.phone)}</td><td>${esc(l.source||'')}</td><td>${esc(courseName(l))}</td><td>${esc(b?b.name:'')}</td><td>${esc(cName(l.counsellor)||'Unassigned')}</td>
      <td>${esc(STAGE_NAME[l.stage]||l.stage)}</td><td>${esc(codeLabel(l.code))}</td><td>${statusChip(l.temp)}</td>
      <td>${c(f.call)}</td><td>${c(f.msg)}</td><td>${c(f.fu2)}</td><td>${c(f.fu3)}</td>
      <td class="mono">${fee.paid?money(fee.paid):''}</td><td class="mono ${fee.balance&&fee.paid?'no':''}">${fee.paid?money(fee.balance):''}</td>
      <td class="${u==='over'?'no':''}">${isOpenLead(l)?esc(fmt(l.nextAt)):'—'}</td><td class="rm-cell">${esc((l.concerns||[]).map(c=>concernName(c.id)+(c.status==='resolved'?' ✓':'')).join(', '))}</td><td class="rm-cell" title="${esc((latestRemark(l)||{}).text||'')}">${esc((latestRemark(l)||{}).text||'')}</td></tr>`; }).join('') || `<tr><td colspan="19" class="muted" style="text-align:center;padding:30px">No leads match. Add a lead or import your Excel sheet.</td></tr>`}</tbody>
  </table></div>
  <div class="hint">${list.length} lead${list.length===1?'':'s'} · "Export Excel CRM" downloads a workbook with seven sheets: CRM (one row per lead), Follow-up log, Remarks, Concerns, Payments, Batches and Summary. Import reads columns named Name, Phone, Email, Source, Course, Counsellor, Status, Remark.</div>`;
}

function metrics(){
  const L = leadList(), n=L.length;
  const contacted = L.filter(l=>(l.log||[]).some(t=>(t.stage==='F1'||t.stage==='R1') && t.done));
  const f2 = L.filter(l=>(l.log||[]).some(t=>t.stage==='F2'));
  const vm = L.filter(l=>(l.log||[]).some(t=>t.stage==='F2' && (t.ch==='V'||t.ch==='G') && (t.out==='Y'||t.out==='N')));
  const vmBooked = L.filter(l=>(l.log||[]).some(t=>t.out==='VB'||t.out==='GB'));
  const f3 = L.filter(l=>(l.log||[]).some(t=>t.stage==='F3'));
  const cnv = L.filter(l=>l.stage==='CNV'||l.stage==='REG');
  const reg = L.filter(l=>l.stage==='REG');
  const closed = L.filter(l=>l.stage==='CLS');
  const speeds = L.filter(l=>l.firstTouchAt && l.createdAt).map(l=>(l.firstTouchAt-l.createdAt)/MIN).sort((a,b)=>a-b);
  const median = speeds.length? speeds[Math.floor(speeds.length/2)] : null;
  const pctf = (a,b)=> b? Math.round(a/b*100)+'%' : '—';
  const wk=startOfWeek(); const wkT = allTouches().filter(t=>t.t>=wk && t.ch!=='X');
  const reasons = {}; L.forEach(l=>(l.log||[]).forEach(t=>{ if(t.reason && OBJ.some(o=>o[0]===t.reason)) reasons[t.reason]=(reasons[t.reason]||0)+1; }));
  const bySource = {}; L.forEach(l=>{ const s=l.source||'Unknown'; const b=bySource[s]||(bySource[s]={n:0,c:0,r:0,j:0}); b.n++; if(contacted.includes(l)) b.c++; if(l.stage==='REG') b.r++; if(l.code==='L0-JUNK'||l.closeCode==='CLS-UNR'||l.reason==='#WRONG') b.j++; });
  let collected=0, pending=0; cnv.forEach(l=>{ const f=feeOf(l); collected+=f.paid; pending+=f.balance; });
  return {n,contacted,f2,vm,vmBooked,f3,cnv,reg,closed,median,pctf,wkT,reasons,bySource,collected,pending};
}
function viewDash(){
  const m = metrics(), n=m.n||1;
  const funnel = [['Leads',m.n,''],['Contacted (first follow-up done)',m.contacted.length,'teal'],['Reached second follow-up',m.f2.length,''],['Visit / Meet done',m.vm.length,'violet'],['Reached third follow-up',m.f3.length,''],['Converted (paid)',m.cnv.length,'teal'],['Registered',m.reg.length,'teal']];
  const maxR = Math.max(1,...Object.values(m.reasons)); const reasonRows = Object.entries(m.reasons).sort((a,b)=>b[1]-a[1]);
  const doneW = m.wkT.filter(t=>t.done).length, ndW = m.wkT.length-doneW;
  const byCh = ['C','M','V','G'].map(c=>[CH[c], m.wkT.filter(t=>t.ch===c).length]); const maxCh = Math.max(1,...byCh.map(x=>x[1]));
  const coun = counsellors().map(c=>{ const mineL=leadList().filter(l=>cid(l.counsellor)===c.id); return {c, leads:mineL.length, reg:mineL.filter(l=>l.stage==='REG').length, wk:m.wkT.filter(t=>cid(t.by)===c.id).length, xp:xpOf(c.id,startOfWeek())}; });
  const bRows = batches().map(b=>{ const L=leadList().filter(l=>l.batchId===b.id); const paidL=L.filter(l=>l.stage==='REG'||l.stage==='CNV'); let col=0,pen=0; paidL.forEach(l=>{const f=feeOf(l); col+=f.paid; pen+=f.balance;}); return {b, leads:L.length, reg:L.filter(l=>l.stage==='REG').length, col, pen}; });
  return `
  <div class="pagehead"><div><h2>Dashboard</h2><p>How leads move, where they drop, and how each batch is filling.</p></div><button class="btn" data-act="export">Export Excel CRM</button></div>
  <div class="dash">
    ${teamCardDash()}
    <div class="card wide"><div class="kpis">
      <div class="kpi"><div class="n mono">${m.n}</div><div class="l">Total leads</div><div class="s">${leadList().filter(isOpenLead).length} active</div></div>
      <div class="kpi"><div class="n mono">${m.pctf(m.contacted.length,m.n)}</div><div class="l">Contact rate</div><div class="s">first follow-up done ÷ leads</div></div>
      <div class="kpi"><div class="n mono">${m.median==null?'—':(m.median<60?Math.round(m.median)+' min':(m.median/60).toFixed(1)+' h')}</div><div class="l">Speed to lead</div><div class="s">Median time to first touch</div></div>
      <div class="kpi"><div class="n mono">${m.pctf(m.vm.length,m.f2.length)}</div><div class="l">Visit / Meet rate</div><div class="s">of leads in second follow-up</div></div>
      <div class="kpi"><div class="n mono" style="color:var(--gold)">${m.pctf(m.reg.length,m.n)}</div><div class="l">Conversion rate</div><div class="s">registered ÷ leads</div></div>
      <div class="kpi"><div class="n mono">${money(m.collected)||'₹0'}</div><div class="l">Fees collected</div><div class="s">${money(m.pending)||'₹0'} pending</div></div>
    </div></div>
    <div class="card wide"><h3 style="font-size:16px;margin-bottom:12px">Batches</h3>
      <div class="tablewrap" style="border:none"><table><thead><tr><th>Batch</th><th>Course</th><th>Status</th><th>Starts</th><th>Leads</th><th>Registered</th><th>Seats left</th><th>Collected</th><th>Pending</th></tr></thead><tbody>
      ${bRows.map(r=>`<tr><td><b>${esc(r.b.name||'Unnamed')}</b>${r.b.id===S.settings.launchId?' <span class="chip" style="color:var(--gold);border-color:var(--gold)">Launching</span>':''}</td><td>${esc((courseById(r.b.courseId)||{}).name||'')}</td><td>${esc(r.b.status)}</td><td>${esc(fmtDay(r.b.start))}</td><td class="mono">${r.leads}</td><td class="mono">${r.reg}</td><td class="mono">${seatsLeft(r.b)} / ${num(r.b.seats)}</td><td class="mono">${money(r.col)}</td><td class="mono ${r.pen?'no':''}">${money(r.pen)}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">No batches yet. Add one in Setup.</td></tr>'}
      </tbody></table></div></div>
    <div class="card"><h3 style="font-size:16px;margin-bottom:12px">Funnel</h3><div class="bars">${funnel.map(([l,v,c])=>`<div class="bar-row"><span>${esc(l)}</span><span class="track"><span class="fill ${c}" style="width:${(v/n*100).toFixed(1)}%"></span></span><span class="v">${v} · ${m.pctf(v,m.n)}</span></div>`).join('')}</div></div>
    <div class="card"><h3 style="font-size:16px;margin-bottom:12px">Top objections</h3>${reasonRows.length?`<div class="bars">${reasonRows.map(([r,v])=>`<div class="bar-row"><span>${esc(REASON_LABEL[r]||r)}</span><span class="track"><span class="fill coral" style="width:${v/maxR*100}%"></span></span><span class="v">${v}</span></div>`).join('')}</div>`:'<div class="muted small">No objections logged yet. They appear when a lead says they don\'t need the course.</div>'}</div>
    <div class="card"><h3 style="font-size:16px;margin-bottom:12px">Open leads by status</h3>${(()=>{ const open=leadList().filter(isOpenLead); const tot=open.length||1; const rows=statuses().map(x=>[x,open.filter(l=>l.temp===x.id).length]); rows.push([{id:'',name:'No status',color:'grey'}, open.filter(l=>!l.temp).length]); return `<div class="bars">${rows.map(([x,v])=>`<div class="bar-row"><span>${x.id?statusChip(x.id):'<span class="chip">No status</span>'}</span><span class="track"><span class="fill" style="width:${v/tot*100}%"></span></span><span class="v">${v} · ${Math.round(v/tot*100)}%</span></div>`).join('')}</div>`; })()}</div>
    <div class="card"><h3 style="font-size:16px;margin-bottom:12px">This week's touches</h3>
      <div class="kpis" style="grid-template-columns:1fr 1fr"><div class="kpi"><div class="n mono ok">${doneW}</div><div class="l">Done</div></div><div class="kpi"><div class="n mono no">${ndW}</div><div class="l">Not done</div></div></div>
      <div class="bars" style="margin-top:12px">${byCh.map(([c,v])=>`<div class="bar-row" style="grid-template-columns:100px minmax(0,1fr) 40px"><span>${c}</span><span class="track"><span class="fill violet" style="width:${v/maxCh*100}%"></span></span><span class="v">${v}</span></div>`).join('')}</div></div>
    <div class="card wide"><h3 style="font-size:16px;margin-bottom:12px">Lead quality by source</h3>
      <div class="tablewrap" style="border:none"><table><thead><tr><th>Source</th><th>Leads</th><th>Contacted</th><th>Registered</th><th>Conversion</th><th>Junk / unreachable</th></tr></thead><tbody>
      ${Object.entries(m.bySource).sort((a,b)=>b[1].n-a[1].n).map(([s,b])=>`<tr><td>${esc(s)}</td><td class="mono">${b.n}</td><td class="mono">${m.pctf(b.c,b.n)}</td><td class="mono">${b.r}</td><td class="mono">${m.pctf(b.r,b.n)}</td><td class="mono ${b.j?'no':''}">${b.j}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No leads yet.</td></tr>'}
      </tbody></table></div><div class="hint" style="margin-top:8px">Share this table with marketing every week.</div></div>
    <div class="card wide"><h3 style="font-size:16px;margin-bottom:12px">Counsellors</h3>
      <div class="tablewrap" style="border:none"><table><thead><tr><th>Counsellor</th><th>Role</th><th>Leads owned</th><th>Touches this week</th><th>Registered</th><th>XP this week</th><th>Streak</th><th>Level</th></tr></thead><tbody>
      ${coun.map(r=>`<tr><td>${esc(r.c.name||'Unnamed')}${r.c.active===false?' <span class="muted small">(inactive)</span>':''}</td><td>${esc(r.c.role||'')}</td><td class="mono">${r.leads}</td><td class="mono">${r.wk}</td><td class="mono">${r.reg}</td><td class="mono">${r.xp}</td><td class="mono">${streakOf(r.c.id)} d</td><td>${esc(levelFor(xpOf(r.c.id)).name)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Add counsellors in Setup.</td></tr>'}
      </tbody></table></div></div>
  </div>`;
}

/* ================= insights ================= */
function spark(arr){ const w=96,h=24,max=Math.max(1,...arr); const pts=arr.map((v,i)=>[i*(w/(arr.length-1)), h-3-(v/max)*(h-6)]); const last=pts[pts.length-1]; return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Last 8 weeks: ${arr.join(', ')}"><polyline points="${pts.map(p=>p.map(x=>x.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" opacity=".55"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.5" fill="currentColor"/></svg>`; }
const pctS = (a,b) => b ? Math.round(a/b*100)+'%' : '—';
function insightData(){
  const now=Date.now(), per=S.iPeriod;
  const since = per==='7'?now-7*D : per==='30'?now-30*D : per==='90'?now-90*D : per==='month'? new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime() : 0;
  let L = leadList().filter(l=>(l.createdAt||0)>=since);
  if(S.iSource) L=L.filter(l=>(l.source||'')===S.iSource);
  if(S.iCourse) L=L.filter(l=>(leadCourse(l)||{}).id===S.iCourse);
  if(S.iCoun) L=L.filter(l=>cid(l.counsellor)===S.iCoun);
  const talked = L.filter(l=>(l.log||[]).some(t=>t.done && t.ch!=='X') || (l.concerns||[]).length);
  const base = talked.length;
  const regAll = L.filter(l=>l.stage==='REG').length, overall = L.length ? regAll/L.length : 0;
  const wk0 = startOfWeek();
  const rows = concernsList().map(c=>{
    const ls = L.filter(l=>(l.concerns||[]).some(x=>x.id===c.id)); const items = ls.map(l=>({...l.concerns.find(x=>x.id===c.id), lead:l}));
    const regd = ls.filter(l=>l.stage==='REG').length, closed = ls.filter(l=>l.stage==='CLS').length, resolved = items.filter(x=>x.status==='resolved').length;
    const src={}; ls.forEach(l=>{ const k=l.source||'Unknown'; src[k]=(src[k]||0)+1; }); const topSrc = Object.entries(src).sort((a,b)=>b[1]-a[1])[0]||null;
    const crs={}; ls.forEach(l=>{ const k=courseName(l)||'No course'; crs[k]=(crs[k]||0)+1; });
    const weeks = Array.from({length:8},(_,i)=>{ const st=wk0-(7-i)*7*D, en=st+7*D; return items.filter(x=>x.at>=st && x.at<en).length; });
    return {c, n:ls.length, ls, items, regd, closed, resolved, conv: ls.length? regd/ls.length : 0, src, crs, topSrc, weeks};
  }).sort((a,b)=>b.n-a.n);
  const withC = L.filter(l=>(l.concerns||[]).length), withoutC = talked.filter(l=>!(l.concerns||[]).length);
  const convWith = withC.length ? withC.filter(l=>l.stage==='REG').length/withC.length : null;
  const convWithout = withoutC.length ? withoutC.filter(l=>l.stage==='REG').length/withoutC.length : null;
  const totalItems = rows.reduce((s,r)=>s+r.n,0), resolvedItems = rows.reduce((s,r)=>s+r.resolved,0);
  const pc={}; L.forEach(l=>{ const ids=[...new Set((l.concerns||[]).map(x=>x.id))].sort(); for(let i=0;i<ids.length;i++) for(let j=i+1;j<ids.length;j++){ const k=ids[i]+'|'+ids[j]; pc[k]=(pc[k]||0)+1; } });
  const pairs = Object.entries(pc).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const coun = counsellors().map(c=>{ let raised=0, res=0, conv=0; L.forEach(l=>(l.concerns||[]).forEach(x=>{ if(cid(x.by)===c.id) raised++; if(x.status==='resolved' && cid(x.resolvedBy)===c.id) res++; })); const mine=L.filter(l=>cid(l.counsellor)===c.id && (l.concerns||[]).length); conv=mine.filter(l=>l.stage==='REG').length; return {c, raised, res, withC:mine.length, conv}; }).filter(r=>r.raised||r.res||r.withC);
  return {L, talked, base, overall, rows, withC, convWith, convWithout, totalItems, resolvedItems, pairs, coun};
}
function nyxInsights(d){
  const out=[]; const used=d.rows.filter(r=>r.n>0);
  if(!used.length) return ['No concerns are marked yet. When a lead mentions money, location, relocation or anything else, tap it under Remarks. Clear patterns appear after 20–30 conversations.'];
  const top=used[0]; out.push(`${top.c.name} is the most common concern: ${top.n} of ${d.base||d.L.length} leads talked to (${pctS(top.n,d.base||d.L.length)}).`);
  if(used[1]) out.push(`Next come ${used.slice(1,3).map(r=>`${r.c.name.toLowerCase()} (${r.n})`).join(' and ')}.`);
  const hard = used.filter(r=>r.n>=3).sort((a,b)=>a.conv-b.conv)[0];
  if(hard && d.overall>0 && hard.conv < d.overall) out.push(`Leads with a ${hard.c.name.toLowerCase()} concern register at ${pctS(hard.regd,hard.n)}, against ${Math.round(d.overall*100)}% overall. This is the concern costing you the most admissions; practise the answer for it.`);
  const handled = used.filter(r=>r.n>=3 && r.resolved).sort((a,b)=>b.resolved/b.n-a.resolved/a.n)[0];
  if(handled) out.push(`${handled.c.name} is handled best: ${pctS(handled.resolved,handled.n)} resolved. Read "What worked" below and share it with the team.`);
  if(top.topSrc && top.n>=4 && top.topSrc[1]/top.n>=0.5) out.push(`Most ${top.c.name.toLowerCase()} concerns (${top.topSrc[1]} of ${top.n}) come from ${top.topSrc[0]} leads. Share this with marketing.`);
  if(d.pairs[0] && d.pairs[0][1]>=2){ const [a,b]=d.pairs[0][0].split('|'); out.push(`${concernName(a)} and ${concernName(b)} often come together (${d.pairs[0][1]} leads). Prepare one answer that covers both.`); }
  return out.slice(0,5);
}
function backfillFind(){
  const out=[]; leadList().forEach(l=>{ const have=new Set((l.concerns||[]).map(c=>c.id)); const found={};
    const texts=[...(l.remarks||[]).map(r=>({text:r.text,by:r.by,t:r.t})), ...(l.notes?[{text:l.notes,by:'',t:l.createdAt}]:[]), ...(l.log||[]).filter(t=>t.note).map(t=>({text:t.note,by:t.by,t:t.t}))];
    texts.forEach(x=>detectConcerns(x.text).forEach(id=>{ if(!have.has(id) && !found[id]) found[id]=x; }));
    const ids=Object.keys(found); if(ids.length) out.push({l, found}); });
  return out;
}
async function backfillRun(){
  const list=backfillFind(); let n=0;
  for(const {l,found} of list){ const x=plain(l); Object.entries(found).forEach(([id,src])=>{ if(addConcernTo(x, id, src.text, src.by||meId())){ const c=x.concerns[x.concerns.length-1]; c.at=src.t||Date.now(); n++; } }); if(!(await store.saveLead(x))) break; }
  toast(`Marked ${n} concern${n===1?'':'s'} from earlier remarks`, 0, true);
}
function viewInsights(){
  const d = insightData(), base = d.base || d.L.length, max = Math.max(1, ...d.rows.map(r=>r.n));
  const open = S.iOpen && d.rows.find(r=>r.c.id===S.iOpen);
  const sel = (id, cur, opts) => `<select id="${id}">${opts.map(([v,t])=>`<option value="${esc(v)}" ${cur===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const delta = r => { if(!r.n || !d.L.length) return '<span class="muted">—</span>'; const diff=Math.round((r.conv-d.overall)*100); return `<span class="${diff<0?'delta-down':diff>0?'delta-up':''}">${diff>0?'+':''}${diff} pts</span>`; };
  let detail = '';
  if(open){
    const worked = open.items.filter(x=>x.status==='resolved' && x.how).sort((a,b)=>(b.resolvedAt||0)-(a.resolvedAt||0)).slice(0,8);
    const said = open.items.filter(x=>x.note).sort((a,b)=>b.at-a.at).slice(0,6);
    const srcRows = Object.entries(open.src).sort((a,b)=>b[1]-a[1]); const crsRows = Object.entries(open.crs).sort((a,b)=>b[1]-a[1]);
    const bar = (rows) => rows.length ? `<div class="bars">${rows.map(([k,v])=>`<div class="bar-row" style="grid-template-columns:150px minmax(0,1fr) 60px"><span>${esc(k)}</span><span class="track"><span class="fill" style="width:${v/open.n*100}%"></span></span><span class="v">${v} · ${pctS(v,open.n)}</span></div>`).join('')}</div>` : '<div class="hint">No data.</div>';
    detail = `<section class="card wide" id="ins-detail" style="display:grid;gap:16px">
      <div class="row" style="justify-content:space-between"><div><span class="steplbl">Concern deep-dive</span><h2 style="font-size:22px;margin-top:4px">${esc(open.c.name)}</h2><p class="small muted" style="margin-top:4px">${open.n} lead${open.n===1?'':'s'} · ${pctS(open.n,base)} of leads talked to · ${open.resolved} resolved · ${open.regd} registered · ${open.closed} closed</p></div><span class="row"><button class="btn" data-act="insight-leads" data-k="${esc(open.c.id)}">View these leads</button><button class="btn ghost" data-act="insight-open" data-k="${esc(open.c.id)}">Close</button></span></div>
      ${open.c.tackle?`<div class="nyx-card">${avatar()}<div><span class="who">Nyx · how to tackle it</span><div class="say" style="font-size:14px">${esc(open.c.tackle)}</div><div class="hint" style="margin-top:4px">Edit this answer in Setup → Concerns as the team learns what works.</div></div></div>`:''}
      <div class="grid2" style="align-items:start">
        <div><h3 style="font-size:15px;margin-bottom:10px">What worked</h3>${worked.length?`<div style="display:grid;gap:10px">${worked.map(x=>`<div class="quote">${esc(x.how)}<div class="hint">${esc(cName(x.resolvedBy))} · ${esc(x.lead.name)} · ${x.lead.stage==='REG'?'<b>Registered</b>':esc(STAGE_NAME[x.lead.stage]||'')}</div></div>`).join('')}</div>`:'<div class="hint">Nothing yet. When a counsellor marks this concern resolved, the way they handled it shows here.</div>'}</div>
        <div><h3 style="font-size:15px;margin-bottom:10px">What leads said</h3>${said.length?`<div style="display:grid;gap:10px">${said.map(x=>`<div class="quote">“${esc(x.note)}”<div class="hint">${esc(x.lead.name)} · ${esc(fmt(x.at,false))}</div></div>`).join('')}</div>`:'<div class="hint">No notes attached yet.</div>'}</div>
      </div>
      <div class="grid2" style="align-items:start"><div><h3 style="font-size:15px;margin-bottom:10px">By lead source</h3>${bar(srcRows)}</div><div><h3 style="font-size:15px;margin-bottom:10px">By course</h3>${bar(crsRows)}</div></div>
    </section>`;
  }
  return `<div class="pagehead"><div><h2>Insights</h2><p>The problems leads raise, how often, which ones cost admissions, and how counsellors solved them. Built from the concerns marked on every lead.</p></div><button class="btn" data-act="export">Export Excel CRM</button></div>
  <div class="filters">
    ${sel('i-period', S.iPeriod, [['all','All time'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],['month','This month']])}
    ${sel('i-src', S.iSource, [['','All sources'], ...(S.settings.sources||[]).map(x=>[x,x])])}
    ${sel('i-course', S.iCourse, [['','All courses'], ...courses().map(c=>[c.id,c.name||'Unnamed'])])}
    ${sel('i-coun', S.iCoun, [['','All counsellors'], ...counsellors().map(c=>[c.id,c.name||'Unnamed'])])}
  </div>
  ${(()=>{ const bf=backfillFind(); const cnt=bf.reduce((s,x)=>s+Object.keys(x.found).length,0); return cnt?`<div class="banner violet">Nyx found ${cnt} concern${cnt===1?'':'s'} in earlier remarks on ${bf.length} lead${bf.length===1?'':'s'} that ${cnt===1?'isn\'t':'aren\'t'} marked yet (${esc([...new Set(bf.flatMap(x=>Object.keys(x.found)))].map(concernName).join(', '))}). <button class="btn sm gold" data-act="backfill" ${S.readOnly?'disabled':''}>Mark them</button></div>`:''; })()}
  <section class="nyx-card">${avatar('lg')}<div style="flex:1"><span class="who">Nyx · what the data says</span><ul class="ins-list" style="margin-top:8px">${nyxInsights(d).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></section>
  <div class="dash">
    <div class="card wide"><div class="kpis">
      <div class="kpi"><div class="n mono">${d.base}</div><div class="l">Leads talked to</div><div class="s">of ${d.L.length} leads in this view</div></div>
      <div class="kpi"><div class="n mono">${pctS(d.withC.length, base)}</div><div class="l">Raised a concern</div><div class="s">${d.withC.length} leads</div></div>
      <div class="kpi"><div class="n" style="font-size:20px;line-height:1.5;letter-spacing:-.01em">${esc(d.rows[0]&&d.rows[0].n?d.rows[0].c.name:'—')}</div><div class="l">Most common concern</div><div class="s">${d.rows[0]&&d.rows[0].n?d.rows[0].n+' leads':''}</div></div>
      <div class="kpi"><div class="n mono">${pctS(d.resolvedItems, d.totalItems)}</div><div class="l">Concerns resolved</div><div class="s">${d.resolvedItems} of ${d.totalItems}</div></div>
      <div class="kpi"><div class="n mono">${d.convWith==null?'—':Math.round(d.convWith*100)+'%'}</div><div class="l">Join rate with a concern</div><div class="s">${d.convWithout==null?'':`vs ${Math.round(d.convWithout*100)}% without`}</div></div>
    </div></div>
    <div class="card wide rank"><div class="row" style="justify-content:space-between;margin-bottom:12px"><h3 style="font-size:16px">Concerns ranked</h3><span class="hint">Share of leads talked to · click a concern for the deep-dive</span></div>
      ${d.rows.some(r=>r.n)?'':'<div class="empty">No concerns marked yet in this view.</div>'}<div class="bars">${d.rows.filter(r=>r.n).map(r=>`<button class="bar-row" data-act="insight-open" data-k="${esc(r.c.id)}" aria-expanded="${S.iOpen===r.c.id}"><span>${esc(r.c.name)}</span><span class="track"><span class="fill" style="width:${r.n/max*100}%"></span></span><span class="v">${r.n} · ${pctS(r.n,base)}</span></button>`).join('')}</div></div>
    ${detail}
    <div class="card wide"><h3 style="font-size:16px;margin-bottom:12px">Concern by concern</h3>
      <div class="tablewrap" style="border:none"><table><thead><tr><th>Concern</th><th>Leads</th><th>% of leads</th><th>Resolved</th><th>Registered</th><th>Join rate</th><th>vs overall</th><th>Closed</th><th>Top source</th><th>Last 8 weeks</th></tr></thead><tbody>
      ${d.rows.filter(r=>r.n).map(r=>`<tr class="click" data-act="insight-open" data-k="${esc(r.c.id)}"><td><b>${esc(r.c.name)}</b></td><td class="mono">${r.n}</td><td class="mono">${pctS(r.n,base)}</td><td class="mono">${r.n?`${r.resolved} · ${pctS(r.resolved,r.n)}`:'—'}</td><td class="mono">${r.regd}</td><td class="mono">${r.n?pctS(r.regd,r.n):'—'}</td><td class="mono">${delta(r)}</td><td class="mono">${r.closed}</td><td>${r.topSrc?`${esc(r.topSrc[0])} <span class="hint">(${r.topSrc[1]})</span>`:'—'}</td><td>${spark(r.weeks)}</td></tr>`).join('')}
      ${d.rows.some(r=>r.n)?'':'<tr><td colspan="10" class="muted">No concerns marked yet.</td></tr>'}
      </tbody></table></div><div class="hint" style="margin-top:8px">${d.rows.some(r=>!r.n)?`Not raised yet: ${esc(d.rows.filter(r=>!r.n).map(r=>r.c.name).join(', '))}. `:''}Overall join rate in this view: ${Math.round(d.overall*100)}%. "vs overall" shows how much a concern lowers or raises the chance of joining.</div></div>
    <div class="card"><h3 style="font-size:16px;margin-bottom:12px">Concerns that come together</h3>${d.pairs.length?`<div class="bars">${d.pairs.map(([k,v])=>{ const [a,b]=k.split('|'); return `<div class="bar-row" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr) 40px"><span>${esc(concernName(a))} + ${esc(concernName(b))}</span><span class="track"><span class="fill" style="width:${v/d.pairs[0][1]*100}%"></span></span><span class="v">${v}</span></div>`; }).join('')}</div>`:'<div class="hint">Appears when leads raise more than one concern.</div>'}</div>
    <div class="card"><h3 style="font-size:16px;margin-bottom:12px">Counsellors and concerns</h3>${d.coun.length?`<div class="tablewrap" style="border:none"><table><thead><tr><th>Counsellor</th><th>Marked</th><th>Resolved</th><th>Leads with concerns</th><th>Of those registered</th></tr></thead><tbody>${d.coun.map(r=>`<tr><td>${esc(r.c.name||'Unnamed')}</td><td class="mono">${r.raised}</td><td class="mono">${r.res}</td><td class="mono">${r.withC}</td><td class="mono">${r.conv} · ${pctS(r.conv,r.withC)}</td></tr>`).join('')}</tbody></table></div><div class="hint" style="margin-top:8px">Who turns concerns into admissions? Pair new counsellors with them.</div>`:'<div class="hint">Fills in as counsellors mark and resolve concerns.</div>'}</div>
  </div>`;
}

/* ================= setup ================= */
const inp = (path, label, opts={}) => { let v = getPath(S.draft, path); if(opts.num && !v && !opts.zero) v=''; const id='sp-'+path.replace(/\./g,'-');
  const ctl = opts.type==='textarea' ? `<textarea id="${id}" data-sp="${path}" rows="2" placeholder="${esc(opts.ph||'')}">${esc(v??'')}</textarea>`
    : opts.options ? `<select id="${id}" data-sp="${path}">${opts.options.map(o=>{ const [val,txt]=Array.isArray(o)?o:[o,o]; return `<option value="${esc(val)}" ${String(v)===String(val)?'selected':''}>${esc(txt)}</option>`; }).join('')}</select>`
    : `<input id="${id}" data-sp="${path}" ${opts.num?'data-num="1" inputmode="decimal"':''} type="${opts.type||'text'}" value="${esc(v??'')}" placeholder="${esc(opts.ph||'')}">`;
  return `<div class="field" ${opts.span?`style="grid-column:span ${opts.span}"`:''}><label for="${id}">${label}</label>${ctl}${opts.hint?`<span class="hint">${opts.hint}</span>`:''}</div>`; };

function viewSetup(){
  if(!S.draft) S.draft = plain(S.settings);
  const d = S.draft, chk = setupChecks(normSettings(d)), done = chk.filter(c=>c.ok).length;
  const courseOpts = [['','Choose course…'], ...d.courses.map(c=>[c.id, c.name||'Unnamed course'])];
  const TABMAP = {course:'course', batch:'batch', fees:'batch', payment:'payment', links:'payment', team:'team'};
  if(!S.setupTab){ const first = chk.find(c=>!c.ok); S.setupTab = first ? TABMAP[first.k] : 'course'; }
  const st = S.setupTab;
  const SUBTABS = [['course','Courses'],['batch','Batches & fees'],['payment','Payment & links'],['team','Team'],['status','Lead statuses'],['concerns','Concerns'],['sources','Sources & targets'],['connect','Connections']];
  return `<div class="setup">
  <section class="nyx-hero"><div><span class="eyebrow">Setup · ${done} of ${chk.length} done</span><h2>${done===chk.length?'Everything is set.':'Set this up once.'}</h2><p>${done===chk.length?'Your courses, batches, fees and team are in place. Every script and WhatsApp message now uses these details. Change anything here when a new batch launches.':'Tell me about your courses, the batch you are launching, fees and your team. I will put these details into every script and WhatsApp message, so counsellors never type them again.'}</p></div><img src="${NYX_FULL}" alt="Nyx, the sapAIn guide, meditating"></section>
  <div class="card progress">
    <div class="row" style="justify-content:space-between"><div><h2 style="font-size:22px">Setup</h2><p class="small muted" style="margin-top:2px">Fill this once before counsellors start. Everything here is editable any time; every WhatsApp message and script reads from it.</p></div><span class="mono">${done} / ${chk.length} done</span></div>
    <div class="pbar"><span style="width:${done/chk.length*100}%"></span></div>
    <div class="steps">${chk.map(c=>`<a class="stepi ${c.ok?'done':''}" href="#setup" data-act="setup-tab" data-t="${TABMAP[c.k]}" style="text-decoration:none;color:inherit"><span class="dot ${c.ok?'ok':''}">${c.ok?'✓':'·'}</span><span><b>${esc(c.t)}</b><br><span class="hint">${esc(c.hint)}</span></span></a>`).join('')}</div>
  </div>
  <div class="subtabs" role="tablist" aria-label="Setup sections">${SUBTABS.map(([k,t])=>`<button class="pill" role="tab" data-act="setup-tab" data-t="${k}" aria-pressed="${st===k}" aria-selected="${st===k}">${t}</button>`).join('')}</div>

${st==='course' ? `  <section class="sec-card" id="sec-course">
    <header><div><h2>Courses</h2><p>What you teach. The course name, duration, outcomes and fee go into the call scripts and the first WhatsApp messages, so counsellors describe the course the same way.</p></div><button class="btn" data-act="sp-add" data-path="courses" data-kind="course">Add course</button></header>
    ${d.courses.map((c,i)=>`<div class="item">
      <div class="item-head"><h3>${esc(c.name||'New course')}</h3><button class="btn sm danger" data-act="sp-del" data-path="courses" data-i="${i}">Remove course</button></div>
      <div class="grid3">
        ${inp(`courses.${i}.name`,'Course name',{ph:'AI Integrated Advertising & Filmmaking',span:2})}
        ${inp(`courses.${i}.duration`,'Duration',{ph:'12 weeks'})}
        ${inp(`courses.${i}.mode`,'Mode',{options:['Offline','Online','Offline & online']})}
        ${inp(`courses.${i}.schedule`,'Class schedule',{ph:'Mon, Wed, Fri · 10 am–1 pm'})}
        ${inp(`courses.${i}.totalFee`,'Total course fee (₹)',{num:1,ph:'35000',hint:'Used when a lead has no payment plan yet.'})}
      </div>
      <div class="grid2">
        ${inp(`courses.${i}.outcomes`,'What students make / learn',{type:'textarea',ph:'3 AI ad films, a brand campaign, a portfolio'})}
        ${inp(`courses.${i}.support`,'Support after the course',{type:'textarea',ph:'Freelance guidance, portfolio review. Only what you really offer.'})}
        ${inp(`courses.${i}.requirements`,'Student requirements',{type:'textarea',ph:'Laptop with 16 GB RAM, Adobe apps'})}
        <div class="grid2" style="grid-template-columns:1fr">${inp(`courses.${i}.brochure`,'Brochure link',{ph:'https://…'})}${inp(`courses.${i}.sample`,'Student work link',{ph:'Instagram / YouTube / Drive'})}</div>
      </div>
    </div>`).join('') || '<div class="empty">No courses yet. Add your first course.</div>'}
  </section>` : ''}

${st==='batch' ? `  <section class="sec-card" id="sec-batch">
    <header><div><h2>Batches, fees & payment plans</h2><p>Each batch belongs to a course. Mark the one you're launching now: new leads join it by default and messages quote its name, start date, seats and fees. Payment plans set the instalment structure; the app works out each student's balance and due dates from them.</p></div><button class="btn" data-act="sp-add" data-path="batches" data-kind="batch">Add batch</button></header>
    ${d.batches.map((b,i)=>`<div class="item ${d.launchId===b.id?'launch':''}">
      <div class="item-head"><h3>${esc(b.name||'New batch')}</h3>
        <span class="row"><label class="radio"><input type="radio" name="launch" data-act="sp-launch" data-id="${esc(b.id)}" ${d.launchId===b.id?'checked':''}> Launching now</label><button class="btn sm danger" data-act="sp-del" data-path="batches" data-i="${i}">Remove batch</button></span></div>
      <div class="grid3">
        ${inp(`batches.${i}.courseId`,'Course',{options:courseOpts})}
        ${inp(`batches.${i}.name`,'Batch name',{ph:'January 2027 · Offline'})}
        ${inp(`batches.${i}.start`,'Start date',{type:'date'})}
        ${inp(`batches.${i}.timing`,'Days & timing',{ph:'Weekdays 10 am–1 pm'})}
        ${inp(`batches.${i}.mode`,'Mode',{options:['Offline','Online','Hybrid']})}
        ${inp(`batches.${i}.status`,'Status',{options:BATCH_STATUS})}
        ${inp(`batches.${i}.seats`,'Total seats',{num:1,ph:'30'})}
        ${inp(`batches.${i}.regFee`,'Registration fee to block a seat (₹)',{num:1,ph:'5000',hint:'Quoted in closing scripts and the payment message.'})}
      </div>
      <div class="grid2" style="align-items:start">
        <div class="steplbl" style="align-self:center">Payment plans</div>
        <div style="justify-self:end"><button class="btn sm" data-act="sp-add" data-path="batches.${i}.plans" data-kind="plan">Add payment plan</button></div>
      </div>
      ${(b.plans||[]).map((p,j)=>`<div class="plan">
        <div class="item-head"><div class="field" style="flex:1;min-width:200px">${inp(`batches.${i}.plans.${j}.name`,'Plan name',{ph:'3 instalments'})}</div><span class="row"><span class="mono small">Total ${money(planTotal(p))||'₹0'}</span><button class="btn sm danger" data-act="sp-del" data-path="batches.${i}.plans" data-i="${j}">Remove plan</button></span></div>
        <div class="parts">${(p.parts||[]).map((x,k)=>`<div class="part">
          ${inp(`batches.${i}.plans.${j}.parts.${k}.label`,'Payment',{ph:'Instalment 1'})}
          ${inp(`batches.${i}.plans.${j}.parts.${k}.amount`,'Amount (₹)',{num:1,ph:'15000'})}
          ${inp(`batches.${i}.plans.${j}.parts.${k}.days`,'Due after (days)',{num:1,zero:1,ph:k===0?'0':'30',hint:k===0?'0 = at registration':''})}
          <button class="btn sm ghost danger" data-act="sp-del" data-path="batches.${i}.plans.${j}.parts" data-i="${k}" aria-label="Remove payment">Remove</button>
        </div>`).join('')}</div>
        <div><button class="btn sm ghost" data-act="sp-add" data-path="batches.${i}.plans.${j}.parts" data-kind="part">Add payment</button></div>
      </div>`).join('') || '<div class="empty">No payment plans. Add at least one, e.g. "Full payment".</div>'}
    </div>`).join('') || '<div class="empty">No batches yet. Add the batch you are launching.</div>'}
  </section>` : ''}

${st==='payment' ? `  <section class="sec-card" id="sec-payment">
    <header><div><h2>Payment details</h2><p>How students pay. This text goes into the fees message and instalment reminders.</p></div></header>
    <div class="grid2">
      ${inp('payment.upi','UPI ID',{ph:'sapain@okbank'})}
      ${inp('payment.link','Payment link',{ph:'Razorpay / PhonePe link'})}
      ${inp('payment.bank','Bank transfer details',{type:'textarea',ph:'Account name, number, IFSC'})}
      ${inp('payment.note','Payment note',{type:'textarea',ph:'e.g. Fees once paid are non-refundable. GST extra.'})}
    </div>
  </section>` : ''}

${st==='payment' ? `  <section class="sec-card" id="sec-links">
    <header><div><h2>Links & office</h2><p>Used in visit confirmations, registration and community messages.</p></div></header>
    <div class="grid2">
      ${inp('academy.community','Community link',{ph:'https://chat.whatsapp.com/…'})}
      ${inp('academy.form','Registration form link',{ph:'https://forms.gle/…'})}
      ${inp('academy.meet','Google Meet link',{ph:'https://meet.google.com/…'})}
      ${inp('academy.address','Office address / map link',{ph:'Address or Google Maps link'})}
    </div>
  </section>` : ''}

${st==='team' ? `  <section class="sec-card" id="sec-team">
    <header><div><h2>Team</h2><p>Your admissions team. Each person signs in with their own ${HOSTED?'email and password':'Claude account'}, so follow-ups are always recorded under the right name.</p></div><button class="btn" data-act="sp-add" data-path="counsellors" data-kind="counsellor">Add counsellor</button></header>
    <div class="grid2" style="align-items:start">
      <div class="help"><b>Team heads</b><span>See Dashboard, Insights and Setup. Only they can change courses, fees, batches and payment plans, export or import the CRM, reassign or delete leads, and run the connections. ${HOSTED?'To make someone a team head, invite them below, then press Make team head.':'To make someone a team head, share the Lead Desk with them with edit access.'}</span></div>
      <div class="help"><b>Secret codes</b><span>Every counsellor gets a secret code (like SAP-K7Q4). Only team heads can see it: here, on the Dashboard's Team monitor, and in the Excel and Google Sheet exports. Use it to identify each counsellor in your own records. Press New code if one gets shared.</span></div>
      <div class="help"><b>Counsellors</b><span>See Today, Pipeline, the CRM sheet and the Guide, and work on their leads. They can change the name everyone sees with Rename, next to their name. ${HOSTED?'Add their email below, save, then press Send invite. They get an email, choose a password, and they are in.':'Share the Lead Desk with them so they can add to it but not edit it. When they first open it, they show up below for you to approve.'}</span></div>
    </div>
    ${Object.keys(S.reqs||{}).length?`<div class="item launch"><div class="item-head"><h3>Waiting to join</h3></div>${Object.values(S.reqs).map(r=>`<div class="row" style="justify-content:space-between;gap:10px;padding:6px 0">
      <span><b data-prof="${esc(r.uid)}">Someone</b> <span class="hint" data-prof-email="${esc(r.uid)}"></span><br><span class="hint">Asked ${esc(fmt(r.at))}</span></span>
      <span class="row"><select id="req-to-${esc(r.uid)}" aria-label="Link to"><option value="">Add as a new counsellor</option>${counsellors().filter(c=>!c.uid).map(c=>`<option value="${esc(c.id)}">Link to ${esc(c.name||'Unnamed')} (${leadList().filter(l=>cid(l.counsellor)===c.id).length} leads)</option>`).join('')}</select><button class="btn sm gold" data-act="req-approve" data-uid="${esc(r.uid)}">Approve</button><button class="btn sm ghost" data-act="req-decline" data-uid="${esc(r.uid)}">Decline</button></span></div>`).join('')}</div>`:''}
    ${d.counsellors.map((c,i)=>{ const owns = leadList().filter(l=>cid(l.counsellor)===c.id).length; return `<div class="item"><div class="grid3" style="grid-template-columns:1.6fr 1.2fr 1.7fr 1.3fr auto auto;align-items:end">
      ${inp(`counsellors.${i}.name`,'Name',{ph:'Full name'})}
      ${inp(`counsellors.${i}.phone`,'Phone',{ph:'98xxxxxxxx'})}
      ${inp(`counsellors.${i}.email`,'Email',{ph:'name@gmail.com',hint:'For the morning calendar reminder'})}
      ${inp(`counsellors.${i}.role`,'Role',{options:ROLES})}
      <label class="check" style="padding-bottom:8px"><input type="checkbox" data-sp-bool="counsellors.${i}.active" ${c.active!==false?'checked':''}> Active</label>
      ${owns? `<span class="hint" style="padding-bottom:10px">${owns} lead${owns===1?'':'s'}</span>` : `<button class="btn sm danger" data-act="sp-del" data-path="counsellors" data-i="${i}">Remove</button>`}
    </div><div class="row small" style="gap:8px;justify-content:space-between"><span class="row" style="gap:8px">${c.uid?`<span class="ok">✓</span><span>Signed in as <b data-prof="${esc(c.uid)}">…</b>${c.uid===S.uid?' (you)':''}</span>${HOSTED?hostedMemberControls(c):`<button class="btn sm ghost" data-act="sp-unlink" data-i="${i}">Unlink</button>`}`:(HOSTED?(c.email?`<button class="btn sm gold" data-act="ld-invite" data-id="${esc(c.id)}">Send invite to ${esc(c.email)}</button>`:'<span class="muted">Add their email above and save, then send the invite.</span>'):`<span class="muted">Not linked to an account yet. They're linked when you approve them above.</span>`)}${c.uid && S.names[c.uid] && S.names[c.uid]!==c.name ? `<span class="muted">· Shows as <b>${esc(S.names[c.uid])}</b> (they renamed themselves)</span>`:''}</span>
      <span class="row" style="gap:6px"><span class="muted">Secret code</span><span class="mono code-pill">${esc((S.codes||{})[c.id]||'…')}</span>${(S.codes||{})[c.id]?`<button class="btn sm ghost" data-act="code-copy" data-code="${esc(S.codes[c.id])}">Copy</button><button class="btn sm ghost" data-act="code-new" data-id="${esc(c.id)}">New code</button>`:''}</span></div></div>`; }).join('')}
    ${HOSTED?'':`<div class="item"><div class="item-head"><h3>Admin password</h3><button class="btn sm" data-act="pw-change">Change admin password</button></div><p class="small muted">Everyone who logs in as Admin uses this password. Counsellors log in by tapping their name. Anyone logged in stays in for up to ${SESSION_HOURS} hours, until they press Log out, or until they close the tab.</p></div>`}
    <div class="grid2">${inp('rules.counsellorsSeeAll','Counsellors can see',{options:[['','Only their own leads (and unassigned ones)'],['1','All leads']],hint:'Team heads always see every lead.'})}</div>
  </section>` : ''}

${st==='connect' ? `  <section class="sec-card" id="sec-connect">
    <header><div><h2>Connections</h2><p>Bring new leads in from email and keep a live CRM in Google Sheets. These use your own Gmail and Google connections in Claude, so only a team head runs them.</p></div></header>
    ${HOSTED?'<div class="banner">Gmail lead intake, the live Google Sheet and the morning calendar reminders are coming in the next update of the web version. Until then, use Export Excel CRM on the Dashboard.</div>':!mcpNs?'<div class="banner">Connections work when the Lead Desk is open on claude.ai, signed in as a team head.</div>':''}
    ${HOSTED?'':`
    <div class="item"><div class="item-head"><h3>Live CRM sheet</h3><span class="hint" id="conn-sheet">${connStatus('sheet')}</span></div>
      <div class="grid2">${inp('crm.sheetUrl','Google Sheet link',{ph:'https://docs.google.com/spreadsheets/d/…',hint:'Tabs: CRM, Follow-up log, Remarks, Concerns, Payments, Summary. The sheet is rewritten from the Lead Desk, so make changes here, not in the sheet.'})}
      <div style="display:grid;gap:8px;align-content:start;padding-top:22px"><label class="check"><input type="checkbox" data-sp-bool="crm.auto" ${d.crm&&d.crm.auto!==false?'checked':''}> Update the sheet automatically after every change</label></div></div>
      <div class="row">${sheetIdOf(d.crm&&d.crm.sheetUrl)?'':'<button class="btn gold" data-act="sheet-create">Create the CRM sheet in my Google Drive</button>'}<button class="btn" data-act="sheet-sync">Update the sheet now</button>${sheetIdOf(d.crm&&d.crm.sheetUrl)?`<a class="btn ghost" href="https://docs.google.com/spreadsheets/d/${esc(sheetIdOf(d.crm.sheetUrl))}/edit" target="_blank" rel="noopener">Open the sheet</a>`:''}</div>
    </div>
    <div class="item"><div class="item-head"><h3>New leads from email</h3><span class="hint" id="conn-mail">${connStatus('mail')}</span></div>
      <p class="small muted">Nyx reads each matching email in your Gmail, picks out the name, phone, email and course, skips anyone already in the Lead Desk, and gives the lead to the active counsellor with the fewest open leads.</p>
      ${inp('intake.query','Which emails are new leads (Gmail search)',{type:'textarea',ph:DEFAULT_INTAKE_Q,hint:'Leave empty to use the default shown. Tip: if your form or ad tool always sends from one address, use from:that@address.com.'})}
      <div class="row"><label class="check"><input type="checkbox" data-sp-bool="intake.auto" ${d.intake&&d.intake.auto!==false?'checked':''}> Check for new lead emails every 10 minutes while a team head has the Lead Desk open</label><button class="btn" data-act="intake-check">Check email now</button></div>
    </div>
    <div class="item"><div class="item-head"><h3>Morning calendar reminders</h3></div>
      <p class="small">Every morning at 9:30, each counsellor gets a Google Calendar reminder listing their follow-ups for the day, overdue leads and fees due. Add each counsellor's email under Team so their reminder reaches them.</p>
    </div>`}
  </section>` : ''}

${st==='status' ? `  <section class="sec-card" id="sec-status">
    <header><div><h2>Lead statuses</h2><p>How likely each lead is to join. Counsellors set it in one click on any lead, and the follow-up panel asks for it after real conversations. Rename, recolour or add your own (for example "Neutral" or "Follow up later").</p></div><button class="btn" data-act="sp-add" data-path="statuses" data-kind="status">Add status</button></header>
    ${(d.statuses||[]).map((x,i)=>{ const used=leadList().filter(l=>l.temp===x.id).length; return `<div class="item"><div class="grid3" style="grid-template-columns:1.2fr 1fr 3fr auto;align-items:end">
      ${inp(`statuses.${i}.name`,'Status name',{ph:'Positive'})}
      ${inp(`statuses.${i}.color`,'Colour',{options:Object.keys(STATUS_COLORS).map(c=>[c,c[0].toUpperCase()+c.slice(1)])})}
      ${inp(`statuses.${i}.meaning`,'What it means',{ph:'Interested and likely to join'})}
      ${used?`<span class="hint" style="padding-bottom:10px">${used} lead${used===1?'':'s'}</span>`:`<button class="btn sm danger" data-act="sp-del" data-path="statuses" data-i="${i}">Remove</button>`}
    </div><div class="row small"><span class="muted">Preview:</span><span class="chip">${sdot(STATUS_COLORS[x.color]||'#9a8cff')}${esc(x.name||'New status')}</span></div></div>`; }).join('')}
  </section>` : ''}

${st==='concerns' ? `  <section class="sec-card" id="sec-concerns">
    <header><div><h2>Concerns & how to tackle them</h2><p>The problems leads raise. Counsellors tap them on each lead; Insights counts them. Keywords let Nyx spot a concern in a remark automatically (comma-separated, lower case). "How to tackle it" is shown to the counsellor the moment a concern is marked; improve it as the team learns.</p></div><button class="btn" data-act="sp-add" data-path="concerns" data-kind="concern">Add concern</button></header>
    ${(d.concerns||[]).map((c,i)=>{ const used=leadList().filter(l=>(l.concerns||[]).some(x=>x.id===c.id)).length; return `<div class="item"><div class="grid3" style="grid-template-columns:1.2fr 2fr auto;align-items:end">
      ${inp(`concerns.${i}.name`,'Concern',{ph:'Money / fees'})}
      ${inp(`concerns.${i}.keys`,'Keywords Nyx listens for',{ph:'fee, money, loan, emi'})}
      ${used?`<span class="hint" style="padding-bottom:10px">${used} lead${used===1?'':'s'}</span>`:`<button class="btn sm danger" data-act="sp-del" data-path="concerns" data-i="${i}">Remove</button>`}
    </div>${inp(`concerns.${i}.tackle`,'How to tackle it',{type:'textarea',ph:'What should the counsellor say or offer?'})}</div>`; }).join('')}
  </section>` : ''}

${st==='sources' ? `  <section class="sec-card" id="sec-rules">
    <header><div><h2>Lead sources & targets</h2><p>Sources appear in the Add lead form and the source report for marketing.</p></div></header>
    <div class="grid3">
      <div class="field" style="grid-column:span 1"><label for="sp-sources">Lead sources (one per line)</label><textarea id="sp-sources" data-sp-lines="sources" rows="6">${esc((d.sources||[]).join('\n'))}</textarea></div>
      ${inp('rules.firstCallMin','First call within (minutes)',{num:1,ph:'15',hint:'New leads get their first follow-up time set this many minutes ahead.'})}
      ${inp('rules.dailyGoal','Daily follow-up goal per counsellor',{num:1,ph:'20',hint:'Fills the goal ring on Today.'})}
    </div>
    <h3 style="font-size:16px;margin-top:6px">Daily report</h3>
    <div class="grid3">
      ${inp('report.hour','Remind counsellors from (hour, 24h)',{num:1,ph:'18',hint:'From this hour, Today asks each counsellor to send their daily report. 18 = 6 pm.'})}
      ${inp('report.wa','Send reports to WhatsApp number',{ph:'91XXXXXXXXXX',hint:'Optional. Your number or the manager\'s, with country code. Leave empty to choose the chat in WhatsApp each time.'})}
    </div>
  </section>` : ''}

  <div class="savebar"><span class="small">${S.dirty?'<b style="color:var(--gold)">Unsaved changes</b> · Save to update messages and scripts for the whole team.':'All changes saved.'}</span><span class="row"><button class="btn ghost" data-act="sp-reset" ${S.dirty?'':'disabled'}>Discard</button><button class="btn gold" data-act="sp-save" ${S.dirty&&!S.readOnly?'':'disabled'}>Save setup</button></span></div>
  </div>`;
}
function refreshSaveBar(){ const sb=$('.savebar'); if(!sb) return; sb.querySelector('.small').innerHTML = S.dirty?'<b style="color:var(--gold)">Unsaved changes</b> · Save to update messages and scripts for the whole team.':'All changes saved.'; sb.querySelectorAll('button').forEach(b=>{ b.disabled = !S.dirty || (b.dataset.act==='sp-save' && S.readOnly); }); }

/* ================= guide ================= */
function viewGuide(){
  const order = ['F1','R1','F2','F3','CNV','REG','CLS'];
  const resultsFor = k => { const seen=new Set(), out=[]; const chans = k==='F1'?['C','M'] : k==='F2'?['C','V'] : k==='R1'||k==='F3'||k==='CNV'?['C']:[]; chans.forEach(ch=>outcomes({stage:k,recTries:0},ch).forEach(o=>{ if(!seen.has(o.label)){ seen.add(o.label); out.push(o); } })); return out; };
  const sec = (title, body, open) => `<details class="help" style="background:var(--bg)" ${open?'open':''}><summary>${title}</summary><div style="margin-top:10px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px">${body}</div></details>`;
  const table = (head, rows) => `<div class="tablewrap"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td style="white-space:normal;${i===r.length-1?'min-width:240px':''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<section class="nyx-hero"><div><span class="eyebrow">Guide · the counsellor playbook</span><h2>How every lead moves</h2><p>Three follow-ups, one clear next step each time. This page follows the counsellor playbook. The same help appears inside every lead, and you can ask me anything with "Ask Nyx".</p><a class="btn" style="margin-top:14px" href="${PLAYBOOK_URL}" target="_blank" rel="noopener">Open the full playbook</a></div><img src="${NYX_FULL}" alt="Nyx, the sapAIn guide, meditating"></section>
  <div class="card" style="display:grid;grid-template-columns:minmax(0,1fr);gap:14px">
    <h2 style="font-size:20px">How it works</h2>
    <ol style="margin:0;padding-left:20px;display:grid;gap:8px">${order.slice(0,5).map(k=>`<li><b>${esc(STAGE_NAME[k])}</b> <span class="muted">· ${esc(STAGE_HELP[k].goal)}</span></li>`).join('')}</ol>
    <div class="grid2">
      <div class="help"><b class="ok">Done</b><span>You really spoke, or got a reply, a booking, a decision or a payment.</span></div>
      <div class="help"><b class="no">Not done</b><span>No answer, call cut, not delivered, not seen, or no-show. The attempt is still recorded.</span></div>
    </div>
    <div><h3 style="font-size:16px;margin-bottom:8px">Five golden rules</h3><ol style="margin:0;padding-left:20px;display:grid;gap:6px">${GOLDEN.map(g=>`<li>${esc(g)}</li>`).join('')}</ol></div>
    <div><h3 style="font-size:16px;margin-bottom:8px">When to follow up</h3>${table(['Step','When'],[['First follow-up',`Within ${num(S.settings.rules.firstCallMin)||15} minutes of the lead coming in, same day at the latest`],['Recovery','3 tries over 2 days, at different times of day'],['Second follow-up','1 to 2 days after the first follow-up'],['Third follow-up','2 to 3 days after the second, or on the date the lead gave'],['Decide to close','7 days after the lead came in, if nothing has moved']])}</div>
  </div>
  <div class="card" style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px">
    <h2 style="font-size:20px">Step by step</h2>
    <p class="small muted">Tap a step to see what to do and what each result means.</p>
    ${sec('Before the first call', `<ul style="margin:0;padding-left:18px;display:grid;gap:4px">${PREP.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${table(['Details to collect','Example'],[['Studying, working or freelancing','Final-year BCom student'],['Why they are interested','Wants to make AI ads for brands'],['Tools they have used','Photoshop a little, no AI tools'],['Goal in 6 months','Freelance projects'],['Offline or online','Offline, weekends preferred'],['Who decides on fees','Father']])}`)}
    ${order.map(k=>{ const h=STAGE_HELP[k]; const rs=resultsFor(k); const sc = k==='F1'?SCRIPTS.F1C : k==='R1'?SCRIPTS.R1C : k==='F2'?SCRIPTS.F2C.concat(SCRIPTS.F2V) : k==='F3'?SCRIPTS.F3C : k==='CNV'?SCRIPTS.CNVC : null;
      let body = `<dl style="margin:0"><dt>Goal</dt><dd>${esc(h.goal)}</dd>${h.done!=='—'?`<dt>Done means</dt><dd>${esc(h.done)}</dd>`:''}${h.notdone!=='—'?`<dt>Not done</dt><dd>${esc(h.notdone)}</dd>`:''}<dt>What next</dt><dd>${esc(h.next)}</dd><dt>Tip</dt><dd>${esc(h.tip)}</dd></dl>`;
      if(rs.length) body += table(['What happened','Counts as','What to do next'], rs.map(o=>[esc(o.label), `<span class="${o.done?'ok':'no'}">${o.done?'Done':'Not done'}</span>`, esc(o.help||'')]));
      if(k==='R1') body += table(['Why it failed','What to do'], REACH.map(x=>[esc(x[1]), esc(x[2])]));
      if(k==='CNV') body += `<div><b>Registration checklist</b><ul style="margin:6px 0 0;padding-left:18px">${REG_CHECK.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;
      if(k==='CLS') body += table(['Reason for closing','What happens next'], CLOSE_CODES.map(([c,t])=>[esc(t), esc(CLOSE_NEXT[c]||'')]));
      if(sc) body += `<div class="script">${sc.map(([hh,t])=>`<div><b>${esc(hh)}</b><br>${esc(fill(t,{name:'{Name}'}))}</div>`).join('')}</div>`;
      return sec(esc(STAGE_NAME[k]), body); }).join('')}
  </div>
  <div class="card" style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px">
    <h2 style="font-size:20px">Handling objections</h2>
    <p class="small muted">Listen fully, agree it's a fair point, ask one question, then answer with a fact or an option. Never argue and never pressure. When you pick a reason in a follow-up, the answer appears there too.</p>
    ${table(['They say','You say'], OBJ.map(x=>[esc(x[1]), esc(x[2])]))}
    <p class="small"><b>Rule:</b> only promise what sapAIn really offers. If you're not sure, say "Let me confirm and get back to you today", and do it.</p>
  </div>
  <div class="card" style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px">
    <h2 style="font-size:20px">Daily routine and weekly review</h2>
    ${table(['Time','What to do'],[['9:30 – 10:00','Check new leads, today\'s follow-ups and anyone who promised a decision today'],['10:00 – 12:30','First follow-up calls for new leads, then second follow-up calls'],['12:30 – 1:00','Send all pending WhatsApp messages'],['2:00 – 4:00','Office visits and Google Meets; third follow-up calls'],['4:00 – 5:00','Recovery tries, payments and registrations'],['6:00 – 8:00 (if on shift)','Evening calls for students and working leads'],['End of day','Every open lead has a next follow-up date. Send your daily report: Today → Daily report.']])}
    <div><b>Weekly review (30 minutes)</b><ol style="margin:6px 0 0;padding-left:20px;display:grid;gap:4px"><li>This week's numbers compared with last week (Dashboard).</li><li>The top 3 reasons for "no" and the top concerns (Insights).</li><li>Lead quality by source, to share with marketing.</li><li>Listen to two calls together: one that worked, one that didn't.</li><li>Pick one script or message to improve next week.</li></ol></div>
  </div>
  <div class="grid2" style="align-items:start">
    <div class="card"><h3 style="font-size:17px;margin-bottom:8px">Lead status</h3>
      <p class="small muted" style="margin-bottom:10px">How likely the lead is to join. Change it from the dropdown at the top of any lead.</p>
      <div style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px">${statuses().map(x=>`<div class="row" style="gap:10px">${statusChip(x.id,true)}<span class="small">${esc(x.meaning)}</span></div>`).join('')}</div></div>
    <div class="card"><h3 style="font-size:17px;margin-bottom:8px">Concerns</h3>
      <p class="small muted" style="margin-bottom:10px">Problems a lead raises. Mark them under "Remarks & concerns". When you solve one, write how. Insights shows the patterns.</p>
      <div class="row" style="gap:6px">${concernsList().map(c=>`<span class="chip">${esc(c.name)}</span>`).join('')}</div></div>
  </div>
  <div class="card"><h3 style="font-size:17px;margin-bottom:8px">Who can do what</h3>
    ${table(['','Team head','Counsellor'],[['Today, Pipeline, CRM sheet, Guide','Yes','Yes (their own leads)'],['Log follow-ups, remarks, concerns, payments','Yes','Yes'],['Add a lead','Yes','Yes, for themselves'],['Dashboard and Insights','Yes','No'],['Setup: courses, fees, batches, payment plans, team','Yes','No'],['Reassign or delete leads, export or import Excel','Yes','No'],['Email intake and the Google Sheet','Yes','No']])}
    <p class="small muted" style="margin-top:8px">${HOSTED?'Team heads are the people an admin marks as team head under Setup → Team. Everyone else is invited there as a counsellor.':'Team heads are the owner and anyone given edit access to the Lead Desk. Everyone else works as a counsellor once a team head approves them under Setup → Team.'}</p></div>
  <section class="nyx-card">${avatar('lg')}<div style="flex:1"><span class="who">Still unsure?</span><div class="say">Ask me in plain words, in English or Malayalam: "How do I record a payment?" or "What should I do if the call gets cut?"</div></div><button class="btn gold" data-act="chat-open">Ask Nyx</button></section>`;
}
/* ================= drawer ================= */
function renderDrawer(){
  const root=$('#drawer-root');
  document.body.classList.toggle('drawer-open', !!(S.open && S.leads[S.open]));
  const l = S.open && S.leads[S.open];
  if(!l){ root.innerHTML=''; lastOpenStamp=null; return; }
  lastOpenStamp = l.updatedAt;
  const st=S.settings, e=S.edit||l;
  const opts = (arr, cur) => arr.map(v=>`<option ${v===cur?'selected':''}>${esc(v)}</option>`).join('');
  const withCur = (arr,cur) => cur && !arr.includes(cur) ? [...arr,cur] : arr;
  const eCourse = e.courseId || (leadCourse(l)||{}).id || '';
  const b = leadBatch(l), tab = S.dtab || 'follow';
  const nRem = (l.remarks||[]).length, nCon = openConcerns(l).length, wa = waNumber(l.wa||l.phone);
  const cur = statusById(l.temp);
  const tabBtn = (k, label, extra='') => `<button role="tab" data-act="dtab" data-t="${k}" aria-selected="${tab===k}">${label}${extra}</button>`;
  let body = '';
  if(tab==='follow') body = `${contextHTML(l)}${isOpenLead(l) ? wizardHTML(l) : closedHTML(l)}${(l.stage==='CNV'||l.stage==='REG') ? feeHTML(l) : ''}`;
  else if(tab==='remarks') body = remarksHTML(l);
  else body = `<section class="sec"><h3>Lead details</h3>
        <div class="grid2">
          ${fieldIn('name','Name',e.name)}${fieldIn('phone','Phone',e.phone)}
          ${fieldIn('wa','WhatsApp (if different)',e.wa)}${fieldIn('email','Email',e.email)}
          <div class="field"><label for="ed-source">Source</label><select id="ed-source" data-edit="source">${opts(withCur(st.sources||[],e.source),e.source)}</select></div>
          <div class="field"><label for="ed-course">Course</label><select id="ed-course" data-edit="courseId">${courses().map(c=>`<option value="${esc(c.id)}" ${c.id===eCourse?'selected':''}>${esc(c.name||'Unnamed')}</option>`).join('')}</select></div>
          <div class="field"><label for="ed-batch">Batch</label><select id="ed-batch" data-edit="batchId"><option value="">No batch</option>${batches().filter(x=>!eCourse||x.courseId===eCourse).map(x=>`<option value="${esc(x.id)}" ${x.id===(e.batchId||'')?'selected':''}>${esc(x.name||'Unnamed')} · ${esc(fmtDay(x.start))}</option>`).join('')}</select></div>
          <div class="field"><label for="ed-mode">Mode</label><select id="ed-mode" data-edit="mode">${opts(['Not decided','Offline','Online'],e.mode)}</select></div>
          <div class="field"><label for="ed-occ">Currently</label><select id="ed-occ" data-edit="occupation">${opts(['','Student','Working','Freelancer','Business owner','Other'],e.occupation)}</select></div>
          <div class="field"><label for="ed-coun">Counsellor</label><select id="ed-coun" data-edit="counsellor" ${isHead()?'':'disabled title="Only a team head can reassign leads"'}><option value="">Unassigned</option>${counsellors().filter(c=>c.active!==false||c.id===cid(e.counsellor)).map(c=>`<option value="${esc(c.id)}" ${c.id===cid(e.counsellor)?'selected':''}>${esc(c.name||'Unnamed')}</option>`).join('')}</select></div>
          <div class="field"><label for="ed-next">Next follow-up</label><input id="ed-next" type="datetime-local" data-edit="nextAtInput" value="${esc(e.nextAtInput!==undefined?e.nextAtInput:toInput(l.nextAt))}"></div>
          <div class="field"><label>Lead ID · last result</label><div class="row" style="min-height:38px"><span class="mono small">${esc(l.no||'')}</span><span class="res">${esc(codeLabel(l.code))}</span></div></div>
        </div>
        <div class="row" style="margin-top:12px;justify-content:space-between">
          <button class="btn gold" data-act="save-edit">Save details</button>
          <span class="row">${isOpenLead(l)?`<button class="btn sm" data-act="close-lead">Close lead</button>`:''}${isHead()?'':'<!--'}<button class="btn sm danger" data-act="delete-lead">Delete</button>${isHead()?'':'-->'}</span>
        </div>
        <div id="close-box"></div>
      </section>
      <section class="sec"><h3>History</h3>${timelineHTML(l)}</section>`;
  root.innerHTML = `<div class="scrim" data-act="close"></div>
  <aside class="drawer" role="dialog" aria-modal="true" aria-label="Lead ${esc(l.name)}">
    <div class="dh">
      <span class="close-x row" style="gap:4px"><button class="btn sm ghost" data-act="ask-nyx">${avatar('sm')} Ask Nyx</button><button class="btn sm ghost" data-act="close">Close</button></span>
      <h2>${esc(l.name)}</h2>
      <div class="row small" style="gap:8px">
        <span class="st">${esc(STAGE_NAME[l.stage]||l.stage)}</span>
        <label class="statsel" title="${esc(cur?cur.meaning:'How likely is this lead to join?')}">${sdot(cur?STATUS_COLORS[cur.color]:'var(--line-strong)')}<select id="hd-status" aria-label="Lead status"><option value="">No status</option>${statuses().map(x=>`<option value="${esc(x.id)}" ${l.temp===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
        <span class="mono">${esc(l.phone)}</span>
        ${wa?`<a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>`:''}
        ${isOpenLead(l)?`<span class="${urgency(l)==='over'?'no':'muted'}">Next: ${esc(isNew(l)?'call now':fmt(l.nextAt))}</span>`:''}
      </div>
      <div class="dtabs" role="tablist">
        ${tabBtn('follow', isOpenLead(l)?'Follow-up':esc(STAGE_NAME[l.stage]))}
        ${tabBtn('remarks','Remarks & concerns', nRem||nCon?`<span class="cnt">${nRem}${nCon?` · ${nCon} open`:''}</span>`:'')}
        ${tabBtn('details','Details & history')}
      </div>
    </div>
    <div class="db">${body}</div>
  </aside>`;
}
function contextHTML(l){
  const rows=[]; const lr=latestRemark(l); const oc=openConcerns(l);
  if(l.notes) rows.push(['About', esc(l.notes)]);
  if(oc.length) rows.push(['Concerns', esc(oc.map(c=>concernName(c.id)).join(', '))]);
  if(lr) rows.push(['Last said', `“${esc(lr.text)}” <span class="hint">· ${esc(fmt(lr.t,false))}</span>`]);
  rows.push(['Course', esc(courseName(l)||'—') + (leadBatch(l)?` · ${esc(leadBatch(l).name)}`:'')]);
  return `<section class="ctx" aria-label="What we know"><dl>${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><div><button class="btn sm ghost" data-act="dtab" data-t="remarks" style="padding:2px 6px;margin-left:-6px">Add a remark or concern</button></div></section>`;
}
function remarksHTML(l){
  const rm = S.rmk && S.rmk.id===l.id ? S.rmk : (S.rmk={id:l.id, text:'', tag:'Detail', about:undefined, all:false});
  const items = [...(l.remarks||[]).map(r=>({...r, kind:'remark'})), ...(l.log||[]).filter(t=>t.note && t.out!=='STATUS' && t.out!=='FEE').map(t=>({t:t.t, by:t.by, text:t.note, tag:(STAGE_NAME[t.stage]||t.stage)+' · '+t.code, kind:'log'}))].sort((a,b)=>b.t-a.t);
  const shown = rm.all ? items : items.slice(0,3);
  const about = rm.about!==undefined ? rm.about : (l.notes||'');
  return `<section class="remarks" aria-label="Remarks">
    <h3 style="font-size:16px">What we know about ${esc(firstName(l.name))}</h3>
    <div class="field"><label for="rm-about">About this lead</label><textarea id="rm-about" data-about="1" rows="2" placeholder="Background and situation, e.g. Final-year BCom student in Kochi, wants to move into AI ads, father decides on fees">${esc(about)}</textarea>
      ${rm.about!==undefined && rm.about!==(l.notes||'') ? `<div class="row" style="margin-top:6px"><button class="btn sm gold" data-act="save-about">Save</button><button class="btn sm ghost" data-act="cancel-about">Cancel</button></div>` : ''}</div>
    ${concernBlock(l, rm)}
    <div class="field"><label for="rm-text">Add a remark</label>
      <div class="row" style="gap:8px"><span class="hint">Type</span><select id="rm-type" aria-label="Remark type">${REMARK_TAGS.map(t=>`<option ${rm.tag===t?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
      <textarea id="rm-text" data-remark="1" rows="2" placeholder="What did they say? e.g. Likes the course but worried about weekday timing; will discuss with parents on Sunday">${esc(rm.text||'')}</textarea>
      <div id="rm-suggest">${suggestHTML(l)}</div>
      <div class="row"><button class="btn sm gold" data-act="add-remark" ${(rm.text||'').trim()&&!S.readOnly?'':'disabled'}>Add remark</button><span class="hint">Saved with your name and the time. Notes typed while logging a follow-up also appear here.</span></div>
    </div>
    ${items.length ? `<div class="rmk-list">${shown.map(r=>`<div class="rmk ${r.kind==='log'?'fromlog':''}"><div class="meta"><span class="tagc">${esc(r.tag||'Remark')}</span><span>${esc(cName(r.by)||'—')} · ${esc(fmt(r.t))}</span>${r.kind==='remark' && r.id && (cid(r.by)===meId()) ? `<button class="btn sm ghost danger" style="padding:0 6px;margin-left:auto" data-act="rmk-del" data-id="${esc(r.id)}">Delete</button>` : ''}</div><div class="txt">${esc(r.text)}</div></div>`).join('')}</div>
      ${items.length>3?`<button class="btn sm ghost" data-act="rmk-all">${rm.all?'Show fewer':'Show all '+items.length+' remarks'}</button>`:''}` : '<div class="empty" style="padding:10px">No remarks yet.</div>'}
  </section>`;
}
function concernBlock(l, rm){
  const lc = l.concerns||[]; const focus = rm.cfocus && lc.find(c=>c.id===rm.cfocus);
  let panel = '';
  if(focus){ const cd = concernById(focus.id)||{name:focus.id, tackle:''};
    panel = `<div class="concern-panel">
      <div class="row" style="justify-content:space-between"><b>${esc(cd.name)}</b><span class="chip">${focus.status==='resolved'?'Resolved':'Open'}</span></div>
      <div class="hint">Raised ${esc(fmt(focus.at))}${focus.by?' by '+esc(cName(focus.by)):''}${focus.note?` · “${esc(focus.note)}”`:''}</div>
      ${cd.tackle?`<div class="nyx-tip">${avatar('sm')}<div><b>How to tackle it</b><br>${esc(cd.tackle)}</div></div>`:''}
      ${focus.status!=='resolved' ? `<div class="field"><label for="c-how">How did you handle it? This teaches the whole team.</label><input id="c-how" data-chow="1" value="${esc(rm.chow||'')}" placeholder="e.g. Offered 3 instalments; she agreed to pay the registration fee"></div>
        <div class="row"><button class="btn sm gold" data-act="concern-resolve">Mark resolved</button><button class="btn sm ghost" data-act="concern-close">Done</button><button class="btn sm ghost danger" data-act="concern-remove" style="margin-left:auto">Remove (marked by mistake)</button></div>`
      : `<div class="small"><b>How it was handled:</b> ${esc(focus.how||'—')} <span class="hint">· ${esc(cName(focus.resolvedBy))}, ${esc(fmt(focus.resolvedAt))}</span></div><div class="row"><button class="btn sm" data-act="concern-reopen">Reopen</button><button class="btn sm ghost" data-act="concern-close">Done</button></div>`}
    </div>`; }
  const shownC = rm.addc || !lc.length ? concernsList() : concernsList().filter(c=>lc.some(x=>x.id===c.id));
  return `<div class="field"><label>Concerns <span class="hint">· every problem the lead mentions: money, location, relocation…</span></label>
    <div class="pills" role="group" aria-label="Concerns">${shownC.map(c=>{ const has=lc.find(x=>x.id===c.id); return `<button class="pill ${has&&has.status==='resolved'?'resolved':''}" data-act="concern" data-k="${esc(c.id)}" aria-pressed="${!!(has&&has.status!=='resolved')}" style="padding:3px 10px">${has?(has.status==='resolved'?'✓ ':''):'+ '}${esc(c.name)}</button>`; }).join('')}${lc.length?`<button class="pill" data-act="add-concern-toggle" style="padding:3px 10px;border-style:dashed">${rm.addc?'Show marked only':'+ Add concern'}</button>`:''}</div>
    ${panel || (lc.length?'<span class="hint">Tap a marked concern to see how to tackle it, or mark it resolved.</span>':'')}
  </div>`;
}
function suggestHTML(l){
  const rm=S.rmk||{}; const have=new Set((l.concerns||[]).map(c=>c.id)); const skip=new Set(rm.skip||[]);
  const ids = detectConcerns(rm.text).filter(id=>!have.has(id) && !skip.has(id));
  if(!ids.length) return '';
  return `<div class="sugg">${avatar('sm')}<span>Nyx noticed. These concerns will be marked when you add the remark:</span>${ids.map(id=>`<button class="chip" data-act="sugg-skip" data-k="${esc(id)}" title="Don't mark this">${esc(concernName(id))} ×</button>`).join('')}</div>`;
}
async function concernToggle(id){
  const l=S.leads[S.open]; if(!l) return;
  if((l.concerns||[]).some(c=>c.id===id)){ S.rmk.cfocus = S.rmk.cfocus===id ? null : id; S.rmk.chow=''; renderDrawer(); return; }
  if(!ensureMe(()=>concernToggle(id))) return;
  const n=plain(l); addConcernTo(n, id, '', meId());
  if(await store.saveLead(n)){ S.rmk.cfocus=id; S.rmk.chow=''; renderDrawer(); toast(`Concern marked: ${concernName(id)}`); }
}
async function concernUpdate(kind){
  const l=S.leads[S.open], rm=S.rmk; if(!l||!rm||!rm.cfocus) return; const n=plain(l); const c=(n.concerns||[]).find(x=>x.id===rm.cfocus); if(!c) return;
  if(kind==='resolve'){ c.status='resolved'; c.how=(rm.chow||'').trim(); c.resolvedAt=Date.now(); c.resolvedBy=meId(); }
  else if(kind==='reopen'){ c.status='open'; c.resolvedAt=null; }
  else if(kind==='remove'){ n.concerns=n.concerns.filter(x=>x.id!==rm.cfocus); }
  if(await store.saveLead(n)){ const nm=concernName(rm.cfocus); S.rmk.cfocus = kind==='reopen'?rm.cfocus:null; S.rmk.chow=''; renderDrawer(); toast(kind==='resolve'?`${nm} resolved. The team can learn from this.`:kind==='reopen'?`${nm} reopened`:`${nm} removed`, 0, kind==='resolve'); }
}
async function addRemark(){
  const l=S.leads[S.open], rm=S.rmk; if(!l||!rm) return;
  const text=(rm.text||'').trim(); if(!text) return;
  if(!ensureMe(()=>addRemark())) return;
  const n=plain(l); const have=new Set((n.concerns||[]).map(c=>c.id)); const skip=new Set(rm.skip||[]);
  const ids = detectConcerns(text).filter(id=>!have.has(id) && !skip.has(id));
  ids.forEach(id=>addConcernTo(n, id, text, meId()));
  n.remarks=[...(n.remarks||[]), {id:rid('r'), t:Date.now(), by:meId(), tag:rm.tag||'Detail', text, concerns:ids}];
  if(await store.saveLead(n)){ S.rmk={...rm, text:'', skip:[]}; renderDrawer(); toast(ids.length?`Remark added · marked ${ids.map(concernName).join(', ')}`:'Remark added'); }
}
async function saveAbout(){
  const l=S.leads[S.open], rm=S.rmk; if(!l||!rm||rm.about===undefined) return;
  const n=plain(l); n.notes=rm.about.trim();
  if(await store.saveLead(n)){ S.rmk={...rm, about:undefined}; renderDrawer(); toast('Saved'); }
}
async function deleteRemark(id){
  const l=S.leads[S.open]; if(!l) return; const n=plain(l); n.remarks=(n.remarks||[]).filter(r=>r.id!==id);
  if(await store.saveLead(n)){ renderDrawer(); toast('Remark deleted'); }
}
function fieldIn(k,label,v){ return `<div class="field"><label for="ed-${k}">${label}</label><input id="ed-${k}" data-edit="${k}" value="${esc(v||'')}"></div>`; }
function payExtra(l, w){ const amt=num(w&&w.amount); if(!(w&&w.out==='PAY')) return {paidnow:money(amt)}; const nf=feeOf({...l, payments:[...(l.payments||[]),{t:Date.now(),amount:amt}]}); return {paidnow:money(amt), paid:money(nf.paid)||'₹0', balance:money(nf.balance)||'₹0'}; }
function msgBlock(l, id, when, extra){ const t=TPL[id]; const txt=fill(t[1], l, when, extra); const wa=waNumber(l.wa||l.phone); return `<div><div class="muted small" style="margin-bottom:6px">${esc(t[0])}</div><div class="msg">${esc(txt)}</div><div class="msg-actions"><button class="btn sm" data-act="copy" data-tpl="${id}">Copy message</button>${wa?`<a class="btn sm" href="https://wa.me/${wa}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Send on WhatsApp</a>`:''}</div>${/\[\w+\]/.test(txt)?'<div class="hint" style="margin-top:6px">Words in [brackets] are missing from Setup. Fill them there once and every message updates.</div>':''}</div>`; }

function wizardHTML(l){
  const w = S.wiz && S.wiz.id===l.id ? S.wiz : (S.wiz={id:l.id});
  const h = STAGE_HELP[l.stage];
  const chans = STAGE_CH[l.stage]||[];
  const outs = w.ch ? outcomes(l, w.ch) : [];
  const out = outs.find(o=>o.key===w.out);
  const script = w.ch ? scriptFor(l.stage, w.ch) : null;
  const openTpl = w.ch==='M' ? OPEN_TPL[l.stage] : null;
  if(out && w.next===undefined && !out.pay){ if(out.date) w.next=''; else if(out.next) w.next=toInput(Date.now()+out.next); else w.next=''; }
  let payNext = null, payCode = out && out.code, payBal = 0;
  if(out && out.pay){ const f=feeOf(l); const amt=num(w.amount); const sim={...l, payments:[...(l.payments||[]),{t:Date.now(),amount:amt}], regAt:l.regAt}; const nf=feeOf(sim); payBal=nf.balance; payCode = nf.balance>0 ? 'CNV-PART' : 'CNV'; payNext = nf.nextDue; if(w.next===undefined || w.nextAuto){ w.next = toInput(nf.balance>0 && nf.nextDue ? nf.nextDue : Date.now()+2*H); w.nextAuto=true; } }
  const needsNext = out && out.to!=='CLS' && out.to!=='REG';
  const regOk = !(out && out.key==='REG') || (feeOf(l).paid>0);
  const canSave = out && (!out.reason || w.reason) && (!out.temp || w.temp) && (!needsNext || w.next) && (!out.checklist || (w.checks||[]).length===REG_CHECK.length) && (!out.pay || (num(w.amount)>0 && l.planId)) && regOk;
  const shownCode = out ? (out.pay ? payCode : out.code + (out.reason && w.reason ? w.reason : '')) : '';
  return `<section class="wiz" aria-label="Follow-up">
    <div class="row" style="justify-content:space-between"><h3>${esc(STAGE_NAME[l.stage])} · log a follow-up</h3>${l.stage==='R1'?`<span class="chip">Try ${(l.recTries||0)+1} of 3</span>`:''}</div>
    <details class="help" ${S.helpOpen?'open':''} data-act="help-toggle"><summary>${avatar('sm')}<span>Nyx · what this step is for</span></summary><dl><dt>Goal</dt><dd>${esc(h.goal)}</dd><dt>Done means</dt><dd>${esc(h.done)}</dd><dt>Not done</dt><dd>${esc(h.notdone)}</dd><dt>What next</dt><dd>${esc(h.next)}</dd><dt>Tip</dt><dd>${esc(h.tip)}</dd></dl></details>
    ${isNew(l)?`<details class="help" open><summary>Before you call · 2 minutes</summary><ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:4px">${PREP.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:''}
    <div><div class="steplbl">Step 1 · How are you reaching them?</div><div class="opts" style="margin-top:8px">${chans.map(c=>`<button class="pill" data-act="ch" data-ch="${c}" aria-pressed="${w.ch===c}" title="${esc(CH_HELP[c])}">${CH[c]}</button>`).join('')}</div>${w.ch?`<div class="hint" style="margin-top:6px">${esc(CH_HELP[w.ch])}</div>`:''}</div>
    ${w.ch ? `
      ${script?`<div><div class="steplbl">Step 2 · Say this</div><div class="script" style="margin-top:8px">${script.map(([hh,t])=>`<div><b>${esc(hh)}</b><br>${esc(fill(t,l))}</div>`).join('')}</div></div>`:''}
      ${openTpl?`<div><div class="steplbl">Step 2 · Send this</div><div style="margin-top:8px">${msgBlock(l, openTpl, l.nextAt)}</div></div>`:''}
      <div><div class="steplbl">Step 3 · What happened?</div><div class="opts" style="margin-top:8px">${outs.map(o=>`<button class="opt ${o.done?'done-opt':'nd-opt'}" data-act="out" data-out="${o.key}" aria-pressed="${w.out===o.key}"><span>${esc(o.label)}</span></button>`).join('')}</div></div>
    `:''}
    ${out ? `
      <div class="explain"><b>${esc(out.label)}:</b> ${esc(out.help||'')}</div>
      ${out.reason?`<div><div class="steplbl">Why? (required)</div><div class="pills" style="margin-top:8px">${(out.reason==='reach'?REACH:OBJ).map(([k,t])=>`<button class="pill" data-act="reason" data-r="${k}" aria-pressed="${w.reason===k}">${esc(t)}</button>`).join('')}</div>${w.reason&&REASON_DO[w.reason]?`<div class="explain" style="margin-top:8px"><b>${out.reason==='reach'?'What to do':'You say'}:</b> ${esc(REASON_DO[w.reason])}</div>`:''}</div>`:''}
      ${out.temp ? `<div><div class="steplbl">Lead status (required)</div><div class="pills" style="margin-top:8px">${statuses().map(x=>`<button class="pill" data-act="temp" data-t="${esc(x.id)}" aria-pressed="${w.temp===x.id}">${sdot(STATUS_COLORS[x.color])}${esc(x.name)}</button>`).join('')}</div><div class="hint" style="margin-top:6px">${w.temp&&statusById(w.temp)?`<b>${esc(statusById(w.temp).name)}:</b> ${esc(statusById(w.temp).meaning)}`:'How likely is this lead to join? Pick the status that fits after this conversation.'}</div></div>` : (out.autoStatus && statusById(out.autoStatus) ? `<div class="hint">Lead status will be set to <b>${esc(statusById(out.autoStatus).name)}</b>.</div>` : '')}
      ${out.pay?(l.planId?`<div class="grid3">
          <div class="field"><label for="wz-amt">Amount received (₹)</label><input id="wz-amt" data-wiz="amount" inputmode="decimal" value="${esc(w.amount||'')}" placeholder="${esc(String(feeOf(l).nextAmt||''))}"></div>
          <div class="field"><label for="wz-mode">Paid by</label><select id="wz-mode" data-wiz="pmode">${PAY_MODES.map(m=>`<option ${m===(w.pmode||'UPI')?'selected':''}>${m}</option>`).join('')}</select></div>
          <div class="field"><label for="wz-ref">Reference / receipt no.</label><input id="wz-ref" data-wiz="ref" value="${esc(w.ref||'')}" placeholder="UPI ref"></div>
        </div><div class="hint">After this payment: balance ${money(payBal)||'₹0'}${payBal>0&&payNext?` · next due ${fmt(payNext,false)}`:''}. This will be recorded as <b>${payCode==='CNV-PART'?'part paid':'fully paid'}</b>.</div>`
        : `<div class="banner">Choose a batch and payment plan in "Fee & payment" below first.</div>`):''}
      ${out.checklist?`<div><div class="steplbl">Registration checklist (all required)</div><div class="checklist" style="margin-top:8px">${REG_CHECK.map((c,i)=>`<label><input type="checkbox" data-act="check" data-i="${i}" ${(w.checks||[]).includes(i)?'checked':''}> ${esc(c)}</label>`).join('')}</div>${regOk?'':'<div class="banner" style="margin-top:8px">Record at least one payment before completing registration.</div>'}</div>`:''}
      ${needsNext?`<div class="field"><label for="wz-next" class="steplbl" style="color:var(--gold)">${esc(out.date||'Next follow-up')}</label><input id="wz-next" type="datetime-local" data-wiz="next" value="${esc(w.next||'')}"><span class="hint">${out.date?'Required. The lead appears in your queue at this time.':'Pre-filled from the playbook timing. Change it if you agreed a different time with the lead.'}</span></div>`:''}
      ${out.to==='CLS'?`<div class="hint">Lead moves to Closed (${esc(codeLabel(closeFromReason(w.reason),false).toLowerCase())}) and stays in the community.</div>`:''}
      <div class="field"><label for="wz-note">Note (optional)</label><input id="wz-note" data-wiz="note" value="${esc(w.note||'')}" placeholder="What they said, what you promised"></div>
      ${out.tpl?`<div><div class="steplbl">Step 4 · Send after this touch</div><div style="margin-top:8px">${msgBlock(l, out.tpl, fromInput(w.next), payExtra(l,w))}</div></div>`:''}
      <div class="row" style="justify-content:space-between">
        <span class="small">Moves to <b>${esc(STAGE_NAME[out.to])}</b> · <span class="${out.done?'ok':'no'}">${out.done?'Done':'Not done'}</span></span>
        <button class="btn gold" data-act="save-touch" ${canSave&&!S.readOnly?'':'disabled'}>Save follow-up</button>
      </div>
    `:''}
  </section>`;
}
function feeHTML(l){
  const b = leadBatch(l), f = feeOf(l);
  const bOpts = batches().filter(x=>!leadCourse(l) || x.courseId===(leadCourse(l)||{}).id);
  const w = S.wiz && S.wiz.id===l.id ? S.wiz : {};
  return `<section class="feebox">
    <div class="row" style="justify-content:space-between"><h3 style="font-size:16px">Fee & payment</h3>${f.balance===0&&f.paid>0?'<span class="chip ok">Fully paid</span>':''}</div>
    <div class="grid2">
      <div class="field"><label for="fee-batch">Batch</label><select id="fee-batch" data-fee="batchId"><option value="">Choose batch…</option>${bOpts.map(x=>`<option value="${esc(x.id)}" ${x.id===l.batchId?'selected':''}>${esc(x.name||'Unnamed')} · ${esc(fmtDay(x.start))}</option>`).join('')}</select></div>
      <div class="field"><label for="fee-plan">Payment plan</label><select id="fee-plan" data-fee="planId" ${b?'':'disabled'}><option value="">Choose plan…</option>${(b?b.plans:[]).map(p=>`<option value="${esc(p.id)}" ${p.id===l.planId?'selected':''}>${esc(p.name)} · ${money(planTotal(p))}</option>`).join('')}</select></div>
    </div>
    ${f.plan?`<div class="hint">${f.plan.parts.map(partText).map(esc).join(' · ')}</div>`:'<div class="hint">The plan decides the total fee, instalment amounts and due dates.</div>'}
    <div class="feenums"><div><b>${money(f.total)||'—'}</b><span>Total fee</span></div><div><b class="ok">${money(f.paid)||'₹0'}</b><span>Paid</span></div><div><b class="${f.balance?'no':''}">${money(f.balance)||'₹0'}</b><span>${f.balance&&f.nextDue?`Next: ${esc(f.nextLabel)} by ${fmt(f.nextDue,false)}`:'Balance'}</span></div></div>
    ${(l.payments||[]).length?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Amount</th><th>Paid by</th><th>Reference</th><th>Recorded by</th></tr></thead><tbody>${l.payments.map(p=>`<tr><td>${esc(fmt(p.t))}</td><td class="mono">${money(p.amount)}</td><td>${esc(p.mode||'')}</td><td>${esc(p.ref||'')}</td><td>${esc(cName(p.by))}</td></tr>`).join('')}</tbody></table></div>`:''}
    ${l.stage==='REG' && f.balance>0 ? `<div class="grid3" style="align-items:end">
        <div class="field"><label for="fp-amt">Record instalment (₹)</label><input id="fp-amt" data-wiz="amount" inputmode="decimal" placeholder="${esc(String(f.nextAmt||''))}" value="${esc(w.amount||'')}"></div>
        <div class="field"><label for="fp-mode">Paid by</label><select id="fp-mode" data-wiz="pmode">${PAY_MODES.map(m=>`<option ${m===(w.pmode||'UPI')?'selected':''}>${m}</option>`).join('')}</select></div>
        <div class="field"><label for="fp-ref">Reference</label><input id="fp-ref" data-wiz="ref" value="${esc(w.ref||'')}"></div>
      </div>
      <div class="row"><button class="btn gold" data-act="record-pay">Record payment</button><button class="btn" data-act="copy" data-tpl="M4C">Copy instalment reminder</button></div>` : ''}
  </section>`;
}
function closedHTML(l){
  const msg = l.stage==='REG' ? 'Registration completed. Welcome to sapAIn.' : `Closed: ${codeLabel(l.closeCode||'CLS-COM',false).toLowerCase()}. This lead stays in the community for workshops and future batches.`;
  const h = STAGE_HELP[l.stage];
  return `<section class="wiz"><h3>${esc(msg)}</h3><div class="hint">${esc(h.goal)} ${esc(h.next)}</div>${l.stage==='CLS'?`<div class="row"><button class="btn" data-act="reopen">Reopen as a new lead</button>${l.closeCode!=='CLS-DND'?`<button class="btn" data-act="copy" data-tpl="${l.closeCode==='CLS-NEXT'?'M5B':'M5A'}">Copy community message</button>`:''}</div>`:`<div class="row"><button class="btn" data-act="copy" data-tpl="M4B">Copy welcome message</button><button class="btn" data-act="copy" data-tpl="M4D">Copy referral message</button></div>`}</section>`;
}
function timelineHTML(l){
  const lg=(l.log||[]).slice().reverse();
  if(!lg.length) return '<div class="empty">No follow-ups yet. Start with a call.</div>';
  return `<div class="timeline">${lg.map(t=>`<div class="tl"><span class="dot ${t.done?'ok':'no'}">${t.done?'✓':'✗'}</span><div>
    <div><b>${esc(STAGE_NAME[t.stage]||t.stage)}</b> · ${esc(codeLabel(t.code,false))} ${statusChip(t.temp)}${t.amount?` <span class="mono ok">${money(t.amount)}</span>`:''}</div>
    <div class="when">${esc(fmt(t.t))} · ${esc(cName(t.by))}${t.xp?` · +${t.xp} XP`:''}${t.reason?` · ${esc(REASON_LABEL[t.reason]||t.reason)}`:''}</div>
    ${t.note?`<div class="note">${esc(t.note)}</div>`:''}</div></div>`).join('')}</div>`;
}






/* ================= hosted website: team accounts ================= */
function hostedMemberControls(c){
  const m = (S.members||[]).find(x=>x.user_id===c.uid); if(!m) return '';
  const me = c.uid===S.uid;
  return `<span class="chip">${m.active===false?'No access':m.role==='admin'?'Team head':'Counsellor'}</span>`+
    (me ? '' : `<button class="btn sm ghost" data-act="ld-role" data-uid="${esc(c.uid)}" data-role="${m.role==='admin'?'counsellor':'admin'}">${m.role==='admin'?'Make counsellor':'Make team head'}</button><button class="btn sm ghost" data-act="ld-active" data-uid="${esc(c.uid)}" data-on="${m.active===false?'1':''}">${m.active===false?'Give access back':'Remove access'}</button>`);
}
async function loadMembers(){ if(!HOSTED || !isHead()) return; try{ S.members = await window.__LD.listMembers(); }catch(e){ S.members=[]; } if(S.view==='setup' && S.setupTab==='team' && !S.dirty) renderMain(); }
async function ldInvite(id){
  const c = (S.settings.counsellors||[]).find(x=>x.id===id); if(!c || !c.email){ toast('Add their email and save first.'); return; }
  if(S.dirty){ if(!(await spSave())) return; }
  try{ const r = await window.__LD.invite({email:c.email, counsellorId:c.id, name:c.name}); toast(r && r.existing ? `${c.name||c.email} already had an account, and is now linked.` : `Invite sent to ${c.email}.`); await loadMembers(); }
  catch(e){ toast(e && e.message ? e.message : 'Couldn\'t send the invite. Try again.'); }
}
async function ldMember(uid, patch){
  try{ await window.__LD.setMember({userId:uid, ...patch}); await loadMembers(); toast('Saved'); }
  catch(e){ toast(e && e.message ? e.message : 'Couldn\'t save that change.'); }
}

/* ================= login ================= */
const ssGet = k => { try{ return sessionStorage.getItem(k); }catch(e){ return (S._mem||{})[k]||null; } };
const ssSet = (k,v) => { try{ if(v===null) sessionStorage.removeItem(k); else sessionStorage.setItem(k,v); }catch(e){ S._mem=S._mem||{}; S._mem[k]=v; } };
const acctId = () => S.signed ? S.uid : 'device';
const acctHead = () => !S.signed || S.head===true;
const linkedId = () => { const c = counsellors().find(c=>c.uid && c.uid===S.uid); return c ? c.id : ''; };
const SESSION_HOURS = 12;
function loadSess(){ try{ const x=JSON.parse(ssGet('sapain-sess')||'null'); if(x && x.acct===acctId() && Date.now()-x.at < SESSION_HOURS*3600*1000) S.sess=x; }catch(e){} }
function sessValid(){ const x=S.sess; if(!x || x.acct!==acctId() || Date.now()-x.at >= SESSION_HOURS*3600*1000) return false; if(x.role==='admin') return acctHead(); if(x.role==='counsellor'){ const c=counsellors().find(c=>c.id===x.cid && c.active!==false); if(!c) return false; return acctHead() ? true : x.cid===linkedId(); } return false; }
function setSess(role, c){ S.sess={role, cid:c||'', acct:acctId(), at:Date.now()}; ssSet('sapain-sess', JSON.stringify(S.sess)); }
function showLogin(){ if(HOSTED){ if(!hostedSess()) hostedWait(); return; } S.login={step:'', err:'', fails:S.login.fails||0, wait:S.login.wait||0}; S.modal={type:'login'}; renderModal(); }
function logout(){ if(HOSTED){ window.__LD.signOut(); return; } S.sess=null; ssSet('sapain-sess', null); S.open=null; S.wiz=null; S.ranRest=false; S.autoSetup=true; S.chatOpen=false; S.view='today'; try{ history.replaceState(null,'','#today'); }catch(e){} renderAll(); showLogin(); }
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = str => Uint8Array.from(atob(str), c=>c.charCodeAt(0));
async function hashPw(pw, salt, iter){
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:unb64(salt), iterations:iter}, key, 256));
}
async function saveAuth(pw){
  const salt = b64(crypto.getRandomValues(new Uint8Array(16))); const iter = 150000;
  const auth = {salt, iter, hash: await hashPw(pw, salt, iter), at:Date.now()};
  if(db && S.mode==='cloud'){ try{ await db.doc('admin/auth').set(auth); }catch(e){ return false; } }
  S.auth = auth; if(!(db && S.mode==='cloud')) saveLocal(); return true;
}
async function checkPw(pw){ const a=S.auth; if(!a||!a.hash) return false; try{ return (await hashPw(pw, a.salt, a.iter||150000)) === a.hash; }catch(e){ return false; } }
function loginHTML(){
  const L = S.login, head = acctHead(); const logo = (document.querySelector('.logo svg')||{}).outerHTML || '<b>sapAIn</b>';
  const wait = L.wait > Date.now() ? Math.ceil((L.wait-Date.now())/1000) : 0;
  let body;
  if(L.step==='admin'){
    if(!head) body = `<p class="small">This account can't open the admin side. Ask the owner to share the Lead Desk with you with edit access.</p><button class="btn ghost" data-act="login-back">Back</button>`;
    else if(!S.authLoaded) body = `<p class="small muted">Loading…</p>`;
    else if(!S.auth) body = `<form id="pw-create" class="login-form"><p class="small">No admin password yet. Create one now. Share it only with team heads.</p>
        <div class="field"><label for="pw-new">New admin password</label><input id="pw-new" type="password" autocomplete="new-password" minlength="6" required></div>
        <div class="field"><label for="pw-new2">Type it again</label><input id="pw-new2" type="password" autocomplete="new-password" minlength="6" required></div>
        ${L.err?`<div class="login-err" role="alert">${esc(L.err)}</div>`:''}
        <div class="row" style="justify-content:space-between"><button type="button" class="btn ghost" data-act="login-back">Back</button><button class="btn gold" type="submit">Create password and log in</button></div></form>`;
    else body = `<form id="pw-login" class="login-form">
        <div class="field"><label for="pw-in">Admin password</label><input id="pw-in" type="password" autocomplete="current-password" required ${wait?'disabled':''}></div>
        ${wait?`<div class="login-err" role="alert">Too many wrong tries. Wait ${wait} seconds.</div>`: L.err?`<div class="login-err" role="alert">${esc(L.err)}</div>`:''}
        <div class="row" style="justify-content:space-between"><button type="button" class="btn ghost" data-act="login-back">Back</button><button class="btn gold" type="submit" ${wait?'disabled':''}>Log in</button></div>
        <p class="hint">Forgot it? Ask Claude to reset the admin password.</p></form>`;
  } else if(L.step==='counsellor'){
    if(!head){
      const id = linkedId();
      body = id ? `<p class="small">This account belongs to:</p><div class="who-grid"><button data-act="login-as" data-id="${esc(id)}">${esc(cName(id))}</button></div><button class="btn ghost" data-act="login-back">Back</button>`
                : `<p class="small">You're not on the team yet. Your team head needs to add you; we've let them know. This page updates by itself once they do.</p><button class="btn ghost" data-act="login-back">Back</button>`;
    } else {
      const list = activeCounsellors();
      body = list.length ? `<p class="small muted">Tap your name.</p><div class="who-grid">${list.map(c=>`<button data-act="login-as" data-id="${esc(c.id)}">${esc(c.name||'Unnamed')}</button>`).join('')}</div><button class="btn ghost" data-act="login-back">Back</button>`
                         : `<p class="small">No counsellors yet. An admin adds them in Setup → Team.</p><button class="btn ghost" data-act="login-back">Back</button>`;
    }
  } else {
    body = `<div class="login-opts">
        <button class="login-opt" data-act="login-step" data-s="admin"><span class="lo-ic" aria-hidden="true">${icon('setup')}</span><b>Admin</b><span>Team heads. Password needed.</span></button>
        <button class="login-opt" data-act="login-step" data-s="counsellor"><span class="lo-ic" aria-hidden="true">${icon('today')}</span><b>Counsellor</b><span>Tap your name to start.</span></button>
      </div>`;
  }
  return `<div class="login-wrap" role="dialog" aria-modal="true" aria-label="Log in to the Lead Desk"><div class="login-card">
    <div class="login-logo">${logo}<span>Lead Desk</span></div>
    <div class="row" style="gap:12px;align-items:center">${avatar('lg')}<div><h2>${L.step==='admin'?'Admin login':L.step==='counsellor'?'Counsellor login':'Who\'s logging in?'}</h2><p class="small muted">${L.step?'':'Choose how you\'re using the Lead Desk today.'}</p></div></div>
    ${body}
  </div></div>`;
}
async function doLogin(role, id){
  setSess(role, id); S.login={step:'', err:'', fails:0, wait:0};
  S.modal=null; renderModal(); S.ranRest=false; S.autoSetup = role!=='admin';
  if(role==='admin'){ setTimeout(ensureCodes, 0); if(S.view==='today' && !S.settings.setupDone){ S.autoSetup=false; } }
  afterLogin();
  toast(role==='admin' ? 'Logged in as Admin' : `Welcome, ${firstName(cName(id))}`, 0, true);
}
function pwModalHTML(){
  const L=S.login;
  return `<div class="scrim" data-act="modal-close"></div><div class="modal" role="dialog" aria-label="Change the admin password" style="max-width:460px">
    <h2>Change the admin password</h2><p class="small muted">Everyone who logs in as Admin will need the new password.</p>
    <form id="pw-change" class="login-form">
      <div class="field"><label for="pw-cur">Current password</label><input id="pw-cur" type="password" autocomplete="current-password" required></div>
      <div class="field"><label for="pw-new">New password</label><input id="pw-new" type="password" autocomplete="new-password" minlength="6" required></div>
      <div class="field"><label for="pw-new2">Type it again</label><input id="pw-new2" type="password" autocomplete="new-password" minlength="6" required></div>
      ${L.err?`<div class="login-err" role="alert">${esc(L.err)}</div>`:''}
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-act="modal-close">Cancel</button><button class="btn gold" type="submit">Save new password</button></div></form></div>`;
}

/* ================= counsellor names and secret codes ================= */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode(){ const taken=new Set(Object.values(S.codes||{})); let c; do{ c='SAP-'+Array.from({length:4},()=>CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join(''); }while(taken.has(c)); return c; }
const codeOf = id => (isHead() && S.codes && S.codes[id]) || '';
async function saveCodes(codes){
  S.codes = codes;
  if(db && S.mode==='cloud'){ try{ await db.doc('admin/codes').set({codes, at:Date.now()}); }catch(e){ toast('Couldn\'t save the counsellor codes.'); return false; } }
  else saveLocal();
  return true;
}
let codesBusy=false;
async function ensureCodes(){
  if(!isHead() || codesBusy) return; if(db && S.mode==='cloud' && !S.codesLoaded) return;
  const missing = (S.settings.counsellors||[]).filter(c=>c.id && !(S.codes||{})[c.id]); if(!missing.length) return;
  codesBusy=true; const codes={...(S.codes||{})}; missing.forEach(c=>{ S.codes=codes; codes[c.id]=newCode(); }); await saveCodes(codes); codesBusy=false;
}
function renameModalHTML(){
  const id=meId(); const cur=cName(id);
  return `<div class="scrim" data-act="modal-close"></div><div class="modal" role="dialog" aria-label="Change your name" style="max-width:460px">
    <h2>Change your name</h2><p class="small muted">This is how your name shows on leads, follow-ups and your daily report, for everyone on the team.</p>
    <form id="rename-form" style="display:grid;gap:12px"><div class="field"><label for="rename-in">Your name</label><input id="rename-in" maxlength="40" autocomplete="name" value="${esc(cur)}" required></div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-act="modal-close">Cancel</button><button class="btn gold" type="submit">Save name</button></div></form></div>`;
}
async function renameMe(name){
  name = String(name||'').replace(/\s+/g,' ').trim().slice(0,40);
  if(name.length<2){ toast('Please enter at least 2 letters.'); return; }
  const id = meId(); if(!id) return;
  if(S.signed && db && !S.head){
    try{ await db.doc('profiles/'+S.uid).set({name, at:Date.now()}); S.names={...S.names, [S.uid]:name}; }catch(e){ toast('Couldn\'t save your name. Try again.'); return; }
  } else {
    const ss=plain(S.settings); const c=ss.counsellors.find(x=>x.id===id); if(!c) return; c.name=name; if(!(await store.saveSettings(ss))) return;
  }
  S.modal=null; renderModal(); renderAll(); toast(`Your name is now ${name}.`);
}
function lastActive(id){ let t=0; leadList().forEach(l=>(l.log||[]).forEach(x=>{ if(cid(x.by)===id && x.t>t) t=x.t; })); return t; }
function teamCardDash(){
  const day = startOfDay(); const list = counsellors(); if(!list.length) return '';
  const now = Date.now();
  const rows = list.map(c=>{ const s=S.reports[repId(c.id, day)]; const v = s ? {...reportCount(c.id, day), ...s.vals} : reportCount(c.id, day);
    const mineL = leadList().filter(l=>cid(l.counsellor)===c.id); const open = mineL.filter(isOpenLead);
    const over = open.filter(l=>l.nextAt && l.nextAt<now).length; const la = lastActive(c.id);
    return `<tr${c.active===false?' class="muted"':''}><td><b>${esc(c.name||'Unnamed')}</b>${c.setupName && c.setupName!==c.name?`<div class="hint">In Setup: ${esc(c.setupName)}</div>`:''}</td>
      <td class="mono">${esc(codeOf(c.id)||'—')}</td>
      <td>${c.uid?'<span class="ok">Signed in</span>':'<span class="muted">Not linked</span>'}</td>
      <td class="mono">${open.length}</td><td class="mono ${over?'no':''}">${over}</td>
      <td class="mono">${pad2(v.calls)} / ${pad2(v.connected)}</td><td class="mono">${pad2(v.online)} / ${pad2(v.visits)}</td><td class="mono">${pad2(v.deals)}</td>
      <td>${s?`<span class="ok">Sent ${esc(new Date(s.at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))}</span>`:'<span class="muted">Not sent</span>'}</td>
      <td class="small">${la?esc(fmt(la)):'—'}</td>
      <td><button class="btn sm ghost" data-act="report" data-c="${esc(c.id)}">${s?'View report':'Preview report'}</button></td></tr>`; });
  return `<div class="card wide"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h3>Team monitor · today</h3><p class="small muted">Every counsellor with their secret code, today's work and whether their daily report is in. Only team heads see this page and the codes.</p></div><span class="chip">Admin only</span></div>
    <div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>Counsellor</th><th>Secret code</th><th>Account</th><th>Open leads</th><th>Overdue</th><th>Calls / connected</th><th>Meets / visits booked</th><th>Deals</th><th>Daily report</th><th>Last activity</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>`;
}
function teamRows(){ const now=Date.now(); return counsellors().map(c=>{ const L=leadList().filter(l=>cid(l.counsellor)===c.id); const la=lastActive(c.id); return {'Name':c.name||'','Secret code':codeOf(c.id),'Role':c.role||'','Phone':c.phone||'','Email':c.email||'','Active':c.active===false?'No':'Yes','Account linked':c.uid?'Yes':'No','Leads':L.length,'Open leads':L.filter(isOpenLead).length,'Overdue':L.filter(l=>isOpenLead(l)&&l.nextAt&&l.nextAt<now).length,'Registered':L.filter(l=>l.stage==='REG').length,'Last activity':la?fmt(la):''}; }); }

/* ================= daily report ================= */
const dayStr = t => { const d=new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const dayFromStr = str => { const [y,m,d]=String(str).split('-').map(Number); return new Date(y,(m||1)-1,d||1).getTime(); };
const repId = (c, day) => dayStr(day)+'_'+c;
const pad2 = n => String(Math.max(0, Math.round(num(n)))).padStart(2,'0');
/* Counts one counsellor's day (and month so far) from what they logged in the Lead Desk. */
function reportCount(c, day){
  const d0 = day, d1 = day + D, dt = new Date(day), m0 = new Date(dt.getFullYear(), dt.getMonth(), 1).getTime();
  const mineL = leadList().filter(l=>cid(l.counsellor)===c);
  const T = []; leadList().forEach(l=>(l.log||[]).forEach(t=>{ if(t.ch!=='X' && cid(t.by)===c) T.push({...t, lid:l.id}); }));
  const inDay = t => t.t>=d0 && t.t<d1, inMonth = t => t.t>=m0 && t.t<d1;
  const calls = T.filter(t=>inDay(t) && t.ch==='C');
  const firstPay = l => { const ts=(l.payments||[]).map(p=>p.t).filter(Boolean); return ts.length ? Math.min(...ts) : 0; };
  const deals = mineL.filter(l=>{ const f=firstPay(l); return f>=d0 && f<d1; });
  const byBatch = {}; deals.forEach(l=>{ const b=(leadBatch(l)||{}).name || l.course || 'No batch'; (byBatch[b]=byBatch[b]||[]).push(l.name); });
  return {
    leads: mineL.filter(l=>l.createdAt>=d0 && l.createdAt<d1).length,
    calls: calls.length,
    connected: new Set(calls.filter(t=>t.done).map(t=>t.lid)).size,
    followups: calls.filter(t=>t.stage && t.stage!=='F1').length,
    online: T.filter(t=>inDay(t) && /-G-BKD$/.test(t.code||'')).length,
    visits: T.filter(t=>inDay(t) && /-V-BKD$/.test(t.code||'')).length,
    deals: deals.length,
    dealNote: Object.entries(byBatch).map(([b,names])=>`${b}: ${names.join(', ')}`).join('; '),
    meetOnline: T.filter(t=>inMonth(t) && t.ch==='G' && t.done && !/BKD$/.test(t.code||'')).length,
    meetOffline: T.filter(t=>inMonth(t) && t.ch==='V' && t.done && !/BKD$/.test(t.code||'')).length,
    admissions: mineL.filter(l=>{ const f=firstPay(l); return f>=m0 && f<d1; }).length,
    collected: mineL.reduce((sum,l)=>sum+(l.payments||[]).filter(p=>p.t>=m0 && p.t<d1).reduce((a,p)=>a+num(p.amount),0),0),
    remarks: ''
  };
}
function reportText(r){
  r = r || S.rep; const v = r.vals, dt = new Date(r.day);
  const date = String(dt.getDate()).padStart(2,'0')+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+dt.getFullYear();
  return [
    '*DAILY REPORT* ',
    '===================',
    `*Date:* ${date}`,
    `*Name:* ${cName(r.c)||''}`,
    ' *Activities*',
    '---------------------',
    `* Total Leads  : ${pad2(v.leads)}`,
    `* Total Call Done : ${pad2(v.calls)}`,
    `* Connected Leads : ${pad2(v.connected)}`,
    `* Followup Calls : ${pad2(v.followups)}`,
    `* Online Meetings: Booked : ${pad2(v.online)}`,
    `* Direct Visit Booked : ${pad2(v.visits)}`,
    '',
    ` Deals Closed Today: ${pad2(v.deals)}`,
    `REMARKS - ( ${String(v.dealNote||'').trim() || '—'} )`,
    '',
    '*MONTHLY STATUS SO FAR*',
    'No of Meetings Conducted',
    `Online : ${pad2(v.meetOnline)}    Offline : ${pad2(v.meetOffline)}`,
    `Total Admission closed : ${pad2(v.admissions)}`,
    '',
    '',
    `Collected Amount : ${num(v.collected) ? money(num(v.collected)) : '₹0'}`,
    `Remarks : ${String(v.remarks||'').trim()}`
  ].join('\n');
}
function openReport(c, day){
  c = c || meId(); day = startOfDay(day || Date.now());
  if(!c){ if(!ensureMe(()=>openReport())) return; c = meId(); }
  if(!isHead() && c!==meId()) c = meId();
  const saved = S.reports[repId(c, day)];
  S.rep = {c, day, vals: saved ? {...reportCount(c, day), ...saved.vals} : reportCount(c, day), saved: !!saved};
  S.modal = {type:'report'}; renderModal();
}
async function saveReport(how){
  const r = S.rep; if(!r) return false;
  const doc = {c:r.c, day:dayStr(r.day), at:Date.now(), by:meId()||'', how, vals:r.vals, text:reportText(r)};
  const id = repId(r.c, r.day);
  if(db && S.mode==='cloud'){ try{ await db.doc('reports/'+id).set(doc); }catch(e){ toast('Couldn\'t save the report to the team. It\'s still copied.'); return false; } }
  else { S.reports[id] = {...doc, id}; saveLocal(); }
  S.reports[id] = {...doc, id}; r.saved = true; return true;
}
function reportFields(){
  const r = S.rep, v = r.vals;
  const f = (k, label, hint) => `<div class="field"><label for="rp-${k}">${label}</label><input id="rp-${k}" data-rep="${k}" inputmode="numeric" value="${esc(v[k])}">${hint?`<span class="hint">${hint}</span>`:''}</div>`;
  return `<div class="grid3">
      ${f('leads','Total leads','New leads given to you that day')}
      ${f('calls','Total calls done','Every call you logged')}
      ${f('connected','Connected leads','Leads you actually spoke to')}
      ${f('followups','Follow-up calls','Calls after the first follow-up')}
      ${f('online','Online meetings booked','Google Meets booked')}
      ${f('visits','Direct visits booked','Office visits booked')}
      ${f('deals','Deals closed today','Leads who paid for the first time')}
    </div>
    <div class="field"><label for="rp-dealNote">Deals closed: which batch</label><input id="rp-dealNote" data-rep="dealNote" value="${esc(v.dealNote)}" placeholder="Batch name: student names"></div>
    <h3 style="font-size:15px;margin-top:4px">Monthly status so far</h3>
    <div class="grid3">
      ${f('meetOnline','Meetings conducted online')}
      ${f('meetOffline','Meetings conducted offline')}
      ${f('admissions','Total admissions closed')}
      ${f('collected','Collected amount (₹)')}
    </div>
    <div class="field"><label for="rp-remarks">Remarks</label><textarea id="rp-remarks" data-rep="remarks" rows="2" placeholder="Anything the team should know about today">${esc(v.remarks)}</textarea></div>`;
}
function reportModalHTML(){
  const r = S.rep; const head = isHead();
  return `<div class="scrim" data-act="modal-close"></div><div class="modal report" role="dialog" aria-label="Daily report">
    <div class="row" style="gap:14px">${avatar('lg')}<div style="flex:1"><h2>Daily report</h2><p class="small muted" style="margin-top:2px">Filled in from what ${r.c===meId()?'you':'they'} logged in the Lead Desk. Check the numbers, change anything that's off, then send it.</p></div></div>
    <div class="row">
      ${head ? `<div class="field"><label for="rp-c">Counsellor</label><select id="rp-c">${counsellors().map(c=>`<option value="${esc(c.id)}" ${c.id===r.c?'selected':''}>${esc(c.name||'Unnamed')}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label for="rp-day">Date</label><input id="rp-day" type="date" value="${dayStr(r.day)}" max="${dayStr(Date.now())}"></div>
      ${r.saved ? `<span class="chip" style="align-self:end;margin-bottom:8px">Sent ${esc(fmt((S.reports[repId(r.c,r.day)]||{}).at))}</span>` : ''}
    </div>
    <div class="report-grid">
      <div style="display:grid;gap:12px;align-content:start">${reportFields()}</div>
      <div style="display:grid;gap:8px;align-content:start"><span class="steplbl">WhatsApp preview</span><pre id="rp-pre" class="report-pre">${esc(reportText())}</pre></div>
    </div>
    <div class="row" style="justify-content:flex-end">
      <button class="btn ghost" data-act="rep-recount" title="Count again from the Lead Desk">Count again</button>
      <button class="btn" data-act="rep-copy">Copy report</button>
      <button class="btn gold" data-act="rep-wa">Send on WhatsApp</button>
    </div>
  </div>`;
}
function reportCardToday(){
  const id = meId(); if(!id) return '';
  const sent = S.reports[repId(id, startOfDay())];
  const hr = new Date().getHours(), due = hr >= (num(S.settings.report.hour)||18);
  if(sent) return `<div class="banner ok-banner row" style="justify-content:space-between"><span>Today's daily report was sent at ${esc(new Date(sent.at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))}.</span><button class="btn sm ghost" data-act="report">View or update</button></div>`;
  if(due) return `<div class="banner violet row" style="justify-content:space-between"><span><b>Day's done?</b> Send your daily report so the team can see today's work.</span><button class="btn sm gold" data-act="report">Daily report</button></div>`;
  return '';
}
function reportCardDash(){
  const day = startOfDay(); const act = activeCounsellors();
  if(!act.length) return '';
  const rows = act.map(c=>{ const s=S.reports[repId(c.id, day)]; const v = s ? s.vals : reportCount(c.id, day);
    return [`<b>${esc(c.name||'Unnamed')}</b>`, s ? `<span class="ok">Sent ${esc(new Date(s.at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))}</span>` : '<span class="muted">Not sent yet</span>', pad2(v.calls), pad2(v.connected), pad2(v.online)+' / '+pad2(v.visits), pad2(v.deals), `<button class="btn sm ghost" data-act="report" data-c="${esc(c.id)}">${s?'View':'Preview'}</button>`]; });
  return `<div class="card wide"><div class="row" style="justify-content:space-between"><div><h3>Daily reports · today</h3><p class="small muted">Each counsellor sends one at the end of the day. Before they send it, you see what the Lead Desk counted.</p></div></div>
    <div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>Counsellor</th><th>Report</th><th>Calls</th><th>Connected</th><th>Meets / visits booked</th><th>Deals</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
}
function reportRows(){ return Object.values(S.reports||{}).sort((a,b)=>String(a.day).localeCompare(String(b.day))||String(cName(a.c)).localeCompare(String(cName(b.c)))).map(r=>{ const v=r.vals||{}; return {'Date':r.day,'Counsellor':cName(r.c),'Secret code':codeOf(r.c),'Sent at':fmt(r.at),'Total leads':num(v.leads),'Calls done':num(v.calls),'Connected':num(v.connected),'Follow-up calls':num(v.followups),'Online meetings booked':num(v.online),'Direct visits booked':num(v.visits),'Deals closed':num(v.deals),'Deals: which batch':v.dealNote||'','Meetings online (month)':num(v.meetOnline),'Meetings offline (month)':num(v.meetOffline),'Admissions (month)':num(v.admissions),'Collected (month)':num(v.collected),'Remarks':v.remarks||''}; }); }

/* ================= roles, connections, live sheet ================= */
const SHEET_V = 1;
const SHEET_HEADS = {
  'CRM':['Lead ID','Name','Phone','WhatsApp','Email','Source','Course','Batch','Batch start','Mode','Counsellor','Stage','Last result','Lead status','Reason','First follow-up call','First follow-up message','Recovery tries','Second follow-up','Third follow-up','Touches','Last touch','Next follow-up','Payment plan','Total fee','Paid','Balance','Next instalment due','Created','Registered on','About lead','Concerns','Latest remark','All remarks'],
  'Follow-up log':['Date & time','Lead ID','Name','Stage','Channel','Result','Done?','Reason','Lead status','Amount','Counsellor','Note','XP'],
  'Remarks':['Date & time','Lead ID','Name','Type','Remark','By'],
  'Concerns':['Raised on','Lead ID','Name','Source','Course','Concern','Status','Raised by','What they said','How it was handled','Resolved by','Resolved on','Lead stage now'],
  'Payments':['Date','Lead ID','Name','Batch','Amount','Paid by','Reference','Recorded by'],
  'Team':['Name','Secret code','Role','Phone','Email','Active','Account linked','Leads','Open leads','Overdue','Registered','Last activity'],
  'Daily reports':['Date','Counsellor','Secret code','Sent at','Total leads','Calls done','Connected','Follow-up calls','Online meetings booked','Direct visits booked','Deals closed','Deals: which batch','Meetings online (month)','Meetings offline (month)','Admissions (month)','Collected (month)','Remarks']
};
const vals = rows => rows.map(o=>Object.values(o));
/* Each lead carries its own ready-made sheet rows, so the background sync can rebuild the sheet without opening the page. */
function sheetPack(l){
  const f=feeOf(l);
  return {v:SHEET_V, crm:Object.values(crmRow(l)),
    log:vals(logRows([l])), logT:(l.log||[]).map(t=>t.t).sort((a,b)=>a-b),
    remarks:vals(remarkRows([l])), remarksT:(l.remarks||[]).map(x=>x.t).sort((a,b)=>a-b),
    concerns:vals(concernRows([l])), concernsT:(l.concerns||[]).map(c=>c.at).sort((a,b)=>a-b),
    payments:vals(payRows([l])), paymentsT:(l.payments||[]).map(p=>p.t).sort((a,b)=>a-b),
    due:f.paid&&f.balance&&f.nextDue?f.nextDue:null, dueAmt:f.nextAmt||0, counsellorName:cName(l.counsellor)};
}
let backfilled=false;
async function backfillSheets(){
  if(backfilled || !db || !isHead() || S.mode!=='cloud') return; backfilled=true;
  for(const l of leadList()){ if(!l.sheet || l.sheet.v!==SHEET_V){ await store.saveLead(plain(l)); } }
}
function sheetIdOf(u){ u = String(u===undefined ? ((S.settings.crm||{}).sheetUrl||'') : (u||'')).trim(); const m=u.match(/\/d\/([a-zA-Z0-9_-]{20,})/); return m?m[1]:(/^[a-zA-Z0-9_-]{25,}$/.test(u)?u:''); }
function cellv(v){ if(v===null||v===undefined) return ''; if(typeof v==='number'||typeof v==='boolean') return v; v=String(v); return /^\+?[\d][\d\s-]{6,}$/.test(v) ? "'"+v : v; }
function mcpErrText(e, server){
  const c = e && e.code;
  if(c==='needs_reauth') return `${server} needs signing in again: claude.ai Settings → Connectors.`;
  if(c==='server_not_connected'||c==='server_not_found') return `Add the ${server} connector in claude.ai Settings → Connectors, then try again.`;
  if(c==='selection_required') return `Choose which ${server} connection to use, then try again.`;
  if(c==='not_in_manifest'||c==='approval_required'||c==='consent_required') return `${server} isn't allowed for the Lead Desk yet. Press the button again and choose Allow.`;
  if(c==='blocked_by_policy') return `Your organisation's settings block ${server} here.`;
  if(c==='not_granted'||c==='capability_disabled'||c==='capability_removed') return 'Connections work when the Lead Desk is open on claude.ai.';
  if(c==='tool_error') return `${server} refused: ${String(e.message||'').slice(0,160)}`;
  return `Couldn't reach ${server} just now. Try again in a minute.`;
}
async function mcpCall(server, tool, input){ if(!mcpNs) throw {code:'not_granted'}; const r = await mcpNs.callTool(server, tool, input, {cache:false}); let p=r&&r.payload; if(typeof p==='string'){ try{ p=JSON.parse(p); }catch(e){} } return p; }
function connStatus(k){
  if(k==='sheet'){ const x=S.sync; if(x.busy) return 'Updating…'; if(x.err) return esc(x.err); if(x.at) return 'Updated '+esc(fmt(x.at)); return sheetIdOf()?'Connected':'Not connected'; }
  const x=S.intake; if(S.intakeBusy) return 'Checking…'; if(x.err) return esc(x.err); if(x.at) return 'Last checked '+esc(fmt(x.at)); return 'Not checked yet';
}
function refreshConnStatus(){ const a=$('#conn-sheet'), b=$('#conn-mail'); if(a) a.innerHTML=connStatus('sheet'); if(b) b.innerHTML=connStatus('mail'); }
async function ensureTabs(id, fresh){
  const get = () => mcpCall('Google Sheets','get_spreadsheet',{spreadsheetId:id, fields:['sheets.properties.sheetId','sheets.properties.title']});
  let p = await get(); let sh = ((p&&p.sheets)||[]).map(x=>x.properties||{});
  const want = [...Object.keys(SHEET_HEADS),'Summary']; const reqs=[];
  if(!sh.some(x=>x.title==='CRM') && sh.length===1 && /^(Sheet1|Sheet 1)$/.test(sh[0].title||'')) reqs.push({updateSheetProperties:{properties:{sheetId:sh[0].sheetId, title:'CRM', gridProperties:{frozenRowCount:1}}, fields:'title,gridProperties.frozenRowCount'}});
  want.forEach((t,i)=>{ if(!sh.some(x=>x.title===t) && !(t==='CRM' && reqs.length)) reqs.push({addSheet:{properties:{title:t, index:i, gridProperties:{frozenRowCount:t==='Summary'?0:1}}}}); });
  if(reqs.length){ await mcpCall('Google Sheets','update_spreadsheet',{spreadsheetId:id, requests:reqs}); p = await get(); sh = ((p&&p.sheets)||[]).map(x=>x.properties||{}); }
  if(fresh){ const fmtReqs = sh.filter(x=>SHEET_HEADS[x.title]).map(x=>({repeatCell:{range:{sheetId:x.sheetId, startRowIndex:0, endRowIndex:1}, cell:{userEnteredFormat:{textFormat:{bold:true}, backgroundColorStyle:{rgbColor:{red:0.93,green:0.93,blue:0.93}}}}, fields:'userEnteredFormat.textFormat.bold,userEnteredFormat.backgroundColorStyle'}}));
    if(fmtReqs.length) await mcpCall('Google Sheets','update_spreadsheet',{spreadsheetId:id, requests:fmtReqs}); }
}
function sheetTables(){
  const sum = summaryAoa().map(r=>r.map(cellv)); const w=Math.max(...sum.map(r=>r.length)); 
  return [['CRM', vals(crmRows())], ['Follow-up log', vals(logRows())], ['Remarks', vals(remarkRows())], ['Concerns', vals(concernRows())], ['Payments', vals(payRows())], ['Daily reports', vals(reportRows())], ['Team', vals(teamRows())], ['Summary', sum.map(r=>r.concat(Array(w-r.length).fill('')))]];
}
async function syncSheet(manual){
  if(!isHead()) return;
  const id = sheetIdOf(); if(!id){ if(manual) toast('Add your CRM Google Sheet link first, or create one.'); return; }
  if(!mcpNs){ if(manual) toast('Connections work when the Lead Desk is open on claude.ai.'); return; }
  if(S.sync.busy){ S.sync.again=true; return; }
  S.sync.busy=true; S.sync.err=''; refreshConnStatus();
  try{
    if(!S.sync.tabsOk){ await ensureTabs(id, false); S.sync.tabsOk=true; }
    for(const [name, rows] of sheetTables()){
      const values = (SHEET_HEADS[name]?[SHEET_HEADS[name]]:[]).concat(rows).map(r=>r.map(cellv));
      await mcpCall('Google Sheets','update_values',{spreadsheetId:id, range:`'${name}'!A1`, values});
      await mcpCall('Google Sheets','batch_clear_values',{spreadsheetId:id, ranges:[`'${name}'!A${values.length+1}:AZ`]});
    }
    S.sync.at=Date.now(); lsSet('sapain-sync-ok','1'); if(manual) toast('CRM sheet updated');
  }catch(e){ S.sync.err = mcpErrText(e,'Google Sheets'); if(manual) toast(S.sync.err); }
  S.sync.busy=false; refreshConnStatus();
  if(S.sync.again){ S.sync.again=false; scheduleSync(); }
}
function scheduleSync(){
  if(!isHead() || !mcpNs || S.mode!=='cloud' || !sheetIdOf() || (S.settings.crm||{}).auto===false || !lsGet('sapain-sync-ok')) return;
  clearTimeout(S.sync.t); S.sync.t = setTimeout(()=>syncSheet(false), 30000);
}
async function createSheet(){
  if(!isHead()) return;
  if(!mcpNs){ toast('Connections work when the Lead Desk is open on claude.ai.'); return; }
  S.sync.busy=true; S.sync.err=''; refreshConnStatus();
  try{
    const f = await mcpCall('Google Drive','create_file',{title:'sapAIn Lead Desk · CRM', contentMimeType:'application/vnd.google-apps.spreadsheet'});
    const id = f && (f.id || (f.file&&f.file.id)); if(!id) throw {code:'tool_error', message:'Google Drive did not return the new sheet.'};
    const url = `https://docs.google.com/spreadsheets/d/${id}/edit`;
    const ss = plain(S.settings); ss.crm = {...(ss.crm||{}), sheetUrl:url, auto:true};
    if(S.draft){ S.draft.crm = {...(S.draft.crm||{}), sheetUrl:url, auto:true}; }
    await store.saveSettings(ss);
    await ensureTabs(id, true); S.sync.tabsOk=true; S.sync.busy=false;
    toast('CRM sheet created in your Google Drive'); await syncSheet(true);
  }catch(e){ S.sync.busy=false; S.sync.err = mcpErrText(e, e&&e.server==='Google Sheets'?'Google Sheets':'Google Drive'); toast(S.sync.err); }
  renderMain();
}
function nextAssignee(){
  const act = activeCounsellors(); if(!act.length) return '';
  const load = c => leadList().filter(l=>isOpenLead(l) && cid(l.counsellor)===c.id).length;
  return act.slice().sort((a,b)=>load(a)-load(b))[0].id;
}
async function extractLead(text){
  if(sampleFn){
    try{
      const prompt = 'You read one email and decide if it is a new enquiry (a lead) for sapAIn Academy, a design and AI filmmaking school in Kerala, India. Reply with JSON only, no other text: {"is_lead":true or false,"name":"","phone":"","email":"","course":"","source":"","note":""}. phone: the person\'s own number, digits with country code if given. source: where the enquiry came from if the email says (for example Meta ad, Instagram, Website, Google Form). note: one short line with anything else they said. It is not a lead if it is a newsletter, receipt, promotion, a reply in an existing conversation, or has no person\'s contact details.';
      const res = await sampleFn([{role:'user', content: prompt+'\n\nEMAIL:\n'+text}], {modelTier:'quick', cache:false});
      const m = String(res&&res.text||'').match(/\{[\s\S]*\}/); if(m) return JSON.parse(m[0]);
    }catch(e){}
  }
  const phone = (text.match(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/)||[])[0]||'';
  const email = (text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g)||[]).find(x=>!/sapain|noreply|no-reply|facebookmail|google\.com/i.test(x))||'';
  const name = ((text.match(/(?:full\s*)?name\s*[:\-]\s*(.+)/i)||[])[1]||'').trim().slice(0,60);
  return {is_lead: !!phone && !!name, name, phone, email, course:'', source:'', note:''};
}
async function addLeadFromEmail(info, threadId, subject){
  const phone = String(info.phone||'').trim();
  if(digits(phone).length<8) return false;
  const em = String(info.email||'').trim().toLowerCase();
  if(leadList().some(l=>key10(l.phone)===key10(phone) || (em && (l.email||'').toLowerCase()===em))) return false;
  const cn = String(info.course||'').toLowerCase();
  const c = courses().find(x=>cn && (x.name.toLowerCase().includes(cn) || cn.includes(x.name.toLowerCase().split(' ')[0]))) || null;
  const lb = launchBatch(); const course = c || (lb && courseById(lb.courseId)) || null;
  const srcIn = String(info.source||'').toLowerCase();
  const source = (S.settings.sources||[]).find(x=>srcIn && (srcIn.includes(x.toLowerCase()) || x.toLowerCase().includes(srcIn))) || 'Email';
  const coun = nextAssignee(), now = Date.now();
  const note = `From email "${String(subject||'').slice(0,120)}"${info.note?': '+String(info.note).slice(0,300):''}`;
  const l = {id:rid('L'), no:nextLeadNo(), name:String(info.name||'').trim().slice(0,80)||'New lead', phone, wa:'', email:em, source, courseId:course?course.id:'', course:course?course.name:'', batchId:lb && (!course || lb.courseId===course.id) ? lb.id : '', planId:'', mode:'', occupation:'', counsellor:coun, notes:'', remarks:[{id:rid('r'), t:now, by:'', tag:'Detail', text:note}], stage:'F1', code:coun?'L0-ASG':'L0-NEW', temp:'', reason:'', nextAt:now+(num(S.settings.rules.firstCallMin)||15)*MIN, createdAt:now, log:[], payments:[], recTries:0, src:'gmail:'+threadId};
  return await store.saveLead(l);
}
async function checkInbox(manual){
  if(!isHead() || !db) return;
  if(!mcpNs){ if(manual) toast('Connections work when the Lead Desk is open on claude.ai.'); return; }
  if(S.intakeBusy) return; S.intakeBusy=true; S.intake.err=''; refreshConnStatus();
  let added=0;
  try{
    const q = ((S.settings.intake||{}).query||'').trim() || DEFAULT_INTAKE_Q;
    const p = await mcpCall('Gmail','search_threads',{query:q, pageSize:15});
    const threads = (p && (p.threads||p.thread)) || [];
    const seen = new Set(S.intakeSeen||[]), before = seen.size;
    const known = new Set(leadList().map(l=>l.src).filter(Boolean));
    for(const th of threads.slice(0,10)){
      if(!th || !th.id || seen.has(th.id) || known.has('gmail:'+th.id)) continue;
      const t = await mcpCall('Gmail','get_thread',{threadId:th.id, messageFormat:'PLAIN_TEXT'});
      const m = ((t && t.messages)||[])[0] || ((th.messages||[])[0]) || {};
      const text = `Subject: ${m.subject||''}\nFrom: ${m.sender||''}\nDate: ${m.date||''}\n\n${String(m.plaintextBody||m.snippet||'').slice(0,4000)}`;
      const info = await extractLead(text);
      seen.add(th.id);
      if(info && info.is_lead && await addLeadFromEmail(info, th.id, m.subject)) added++;
    }
    if(seen.size>before){ S.intakeSeen=[...seen].slice(-500); await db.doc('intake/state').set({seen:S.intakeSeen, at:Date.now()}); }
    S.intake.at=Date.now(); lsSet('sapain-intake-ok','1');
    if(manual || added) toast(added ? `${added} new lead${added===1?'':'s'} added from email` : 'No new lead emails');
  }catch(e){ S.intake.err = mcpErrText(e,'Gmail'); if(manual) toast(S.intake.err); }
  S.intakeBusy=false; refreshConnStatus();
}
let timersOn=false;
function startTimers(){
  if(timersOn) return; timersOn=true;
  setInterval(()=>{ if(isHead() && db && mcpNs && S.mode==='cloud' && (S.settings.intake||{}).auto!==false && lsGet('sapain-intake-ok') && document.visibilityState==='visible') checkInbox(false); }, 10*60*1000);
}
let joinAsked=false;
function requestJoin(){ if(joinAsked || !db || !S.uid) return; joinAsked=true; db.doc('requests/'+S.uid).set({at:Date.now()}).catch(()=>{}); }
async function linkMe(id, name){
  if(!S.signed || !S.head) return;
  const ss = plain(S.settings); let c;
  if(id){ c = ss.counsellors.find(x=>x.id===id); if(!c) return; c.uid = S.uid; if(/^Counsellor \d+$/.test(c.name||'') && S.profile && S.profile.name) c.name = S.profile.name; }
  else { if(!name) return; c = {...newCounsellor(), name, uid:S.uid, role:'Admissions head'}; const def = ss.counsellors.find(x=>x.name==='Counsellor 1' && !x.uid && !leadList().some(l=>cid(l.counsellor)===x.id)); if(def){ c.id=def.id; Object.assign(def, c); } else ss.counsellors.push(c); }
  if(await store.saveSettings(ss)){ if(S.draft && !S.dirty) S.draft=plain(S.settings); S.modal=null; renderModal(); renderAll(); toast(`Linked. Your follow-ups now count as ${firstName(c.name||'you')}'s.`, 0, true); const f=S.pendingWho; S.pendingWho=null; if(f) f(); }
}
async function approveReq(uid){
  if(!S.head || !uid) return;
  const to = ($('#req-to-'+uid)||{}).value || '';
  let nm = ''; try{ const ps = await userNs.profiles([uid]); nm = (ps[uid]&&ps[uid].name)||''; }catch(e){}
  const apply = ss => { if(to){ const c=ss.counsellors.find(x=>x.id===to); if(c) c.uid=uid; } else ss.counsellors.push({...newCounsellor(), name:nm||'New counsellor', uid}); };
  const ss = plain(S.settings); apply(ss);
  if(S.draft && S.dirty) apply(S.draft);
  if(await store.saveSettings(ss)){ if(S.draft && !S.dirty) S.draft=plain(S.settings); db.doc('requests/'+uid).delete().catch(()=>{}); toast('Approved. They can start working now.'); renderMain(); }
}

/* ================= actions ================= */
function ensureMe(next){
  if(meId()) return true;
  if(S.signed){ S.pendingWho = next || null; if(!S.head) requestJoin(); S.modal={type:S.head?'link':'pending'}; renderModal(); return false; }
  const act = activeCounsellors();
  if(act.length===1){ S.me=act[0].id; lsSet('sapain-me', S.me); renderMe(); return true; }
  S.pendingWho = next || null; S.modal={type:'who'}; renderModal(); return false;
}
async function chooseMe(id){
  S.me=id; lsSet('sapain-me', id); S.modal=null; renderModal(); renderAll();
  toast(`Hi ${firstName(cName(id))}. Your follow-ups and XP will be counted.`, 0, true);
  const f=S.pendingWho; S.pendingWho=null; if(f) f();
}
async function addMeAndChoose(name){
  name=(name||'').trim(); if(!name) return;
  const existing = counsellors().find(c=>(c.name||'').toLowerCase()===name.toLowerCase()); if(existing){ chooseMe(existing.id); return; }
  const ss=plain(S.settings); const c={...newCounsellor(), name};
  const def = ss.counsellors.find(x=>x.name==='Counsellor 1' && !leadList().some(l=>cid(l.counsellor)===x.id));
  if(def){ def.name=name; c.id=def.id; } else ss.counsellors.push(c);
  if(await store.saveSettings(ss)) chooseMe(c.id);
}
async function saveTouch(){
  const l = S.leads[S.open], w=S.wiz; if(!l||!w) return;
  const out = outcomes(l, w.ch).find(o=>o.key===w.out); if(!out) return;
  if(!ensureMe(()=>saveTouch())) return;
  const now=Date.now(), n=plain(l);
  let code = out.code + (out.reason && w.reason ? w.reason : '');
  let xp = (XP_CH[w.ch]||5) + (out.done?5:0) + (out.bonus||0);
  const entry = {t:now, by:meId(), stage:l.stage, ch:w.ch, out:out.key, code, done:out.done, reason:out.reason?(w.reason||''):'', temp:(w.temp && w.temp!==l.temp) || out.temp ? (w.temp||'') : '', note:(w.note||'').trim(), xp};
  if(out.pay){ const amt=num(w.amount); n.payments=[...(n.payments||[]), {t:now, amount:amt, mode:w.pmode||'UPI', ref:(w.ref||'').trim(), by:meId()}]; const f=feeOf(n); code = f.balance>0?'CNV-PART':'CNV'; entry.code=code; entry.amount=amt; }
  n.log = [...(n.log||[]), entry];
  if(!n.firstTouchAt) n.firstTouchAt = now;
  if(out.tries) n.recTries = (n.recTries||0)+1;
  if(w.temp) n.temp = w.temp;
  if(out.reason && w.reason) n.reason = w.reason; else if(out.done) n.reason = '';
  if(out.reason==='obj' && REASON_TO_CONCERN[w.reason]) addConcernTo(n, REASON_TO_CONCERN[w.reason], w.note, meId());
  detectConcerns(w.note).forEach(id=>addConcernTo(n, id, w.note, meId()));
  n.stage = out.to; n.code = code;
  if(!n.counsellor) n.counsellor = meId();
  if(out.to==='CLS'){ n.closeCode = closeFromReason(w.reason); n.code = n.closeCode; n.nextAt=null; n.closedAt=now; }
  else if(out.to==='REG'){ n.nextAt=null; n.regAt=now; }
  else n.nextAt = fromInput(w.next);
  if(out.key==='HOT'){ if(!n.batchId){ const lb=launchBatch(); if(lb) n.batchId=lb.id; } }
  S.wiz = {id:l.id};
  if(!(await store.saveLead(n))) return;
  renderDrawer();
  const line = out.to==='REG' ? NYX_AFTER.win : out.to==='CLS' ? NYX_AFTER.close : out.done ? NYX_AFTER.done : NYX_AFTER.notdone;
  toast(`Saved. ${pickOne(line)}`, xp, true);
  if(out.to==='REG' || out.key==='HOT') confetti();
  const lv=levelFor(xpOf(meId())), lb=levelFor(xpOf(meId())-xp); if(lv.idx>lb.idx) toast(`Level up: ${lv.name}!`);
}
async function setStatus(id){
  const l=S.leads[S.open]; if(!l || (l.temp||'')===id) return;
  const now=Date.now(), n=plain(l), from=statusById(l.temp), to=statusById(id);
  n.temp=id;
  n.log=[...(n.log||[]), {t:now, by:meId(), stage:'STS', ch:'X', out:'STATUS', code:'STS-'+id, done:true, reason:'', temp:id, note:`${from?from.name:'No status'} → ${to?to.name:id}`, xp:0}];
  if(await store.saveLead(n)){ renderDrawer(); toast(`Lead status: ${to?to.name:id}`); }
}
async function recordPayment(){
  const l=S.leads[S.open], w=S.wiz||{}; if(!l) return;
  if(!ensureMe(()=>recordPayment())) return;
  const amt=num(w.amount); if(!(amt>0)){ toast('Enter the amount received.'); return; }
  const now=Date.now(), n=plain(l);
  n.payments=[...(n.payments||[]), {t:now, amount:amt, mode:w.pmode||'UPI', ref:(w.ref||'').trim(), by:meId()}];
  const f=feeOf(n);
  n.log=[...(n.log||[]), {t:now, by:meId(), stage:'REG', ch:'X', out:'FEE', code:f.balance>0?'FEE-PART':'FEE-FULL', done:true, reason:'', temp:'', note:`${w.pmode||'UPI'} ${(w.ref||'').trim()}`.trim(), xp:10, amount:amt}];
  S.wiz={id:l.id};
  if(await store.saveLead(n)){ renderDrawer(); toast(f.balance>0?`${money(amt)} recorded · balance ${money(f.balance)}`:'Fully paid', 10); if(!f.balance) confetti(); }
}
async function setFee(field, value){
  const l=S.leads[S.open]; if(!l) return; const n=plain(l);
  n[field]=value; if(field==='batchId'){ n.planId=''; const b=batchById(value); if(b) n.courseId=b.courseId; }
  if(await store.saveLead(n)) renderDrawer();
}

function renderModal(){
  const root=$('#modal-root'); const md=S.modal;
  if(!md){ root.innerHTML=''; return; }
  const st=S.settings;
  if(md.type==='add'){
    const lb = launchBatch(); const defCourse = (lb && lb.courseId) || (courses()[0]||{}).id || '';
    root.innerHTML = `<div class="scrim" data-act="modal-close"></div><form class="modal" id="add-form" aria-label="Add lead">
      <h2>Add a lead</h2>
      <p class="small muted">The lead joins the first follow-up queue with a call due in ${num(st.rules.firstCallMin)||15} minutes.</p>
      <div class="grid2">
        <div class="field"><label for="ad-name">Name *</label><input id="ad-name" name="name" required></div>
        <div class="field"><label for="ad-phone">Phone *</label><input id="ad-phone" name="phone" inputmode="tel" required></div>
        <div class="field"><label for="ad-wa">WhatsApp (if different)</label><input id="ad-wa" name="wa" inputmode="tel"></div>
        <div class="field"><label for="ad-email">Email</label><input id="ad-email" name="email" type="email"></div>
        <div class="field"><label for="ad-source">Source</label><select id="ad-source" name="source">${(st.sources||[]).map(s=>`<option>${esc(s)}</option>`).join('')}</select></div>
        <div class="field"><label for="ad-course">Course</label><select id="ad-course" name="courseId">${courses().map(c=>`<option value="${esc(c.id)}" ${c.id===defCourse?'selected':''}>${esc(c.name||'Unnamed')}</option>`).join('')}</select></div>
        <div class="field"><label for="ad-batch">Batch</label><select id="ad-batch" name="batchId"><option value="">Not decided</option>${batches().filter(b=>b.status!=='Completed').map(b=>`<option value="${esc(b.id)}" data-course="${esc(b.courseId)}" ${lb&&b.id===lb.id?'selected':''}>${esc(b.name||'Unnamed')} · ${esc(fmtDay(b.start))}</option>`).join('')}</select></div>
        <div class="field"><label for="ad-status">Lead status</label><select id="ad-status" name="temp"><option value="">Not known yet</option>${statuses().map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="ad-mode">Mode</label><select id="ad-mode" name="mode"><option>Not decided</option><option>Offline</option><option>Online</option></select></div>
        <div class="field"><label for="ad-coun">Counsellor</label><select id="ad-coun" name="counsellor">${isHead()?'<option value="">Unassigned</option>':''}${(isHead()?activeCounsellors():activeCounsellors().filter(c=>c.id===meId())).map(c=>`<option value="${esc(c.id)}" ${c.id===meId()?'selected':''}>${esc(c.name||'Unnamed')}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="ad-notes">First remark (optional)</label><textarea id="ad-notes" name="remark" placeholder="Which ad or post they came from, what they asked, anything they told you"></textarea></div>
      <div id="add-msg" class="small no"></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-act="modal-close">Cancel</button><button class="btn gold" type="submit">Add lead</button></div>
    </form>`;
    setTimeout(()=>$('#ad-name')&&$('#ad-name').focus(),0);
  } else if(md.type==='who'){
    root.innerHTML = `<div class="scrim" data-act="modal-close"></div><div class="modal" role="dialog" aria-label="Who is working">
      <div class="row" style="gap:14px">${avatar('lg')}<div><h2>Who's working today?</h2><p class="small muted" style="margin-top:2px">Pick your name once. Your follow-ups, XP and streak are saved under it on this device.</p></div></div>
      ${activeCounsellors().length?`<div class="who-grid">${activeCounsellors().map(c=>`<button data-act="who" data-id="${esc(c.id)}">${esc(c.name||'Unnamed')}<div class="hint" style="font-weight:400">${esc(c.role||'')}</div></button>`).join('')}</div>`:''}
      <form id="who-form" class="row" style="align-items:flex-end"><div class="field" style="flex:1;min-width:200px"><label for="who-name">Not on the list? Add your name</label><input id="who-name" placeholder="Your full name" autocomplete="name"></div><button class="btn gold" type="submit">Add me</button></form>
    </div>`;
  } else if(md.type==='hosted-wait'){
    root.innerHTML = `<div class="login-wrap" role="dialog" aria-modal="true" aria-label="Almost there"><div class="login-card">
      <div class="row" style="gap:12px;align-items:center">${avatar('lg')}<div><h2>You're almost in</h2><p class="small muted">Your account isn't linked to a counsellor yet. Ask your team head to send you an invite from Setup → Team. This page updates by itself once they do.</p></div></div>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="logout">Log out</button></div></div></div>`;
  } else if(md.type==='login'){
    root.innerHTML = loginHTML(); setTimeout(()=>{ const i=$('#pw-in')||$('#pw-new'); if(i) i.focus(); }, 30);
    if(S.login.step==='counsellor' && !acctHead() && !linkedId()) requestJoin();
  } else if(md.type==='pw'){
    root.innerHTML = pwModalHTML();
  } else if(md.type==='rename'){
    root.innerHTML = renameModalHTML(); setTimeout(()=>{ const i=$('#rename-in'); if(i){ i.focus(); i.select(); } }, 30);
  } else if(md.type==='report'){
    root.innerHTML = reportModalHTML();
  } else if(md.type==='daily'){
    root.innerHTML = `<div class="scrim"></div><div class="modal daily" role="alertdialog" aria-modal="true" aria-labelledby="daily-h" aria-describedby="daily-p">
      <div class="row" style="gap:14px;align-items:flex-start">${avatar('lg')}<div><span class="eyebrow">${esc(new Date().toLocaleDateString('en-IN',{weekday:'long', day:'numeric', month:'long'}))}</span><h2 id="daily-h">Counselor Reminder</h2><p id="daily-p" class="muted" style="margin-top:4px">Give prospective students and parents accurate information so they can make an informed decision.</p></div></div>
      <ul class="daily-list">
        <li><b>Verify details before sharing them.</b> Check the latest approved course information, fees, batch dates, and refund terms.</li>
        <li><b>Avoid false promises.</b> Only make commitments the company has approved. This includes placements, internships, salaries, certificates, discounts, and refunds.</li>
        <li><b>Be clear about costs and deadlines.</b> Share the full payable amount and any applicable conditions. Quote seat availability and registration deadlines only when confirmed.</li>
        <li><b>Check before you commit.</b> If you're unsure, say, "I'll confirm this with our team and get back to you."</li>
      </ul>
      <div class="row" style="justify-content:flex-end"><button id="daily-ok" class="btn gold" data-act="daily-ok" style="min-width:120px;justify-content:center">OK</button></div>
    </div>`;
  } else if(md.type==='link'){
    const free = activeCounsellors().filter(c=>!c.uid);
    root.innerHTML = `<div class="scrim" data-act="modal-close"></div><div class="modal" role="dialog" aria-label="Link your account">
      <div class="row" style="gap:14px">${avatar('lg')}<div><h2>Which counsellor are you?</h2><p class="small muted" style="margin-top:2px">You're signed in as a team head. Link your account to a counsellor once, so your follow-ups and XP are counted under your name on every device.</p></div></div>
      ${free.length?`<div class="who-grid">${free.map(c=>`<button data-act="link-pick" data-id="${esc(c.id)}">${esc(c.name||'Unnamed')}<div class="hint" style="font-weight:400">${leadList().filter(l=>cid(l.counsellor)===c.id).length} leads</div></button>`).join('')}</div>`:''}
      <form id="link-form" class="row" style="align-items:flex-end"><div class="field" style="flex:1;min-width:200px"><label for="link-name">${free.length?'Not one of these? ':''}Add yourself as a new counsellor</label><input id="link-name" placeholder="Your full name" autocomplete="name" value="${esc((S.profile&&S.profile.name)||'')}"></div><button class="btn gold" type="submit">Add me</button></form>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="modal-close">Not now, I only manage</button></div>
    </div>`;
  } else if(md.type==='pending'){
    root.innerHTML = `<div class="scrim"></div><div class="modal" role="dialog" aria-label="Waiting to join">
      <div class="row" style="gap:14px">${avatar('lg')}<div><h2>You're almost in</h2><p class="small muted" style="margin-top:2px">Your team head needs to add you to the team before you can update leads. I've let them know. This page updates by itself once they do.</p></div></div>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="modal-close">Look around first</button></div>
    </div>`;
  } else if(md.type==='import'){
    root.innerHTML = `<div class="scrim" data-act="modal-close"></div><div class="modal" role="dialog" aria-label="Import result"><h2>Import finished</h2><p>${md.added} lead${md.added===1?'':'s'} added to the ${esc((launchBatch()||{}).name||'')} batch queue. ${md.dup} duplicate${md.dup===1?'':'s'} skipped (same phone number). ${md.bad} row${md.bad===1?'':'s'} skipped with no name or phone.</p><div class="row" style="justify-content:flex-end"><button class="btn gold" data-act="modal-close">Done</button></div></div>`;
  } else if(md.type==='leave'){
    root.innerHTML = `<div class="scrim" data-act="modal-close"></div><div class="modal" role="dialog" aria-label="Unsaved setup"><h2>Save your setup changes?</h2><p>You changed Setup but haven't saved. Unsaved changes are lost if you leave.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="leave-discard">Discard and leave</button><button class="btn gold" data-act="leave-save">Save and continue</button></div></div>`;
  }
}

async function addLead(form){
  const f = Object.fromEntries(new FormData(form).entries());
  f.name=(f.name||'').trim(); f.phone=(f.phone||'').trim();
  if(!f.name || digits(f.phone).length<8){ $('#add-msg').textContent='Enter a name and a valid phone number.'; return; }
  const dup = leadList().find(l=>key10(l.phone)===key10(f.phone));
  if(dup){ $('#add-msg').innerHTML=`This number already belongs to ${esc(dup.name)} (${esc(dup.no)}). Code: L0-DUP. <button type="button" class="btn sm" data-act="open" data-id="${esc(dup.id)}">Open that lead</button>`; return; }
  const now=Date.now(), c=courseById(f.courseId);
  const l = {id:rid('L'), no:nextLeadNo(), name:f.name, phone:f.phone, wa:f.wa||'', email:f.email||'', source:f.source||'', courseId:f.courseId||'', course:c?c.name:'', batchId:f.batchId||'', planId:'', mode:f.mode||'', occupation:'', counsellor:f.counsellor||'', notes:'', remarks:(f.remark||'').trim()?[{id:rid('r'), t:Date.now(), by:meId()||f.counsellor||'', tag:'Detail', text:f.remark.trim()}]:[], stage:'F1', code:f.counsellor?'L0-ASG':'L0-NEW', temp:f.temp||'', reason:'', nextAt:now+(num(S.settings.rules.firstCallMin)||15)*MIN, createdAt:now, log:[], payments:[], recTries:0};
  S.modal=null; renderModal();
  S.dtab='follow';
  if(await store.saveLead(l)){ toast(`${l.no} added · call within ${num(S.settings.rules.firstCallMin)||15} minutes`); S.open=l.id; S.wiz={id:l.id}; S.edit=null; renderDrawer(); }
}
async function saveEdit(){
  const l=S.leads[S.open]; if(!l) return;
  const e=S.edit||{}; const n=plain(l);
  ['name','phone','wa','email','source','courseId','batchId','mode','occupation','counsellor'].forEach(k=>{ if(e[k]!==undefined) n[k]=String(e[k]).trim(); });
  if(e.courseId!==undefined){ const c=courseById(n.courseId); n.course=c?c.name:n.course; }
  if(e.batchId!==undefined && e.batchId!==l.batchId) n.planId='';
  if(e.nextAtInput!==undefined) n.nextAt = fromInput(e.nextAtInput);
  if(!n.name || digits(n.phone).length<8){ toast('A lead needs a name and a valid phone number.'); return; }
  if(n.code==='L0-NEW' && n.counsellor) n.code='L0-ASG';
  S.edit=null;
  if(await store.saveLead(n)){ toast('Lead details saved'); renderDrawer(); }
}
function showCloseBox(){ $('#close-box').innerHTML = `<div class="field" style="margin-top:12px"><label for="cl-code">Close as</label><select id="cl-code">${CLOSE_CODES.map(([c,t])=>`<option value="${c}">${esc(t)}</option>`).join('')}</select><span class="hint">Closing keeps the history. The lead stays in the community unless they asked not to be contacted.</span></div><div class="row" style="margin-top:8px"><button class="btn" data-act="confirm-close">Close this lead</button><button class="btn ghost" data-act="cancel-box">Cancel</button></div>`; }
async function closeLead(){
  const l=S.leads[S.open]; if(!l) return; const code=$('#cl-code').value; const now=Date.now(); const n=plain(l);
  n.log=[...(n.log||[]), {t:now, by:meId(), stage:l.stage, ch:'X', out:'CLOSE', code, done:true, reason:'', temp:'', note:'Closed manually', xp:0}];
  n.stage='CLS'; n.code=code; n.closeCode=code; n.nextAt=null; n.closedAt=now;
  if(await store.saveLead(n)){ toast(`Closed: ${codeLabel(code,false)}`); renderDrawer(); }
}
function confirmDelete(){ $('#close-box').innerHTML = `<div class="banner" style="margin-top:12px">Delete this lead and its whole history? This can't be undone. Closing keeps the history; delete only duplicates or test entries.<div class="row" style="margin-top:8px;width:100%"><button class="btn danger" data-act="confirm-delete">Delete lead</button><button class="btn ghost" data-act="cancel-box">Keep it</button></div></div>`; }
async function reopen(){
  const l=S.leads[S.open]; if(!l) return; const now=Date.now(); const n=plain(l);
  n.log=[...(n.log||[]), {t:now, by:meId(), stage:'CLS', ch:'X', out:'REOPEN', code:'L0-ASG', done:true, reason:'', temp:'', note:'Reopened as a new lead', xp:0}];
  n.stage='F1'; n.code='L0-ASG'; n.closeCode=''; n.reason=''; n.recTries=0; n.nextAt=now+(num(S.settings.rules.firstCallMin)||15)*MIN; if(!n.counsellor) n.counsellor=meId();
  const lb=launchBatch(); if(lb && (!n.batchId || (batchById(n.batchId)||{}).status==='Completed')) n.batchId=lb.id;
  if(await store.saveLead(n)){ S.wiz={id:n.id}; toast('Reopened · start the first follow-up'); renderDrawer(); }
}
async function copyText(t){ try{ await navigator.clipboard.writeText(t); toast('Message copied'); }catch(e){ toast('Copy blocked here. Select the message text and copy it.'); } }

/* setup editing */
function spAdd(path, kind){
  const arr = getPath(S.draft, path);
  if(kind==='course') arr.push(newCourse());
  else if(kind==='batch'){ const b=newBatch((S.draft.courses[0]||{}).id); arr.push(b); if(!S.draft.launchId) S.draft.launchId=b.id; }
  else if(kind==='plan') arr.push(newPlan('',[newPart('Registration',0,0)]));
  else if(kind==='part'){ const last=arr[arr.length-1]; arr.push(newPart(`Instalment ${arr.length}`,0,last?num(last.days)+30:0)); }
  else if(kind==='counsellor') arr.push(newCounsellor());
  else if(kind==='status') arr.push(newStatus());
  else if(kind==='concern') arr.push(newConcern());
  S.dirty=true; renderMain();
}
function spDel(path, i){
  const arr = getPath(S.draft, path); const item = arr[i];
  if(path==='batches' && item && S.draft.launchId===item.id) S.draft.launchId='';
  if(path==='concerns' && item && leadList().some(l=>(l.concerns||[]).some(x=>x.id===item.id))){ toast('Leads have this concern, so it can\'t be removed.'); return; }
  if(path==='batches' && item && leadList().some(l=>l.batchId===item.id)){ toast('Leads are in this batch. Set its status to Completed instead of removing it.'); return; }
  arr.splice(i,1); S.dirty=true; renderMain();
}
async function spSave(){
  const d = S.draft; const ss = normSettings(d);
  ss.counsellors.forEach(c=>{ c.name=(c.name||'').trim(); });
  ss.setupDone = true;
  const ok = await store.saveSettings(ss);
  if(ok){ S.dirty=false; S.draft=plain(S.settings); renderMain(); toast('Setup saved · messages and scripts updated'); }
  return ok;
}

/* Excel */
function crmRows(){ return leadList().sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)).map(crmRow); }
function crmRow(l){ const f=fuStatus(l), fee=feeOf(l), b=leadBatch(l); const s=v=>v==='ok'?'Done':v==='no'?'Not done':''; const last=(l.log||[]).slice(-1)[0];
    return {'Lead ID':l.no||'', 'Name':l.name, 'Phone':l.phone, 'WhatsApp':l.wa||'', 'Email':l.email||'', 'Source':l.source||'', 'Course':courseName(l), 'Batch':b?b.name:'', 'Batch start':b?fmtDay(b.start):'', 'Mode':l.mode||'', 'Counsellor':cName(l.counsellor), 'Stage':STAGE_NAME[l.stage]||l.stage, 'Last result':codeLabel(l.code), 'Lead status':(statusById(l.temp)||{}).name||l.temp||'', 'Reason':REASON_LABEL[l.reason]||l.reason||'', 'First follow-up call':s(f.call), 'First follow-up message':s(f.msg), 'Recovery tries':l.recTries||0, 'Second follow-up':s(f.fu2), 'Third follow-up':s(f.fu3), 'Touches':(l.log||[]).length, 'Last touch':last?fmt(last.t):'', 'Next follow-up':isOpenLead(l)?fmt(l.nextAt):'', 'Payment plan':fee.plan?fee.plan.name:'', 'Total fee':fee.total||'', 'Paid':fee.paid||'', 'Balance':(fee.paid?fee.balance:'')||'', 'Next instalment due':fee.paid&&fee.balance&&fee.nextDue?fmt(fee.nextDue,false):'', 'Created':fmt(l.createdAt), 'Registered on':l.regAt?fmt(l.regAt,false):'', 'About lead':l.notes||'', 'Concerns':(l.concerns||[]).map(c=>concernName(c.id)+(c.status==='resolved'?' (resolved)':'')).join(', '), 'Latest remark':(latestRemark(l)||{}).text||'', 'All remarks':(l.remarks||[]).slice().sort((a,b)=>a.t-b.t).map(r=>`${fmt(r.t,false)} · ${cName(r.by)} · ${r.tag}: ${r.text}`).join(' | ')}; }
function logRows(L){ const r=[]; (L||leadList()).forEach(l=>(l.log||[]).forEach(t=>r.push({_t:t.t,'Date & time':fmt(t.t),'Lead ID':l.no||'','Name':l.name,'Stage':STAGE_NAME[t.stage]||t.stage,'Channel':CH[t.ch]||'','Result':codeLabel(t.code),'Done?':t.done?'Done':'Not done','Reason':REASON_LABEL[t.reason]||t.reason||'','Lead status':(statusById(t.temp)||{}).name||t.temp||'','Amount':t.amount||'','Counsellor':cName(t.by),'Note':t.note||'','XP':t.xp||0}))); return r.sort((a,b)=>a._t-b._t).map(({_t,...x})=>x); }
function remarkRows(L){ const r=[]; (L||leadList()).forEach(l=>(l.remarks||[]).forEach(x=>r.push({_t:x.t,'Date & time':fmt(x.t),'Lead ID':l.no||'','Name':l.name,'Type':x.tag||'','Remark':x.text,'By':cName(x.by)}))); return r.sort((a,b)=>a._t-b._t).map(({_t,...x})=>x); }
function concernRows(L){ const r=[]; (L||leadList()).forEach(l=>(l.concerns||[]).forEach(c=>r.push({_t:c.at,'Raised on':fmt(c.at),'Lead ID':l.no||'','Name':l.name,'Source':l.source||'','Course':courseName(l),'Concern':concernName(c.id),'Status':c.status==='resolved'?'Resolved':'Open','Raised by':cName(c.by),'What they said':c.note||'','How it was handled':c.how||'','Resolved by':cName(c.resolvedBy),'Resolved on':c.resolvedAt?fmt(c.resolvedAt):'','Lead stage now':STAGE_NAME[l.stage]||l.stage}))); return r.sort((a,b)=>a._t-b._t).map(({_t,...x})=>x); }
function payRows(L){ const r=[]; (L||leadList()).forEach(l=>(l.payments||[]).forEach(p=>r.push({_t:p.t,'Date':fmt(p.t),'Lead ID':l.no||'','Name':l.name,'Batch':(leadBatch(l)||{}).name||'','Amount':num(p.amount),'Paid by':p.mode||'','Reference':p.ref||'','Recorded by':cName(p.by)}))); return r.sort((a,b)=>a._t-b._t).map(({_t,...x})=>x); }
function batchRows(){ return batches().map(b=>{ const L=leadList().filter(l=>l.batchId===b.id); let col=0,pen=0; L.filter(l=>l.stage==='REG'||l.stage==='CNV').forEach(l=>{const f=feeOf(l); col+=f.paid; pen+=f.balance;}); return {'Batch':b.name,'Course':(courseById(b.courseId)||{}).name||'','Status':b.status,'Start':fmtDay(b.start),'Timing':b.timing,'Seats':num(b.seats),'Registered':L.filter(l=>l.stage==='REG').length,'Seats left':seatsLeft(b),'Registration fee':num(b.regFee),'Payment plans':(b.plans||[]).map(p=>`${p.name}: ${p.parts.map(partText).join(', ')}`).join(' | '),'Collected':col,'Pending':pen}; }); }
function summaryAoa(){ const m=metrics(); return [['sapAIn admissions summary', fmt(Date.now())],[],['Total leads',m.n],['Contacted (first follow-up done)',m.contacted.length],['Contact rate',m.pctf(m.contacted.length,m.n)],['Reached second follow-up',m.f2.length],['Visit / Meet done',m.vm.length],['Reached third follow-up',m.f3.length],['Converted (paid)',m.cnv.length],['Registered',m.reg.length],['Closed',m.closed.length],['Conversion rate',m.pctf(m.reg.length,m.n)],['Fees collected',m.collected],['Fees pending',m.pending],[],['Source','Leads','Registered'],...Object.entries(m.bySource).map(([s,b])=>[s,b.n,b.r])]; }
async function exportExcel(){
  if(!isHead()) return;
  if(typeof XLSX==='undefined'){ toast('Excel library did not load. Check your connection and reload.'); return; }
  if(!downloads){ toast('Downloads are not available in this view. Open the page on claude.ai to export.'); return; }
  const summary=summaryAoa();
  const wb=XLSX.utils.book_new();
  const add=(rows,name,w)=>{ const ws=XLSX.utils.json_to_sheet(rows.length?rows:[{}]); if(w) ws['!cols']=w.map(x=>({wch:x})); XLSX.utils.book_append_sheet(wb, ws, name); };
  add(crmRows(),'CRM',[13,22,14,14,22,12,30,18,12,10,16,14,16,11,14,10,12,8,10,10,8,16,16,16,10,10,10,14,16,14,40,40,40,80]);
  add(logRows(),'Follow-up log',[16,14,22,14,13,18,9,18,11,10,16,36,6]);
  add(remarkRows(),'Remarks',[16,14,22,14,80,16]);
  add(concernRows(),'Concerns',[16,14,22,14,30,26,10,16,50,50,16,16,16]);
  add(payRows(),'Payments',[16,14,22,18,10,14,18,16]);
  add(batchRows(),'Batches',[22,30,16,14,20,8,11,10,15,60,12,12]);
  add(teamRows(),'Team',[20,12,16,14,24,8,12,8,10,9,11,16]);
  add(reportRows(),'Daily reports',[12,18,12,16,10,10,10,12,12,12,10,30,12,12,12,12,40]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Summary');
  const d=new Date(); const name=`sapAIn-CRM-${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}.xlsx`;
  const buf = XLSX.write(wb,{bookType:'xlsx',type:'array'});
  try{ await downloads.save({filename:name, data:new Uint8Array(buf)}); toast('Excel CRM downloaded'); }
  catch(e){ if(e && e.code==='declined') return; if(e && e.code==='rate_limited'){ toast('A download is already waiting for your OK.'); return; } toast('Could not download the Excel file here.'); }
}
async function importFile(file){
  if(typeof XLSX==='undefined'){ toast('Excel library did not load.'); return; }
  let rows=[];
  try{ const wb=XLSX.read(await file.arrayBuffer(),{type:'array'}); const ws=wb.Sheets[wb.SheetNames[0]]; rows=XLSX.utils.sheet_to_json(ws,{defval:'',raw:false}); }
  catch(e){ toast('Could not read that file. Use .xlsx, .xls or .csv.'); return; }
  const pick=(r,keys)=>{ for(const k of Object.keys(r)){ const lk=k.toLowerCase().trim(); if(keys.some(x=>lk===x||lk.includes(x))){ const v=String(r[k]).trim(); if(v) return v; } } return ''; };
  const seen=new Set(leadList().map(l=>key10(l.phone))); const lb=launchBatch();
  let added=0, dup=0, bad=0; const now=Date.now(); const toSave=[];
  for(const r of rows){
    const name=pick(r,['full name','name']); const phone=pick(r,['phone','mobile','contact','number']);
    if(!name || digits(phone).length<8){ bad++; continue; }
    if(seen.has(key10(phone))){ dup++; continue; }
    seen.add(key10(phone));
    const coun=cid(pick(r,['counsellor','counselor','assigned'])); const cn=pick(r,['course','program','interest']); const c = courses().find(x=>x.name.toLowerCase()===cn.toLowerCase()) || (lb && courseById(lb.courseId)) || courses()[0];
    toSave.push({id:rid('L'), no:nextLeadNo(added), name, phone, wa:pick(r,['whatsapp']), email:pick(r,['email','mail']), source:pick(r,['source','platform','campaign'])||'Import', courseId:c?c.id:'', course:c?c.name:cn, batchId:(lb && c && lb.courseId===c.id)?lb.id:'', planId:'', mode:pick(r,['mode']), occupation:'', counsellor:coun, notes:'', remarks:(()=>{ const v=pick(r,['note','remark','message','comment','opinion']); return v?[{id:rid('r'), t:Date.now(), by:meId()||coun||'', tag:'Detail', text:v}]:[]; })(), stage:'F1', code:coun?'L0-ASG':'L0-NEW', temp:(()=>{ const v=pick(r,['lead status','status','temperature']).toLowerCase(); const m=statuses().find(x=>x.name.toLowerCase()===v||x.id.toLowerCase()===v); return m?m.id:''; })(), reason:'', nextAt:now+(num(S.settings.rules.firstCallMin)||15)*MIN, createdAt:now, log:[], payments:[], recTries:0});
    added++;
  }
  for(const l of toSave){ if(!(await store.saveLead(l))) break; }
  S.modal={type:'import', added, dup, bad}; renderModal();
}

/* ================= events ================= */
document.addEventListener('click', async ev=>{
  const el = ev.target.closest('[data-act]'); if(!el) return;
  const a = el.dataset.act;
  if(a==='theme'){ S.theme=el.dataset.t; lsSet('sapain-theme', S.theme); if(S.theme==='system') document.documentElement.removeAttribute('data-appearance'); else document.documentElement.setAttribute('data-appearance', S.theme); renderMe(); return; }
  if(a==='help-toggle'){ setTimeout(()=>{ S.helpOpen = el.open; },0); return; }
  if(a==='view'){ ev.preventDefault(); goView(el.dataset.v); return; }
  if(a==='jump'){ ev.preventDefault(); const t=document.getElementById(el.dataset.to); if(t) t.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); return; }
  if(a==='open'){ S.open=el.dataset.id; S.wiz={id:S.open}; S.rmk=null; S.edit=null; S.dtab='follow'; S.modal=null; renderModal(); renderDrawer(); return; }
  if(a==='close'){ S.open=null; S.wiz=null; S.edit=null; renderDrawer(); return; }
  if(a==='add'){ if(S.readOnly){ toast('You have view-only access.'); return; } S.modal={type:'add'}; renderModal(); return; }
  if(a==='modal-close'){ S.modal=null; S.pendingWho=null; renderModal(); return; }
  if(a==='who'){ chooseMe(el.dataset.id); return; }
  if(a==='chat-open'){ S.chatOpen=true; renderChat(); return; }
  if(a==='chat-close'){ S.chatOpen=false; renderChat(); return; }
  if(a==='chat-clear'){ if(!S.chatBusy){ S.chat=[]; renderChat(); } return; }
  if(a==='chat-ask'){ chatAsk(el.dataset.q); return; }
  if(a==='chat-go'){ if(S.open){ S.open=null; S.wiz=null; renderDrawer(); } goView(el.dataset.v); if(window.innerWidth<720){ S.chatOpen=false; } renderChat(); return; }
  if(a==='ask-nyx'){ S.chatOpen=true; renderChat(); return; }
  if(a==='dtab'){ S.dtab=el.dataset.t; renderDrawer(); const d=$('.drawer'); if(d) d.scrollTop=0; return; }
  if(a==='add-concern-toggle'){ S.rmk.addc=!S.rmk.addc; renderDrawer(); return; }
  if(a==='setup-tab'){ ev.preventDefault(); S.setupTab=el.dataset.t; renderMain(); window.scrollTo(0,0); return; }
  if(a==='leave-discard'){ const to=S.modal.to; S.modal=null; renderModal(); S.dirty=false; goView(to); return; }
  if(a==='leave-save'){ const to=S.modal.to; S.modal=null; renderModal(); if(await spSave()) goView(to); return; }
  if(a==='status-filter'){ S.fStatus=el.dataset.s; S.fStage=''; goView('leads'); return; }
  if(a==='nyx'){ S.nyx=(S.nyx+1)%NYX.length; renderMain(); return; }
  if(a==='import'){ if(isHead()) $('#import-file').click(); return; }
  if(a==='export'){ if(isHead()) exportExcel(); return; }
  if(a==='ld-invite'){ ldInvite(el.dataset.id); return; }
  if(a==='ld-role'){ ldMember(el.dataset.uid, {role:el.dataset.role}); return; }
  if(a==='ld-active'){ ldMember(el.dataset.uid, {active:!!el.dataset.on}); return; }
  if(a==='login-step'){ S.login.step=el.dataset.s; S.login.err=''; renderModal(); return; }
  if(a==='login-back'){ S.login.step=''; S.login.err=''; renderModal(); return; }
  if(a==='login-as'){ doLogin('counsellor', el.dataset.id); return; }
  if(a==='logout'){ logout(); return; }
  if(a==='pw-change'){ if(isHead()){ S.login.err=''; S.modal={type:'pw'}; renderModal(); } return; }
  if(a==='rename'){ if(meId()){ S.modal={type:'rename'}; renderModal(); } return; }
  if(a==='code-copy'){ const c=el.dataset.code||''; (navigator.clipboard?navigator.clipboard.writeText(c):Promise.reject()).then(()=>toast('Code copied')).catch(()=>toast(c)); return; }
  if(a==='code-new'){ if(!isHead()) return; const id=el.dataset.id; const codes={...(S.codes||{})}; codes[id]=newCode(); saveCodes(codes).then(ok=>{ if(ok){ toast('New code made. The old one no longer counts.'); renderMain(); } }); return; }
  if(a==='report'){ openReport(el.dataset.c||'', null); return; }
  if(a==='rep-recount'){ const r=S.rep; if(r){ const keep=r.vals.remarks; r.vals={...reportCount(r.c, r.day), remarks:keep}; renderModal(); } return; }
  if(a==='rep-copy'){ (async()=>{ const t=reportText(); try{ await navigator.clipboard.writeText(t); }catch(e){ const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); }catch(_){} ta.remove(); } await saveReport('copy'); toast('Report copied. Paste it in your team WhatsApp group.'); renderModal(); renderMain(); })(); return; }
  if(a==='rep-wa'){ const t=reportText(); const to=digits((S.settings.report||{}).wa||''); window.open(`https://wa.me/${to}?text=${encodeURIComponent(t)}`, '_blank', 'noopener'); saveReport('whatsapp').then(()=>{ renderModal(); renderMain(); }); return; }
  if(a==='daily-ok'){ lsSet(dailyKey(), String(Date.now())); S.modal=null; renderModal(); if(!S.ranRest){ S.ranRest=true; firstRunRest(); } return; }
  if(a==='link-me'){ ev.preventDefault(); S.modal={type:'link'}; renderModal(); return; }
  if(a==='link-pick'){ linkMe(el.dataset.id); return; }
  if(a==='req-approve'){ approveReq(el.dataset.uid); return; }
  if(a==='req-decline'){ if(db) db.doc('requests/'+el.dataset.uid).delete().catch(()=>{}); return; }
  if(a==='sp-unlink'){ const c=S.draft.counsellors[+el.dataset.i]; if(c){ c.uid=''; S.dirty=true; renderMain(); } return; }
  if(a==='sheet-create'){ createSheet(); return; }
  if(a==='sheet-sync'){ (async()=>{ if(S.dirty && !(await spSave())) return; syncSheet(true); })(); return; }
  if(a==='intake-check'){ (async()=>{ if(S.dirty && !(await spSave())) return; checkInbox(true); })(); return; }
  if(a==='clear-samples'){ for(const l of leadList().filter(x=>x.sample)) await store.deleteLead(l.id); toast('Sample leads removed'); return; }
  if(a==='ch'){ S.wiz={id:S.open, ch:el.dataset.ch}; renderDrawer(); return; }
  if(a==='out'){ const L=S.leads[S.open]; const o=L&&outcomes(L,S.wiz.ch).find(x=>x.key===el.dataset.out); S.wiz={...S.wiz, out:el.dataset.out, reason:'', temp: o&&o.autoStatus ? o.autoStatus : (o&&o.temp ? '' : (L&&L.temp)||''), next:undefined, nextAuto:false, checks:[]}; renderDrawer(); return; }
  if(a==='reason'){ S.wiz.reason=el.dataset.r; renderDrawer(); return; }
  if(a==='temp'){ S.wiz.temp=el.dataset.t; renderDrawer(); return; }
  if(a==='check'){ const i=+el.dataset.i; const c=new Set(S.wiz.checks||[]); el.checked?c.add(i):c.delete(i); S.wiz.checks=[...c]; renderDrawer(); return; }
  if(a==='save-touch'){ if(!el.disabled) saveTouch(); return; }
  if(a==='record-pay'){ recordPayment(); return; }
  if(a==='add-remark'){ if(!el.disabled) addRemark(); return; }
  if(a==='concern'){ if(S.readOnly){ toast('You have view-only access.'); return; } concernToggle(el.dataset.k); return; }
  if(a==='concern-resolve'){ concernUpdate('resolve'); return; }
  if(a==='concern-reopen'){ concernUpdate('reopen'); return; }
  if(a==='concern-remove'){ concernUpdate('remove'); return; }
  if(a==='concern-close'){ S.rmk.cfocus=null; renderDrawer(); return; }
  if(a==='sugg-skip'){ S.rmk.skip=[...(S.rmk.skip||[]), el.dataset.k]; const l=S.leads[S.open]; const box=$('#rm-suggest'); if(l&&box) box.innerHTML=suggestHTML(l); return; }
  if(a==='insight-open'){ S.iOpen = S.iOpen===el.dataset.k ? null : el.dataset.k; renderMain(); if(S.iOpen){ const d=document.getElementById('ins-detail'); if(d) d.scrollIntoView({block:'nearest'}); } return; }
  if(a==='backfill'){ if(!el.disabled){ el.disabled=true; backfillRun(); } return; }
  if(a==='insight-leads'){ S.fConcern=el.dataset.k; S.fStage=''; S.fStatus=''; goView('leads'); return; }
  if(a==='rmk-tag'){ S.rmk.tag=el.dataset.t; renderDrawer(); const t=$('#rm-text'); if(t){ t.focus(); t.setSelectionRange(t.value.length,t.value.length); } return; }
  if(a==='rmk-all'){ S.rmk.all=!S.rmk.all; renderDrawer(); return; }
  if(a==='rmk-del'){ deleteRemark(el.dataset.id); return; }
  if(a==='save-about'){ saveAbout(); return; }
  if(a==='cancel-about'){ S.rmk.about=undefined; renderDrawer(); return; }
  if(a==='set-status'){ if(S.readOnly){ toast('You have view-only access.'); return; } setStatus(el.dataset.s); return; }
  if(a==='copy'){ const l=S.leads[S.open]; const t=TPL[el.dataset.tpl]; if(l&&t) copyText(fill(t[1], l, fromInput(S.wiz&&S.wiz.next)||l.nextAt, payExtra(l, S.wiz))); return; }
  if(a==='save-edit'){ saveEdit(); return; }
  if(a==='close-lead'){ showCloseBox(); return; }
  if(a==='confirm-close'){ closeLead(); return; }
  if(a==='delete-lead'){ if(isHead()) confirmDelete(); return; }
  if(a==='confirm-delete'){ const id=S.open; S.open=null; S.wiz=null; renderDrawer(); await store.deleteLead(id); toast('Lead deleted'); return; }
  if(a==='cancel-box'){ $('#close-box').innerHTML=''; return; }
  if(a==='reopen'){ reopen(); return; }
  if(a==='sp-add'){ spAdd(el.dataset.path, el.dataset.kind); return; }
  if(a==='sp-del'){ spDel(el.dataset.path, +el.dataset.i); return; }
  if(a==='sp-launch'){ S.draft.launchId=el.dataset.id; const b=S.draft.batches.find(x=>x.id===el.dataset.id); if(b && b.status==='Completed') b.status='Launching'; S.dirty=true; renderMain(); return; }
  if(a==='sp-save'){ spSave(); return; }
  if(a==='sp-reset'){ S.draft=plain(S.settings); S.dirty=false; renderMain(); toast('Changes discarded'); return; }
});
document.addEventListener('input', ev=>{
  if(ev.target && ev.target.dataset && ev.target.dataset.rep && S.rep){ S.rep.vals[ev.target.dataset.rep]=ev.target.value; const pre=$('#rp-pre'); if(pre) pre.textContent=reportText(); return; }
  const t=ev.target;
  if(t.dataset.sp){ setPath(S.draft, t.dataset.sp, t.dataset.num ? num(t.value) : t.value); if(!S.dirty){ S.dirty=true; refreshSaveBar(); } return; }
  if(t.dataset.spLines){ S.draft[t.dataset.spLines]=t.value.split('\n').map(s=>s.trim()).filter(Boolean); if(!S.dirty){ S.dirty=true; refreshSaveBar(); } return; }
  if(t.dataset.wiz && S.wiz){ S.wiz[t.dataset.wiz]=t.value; if(t.dataset.wiz==='next') S.wiz.nextAuto=false;
    if(t.dataset.wiz==='next' || t.dataset.wiz==='amount'){ clearTimeout(t._r); const id=t.id; t._r=setTimeout(()=>{ const had=document.activeElement===t; renderDrawer(); if(had){ const n=document.getElementById(id); if(n){ n.focus(); try{ n.setSelectionRange(n.value.length,n.value.length); }catch(e){} } } }, 700); }
    return; }
  if(t.dataset.remark && S.rmk){ const had=!!(S.rmk.text||'').trim(); S.rmk.text=t.value; const has=!!t.value.trim(); if(had!==has){ const b=$('[data-act=add-remark]'); if(b) b.disabled=!has||S.readOnly; } clearTimeout(S._sg); S._sg=setTimeout(()=>{ const l=S.leads[S.open]; const box=$('#rm-suggest'); if(l&&box) box.innerHTML=suggestHTML(l); }, 350); return; }
  if(t.dataset.chow && S.rmk){ S.rmk.chow=t.value; return; }
  if(t.dataset.about && S.rmk){ const was=S.rmk.about; S.rmk.about=t.value; if(was===undefined){ renderDrawer(); const n=$('#rm-about'); if(n){ n.focus(); n.setSelectionRange(n.value.length,n.value.length); } } return; }
  if(t.dataset.edit){ const l=S.leads[S.open]; if(!S.edit) S.edit={...l}; S.edit[t.dataset.edit]=t.value; return; }
  if(t.id==='f-q'){ S.q=t.value; clearTimeout(t._q); t._q=setTimeout(()=>{ renderMain(); const n=$('#f-q'); if(n){ n.focus(); n.setSelectionRange(n.value.length,n.value.length); } }, 250); }
});
document.addEventListener('change', ev=>{
  if(ev.target && (ev.target.id==='rp-c' || ev.target.id==='rp-day') && S.rep){ const c = ev.target.id==='rp-c' ? ev.target.value : S.rep.c; const dv = $('#rp-day').value; openReport(c, dv ? dayFromStr(dv) : Date.now()); return; }
  const t=ev.target;
  if(t.id==='rm-type' && S.rmk){ S.rmk.tag=t.value; return; }
  if(t.id==='hd-status'){ if(S.readOnly){ toast('You have view-only access.'); return; } setStatus(t.value); return; }
  if(t.id==='me-sel'){ S.me=t.value; lsSet('sapain-me', S.me); renderAll(); return; }
  if(t.id==='f-stage'){ S.fStage=t.value; renderMain(); return; }
  if(t.id==='f-coun'){ S.fCounsellor=t.value; renderMain(); return; }
  if(t.id==='f-src'){ S.fSource=t.value; renderMain(); return; }
  if(t.id==='f-batch'){ S.fBatch=t.value; renderMain(); return; }
  if(t.id==='f-status'){ S.fStatus=t.value; renderMain(); return; }
  if(t.id==='f-concern'){ S.fConcern=t.value; renderMain(); return; }
  if(t.id==='i-period'){ S.iPeriod=t.value; renderMain(); return; }
  if(t.id==='i-src'){ S.iSource=t.value; renderMain(); return; }
  if(t.id==='i-course'){ S.iCourse=t.value; renderMain(); return; }
  if(t.id==='i-coun'){ S.iCoun=t.value; renderMain(); return; }
  if(t.id==='f-mine'){ S.mine=t.checked; renderMain(); return; }
  if(t.id==='import-file' && t.files[0]){ importFile(t.files[0]); t.value=''; return; }
  if(t.id==='ad-course'){ const sel=$('#ad-batch'); if(sel){ [...sel.options].forEach(o=>{ if(o.value) o.hidden = o.dataset.course!==t.value; }); if(sel.selectedOptions[0] && sel.selectedOptions[0].hidden) sel.value=''; } return; }
  if(t.dataset.sp){ setPath(S.draft, t.dataset.sp, t.dataset.num ? num(t.value) : t.value); S.dirty=true; if(t.tagName==='SELECT' || t.type==='date') renderMain(); else refreshSaveBar(); return; }
  if(t.dataset.spBool){ setPath(S.draft, t.dataset.spBool, t.checked); S.dirty=true; refreshSaveBar(); return; }
  if(t.dataset.fee){ setFee(t.dataset.fee, t.value); return; }
  if(t.dataset.wiz && S.wiz && t.tagName==='SELECT'){ S.wiz[t.dataset.wiz]=t.value; return; }
  if(t.dataset.edit){ const l=S.leads[S.open]; if(!S.edit) S.edit={...l}; S.edit[t.dataset.edit]=t.value; if(t.dataset.edit==='courseId'){ S.edit.batchId=''; renderDrawer(); const d=$('.drawer details'); if(d) d.open=true; } }
});
document.addEventListener('submit', ev=>{ ev.preventDefault(); if(ev.target.id==='pw-login'){ (async()=>{ if(S.login.wait>Date.now()) return; const ok = await checkPw($('#pw-in').value); if(ok){ doLogin('admin'); } else { S.login.fails=(S.login.fails||0)+1; S.login.err='That password is not right.'; if(S.login.fails>=5){ S.login.wait=Date.now()+30000; S.login.fails=0; setTimeout(()=>{ if(S.modal&&S.modal.type==='login') renderModal(); }, 30500); } renderModal(); } })(); return; }
  if(ev.target.id==='pw-create'){ (async()=>{ const a=$('#pw-new').value, b2=$('#pw-new2').value; if(a.length<6){ S.login.err='Use at least 6 characters.'; renderModal(); return; } if(a!==b2){ S.login.err='The two passwords don\'t match.'; renderModal(); return; } if(!(await saveAuth(a))){ S.login.err='Couldn\'t save the password. Try again.'; renderModal(); return; } doLogin('admin'); })(); return; }
  if(ev.target.id==='pw-change'){ (async()=>{ if(!(await checkPw($('#pw-cur').value))){ S.login.err='The current password is not right.'; renderModal(); return; } const a=$('#pw-new').value, b2=$('#pw-new2').value; if(a.length<6){ S.login.err='Use at least 6 characters.'; renderModal(); return; } if(a!==b2){ S.login.err='The two new passwords don\'t match.'; renderModal(); return; } if(!(await saveAuth(a))){ S.login.err='Couldn\'t save the password.'; renderModal(); return; } S.modal=null; renderModal(); toast('Admin password changed'); })(); return; }
  if(ev.target.id==='rename-form'){ renameMe($('#rename-in').value); return; } if(ev.target.id==='link-form'){ linkMe('', ($('#link-name').value||'').trim()); return; } if(ev.target.id==='chat-form'){ const i=$('#chat-in'); const q=i.value; i.value=''; chatAsk(q); return; } if(ev.target.id==='add-form') addLead(ev.target); if(ev.target.id==='who-form') addMeAndChoose($('#who-name').value); });
document.addEventListener('keydown', ev=>{ if(ev.key==='Escape'){ if(S.chatOpen && document.activeElement && document.activeElement.closest && document.activeElement.closest('.chat')){ S.chatOpen=false; renderChat(); return; } if(S.modal){ if(S.modal.type==='daily' || S.modal.type==='login' || S.modal.type==='hosted-wait') return; S.modal=null; renderModal(); } else if(S.open){ S.open=null; S.wiz=null; renderDrawer(); } } });
window.addEventListener('hashchange', ()=>{ const h=location.hash.slice(1); if(VIEWS.some(v=>v[0]===h) && h!==S.view) goView(h); });
setInterval(()=>{ if(S.view!=='setup' && (!document.activeElement || !document.activeElement.closest('#main'))) renderMain(); }, 60000);

/* ================= Nyx chat ================= */
let sampleFn = null;
const VIEW_DESC = {today:'Today: your queue for the day (new leads, overdue, due today, fees due, coming up), Nyx greeting, daily goal ring, leaderboard and open leads by status.', pipeline:'Pipeline: a board with one column per stage (First follow-up, Recovery, Second follow-up, Third follow-up, Payment, Registered, Closed). Click a card to open the lead.', leads:'CRM sheet: the table of every lead with follow-up results (Done / Not done), payments, concerns and latest remark. Search, filter, add, import Excel/CSV and export Excel.', dashboard:'Dashboard: totals, contact rate, speed to lead, visit/Meet rate, conversion rate, fees collected, batches, funnel, objections, lead status, touches, lead quality by source, counsellors.', insights:'Insights: the concerns leads raise (money, location, relocation, timing, parents…), how often, which lower the join rate, what worked, by source/course/counsellor.', setup:'Setup: courses, batches & fees & payment plans, payment & links, counsellors, lead statuses, concerns & how to tackle them, sources & targets. Everything here fills the scripts and WhatsApp messages.', guide:'Guide: how every lead moves, what each result means, codes, statuses and concerns.'};
const RES_WORD = {OK:'completed', NC:'not connected', INC:'started but not completed (call cut or "call later")', ND:'not delivered', NS:'delivered but not seen', Y:'needs the course', N:"doesn't need the course", BKD:'booked', NR:'not reached / no reply', NOSHOW:"didn't come to the visit or Meet", HOT:'confirmed, paying now', DATE:'gave a confirmation date', WRM:'interested, no date yet', FAIL:'still not reached after 3 tries', PEND:'says paid, being verified', PART:'part paid, balance pending', FULL:'fully paid', NEW:'new, not assigned yet', ASG:'assigned to a counsellor', DUP:'duplicate of an existing lead', JUNK:'fake or wrong number'};
const STAGE_WORD = {L0:'Lead intake', F1:'First follow-up', R1:'Recovery', F2:'Second follow-up', F3:'Third follow-up', CNV:'Payment', REG:'Registered', CLS:'Closed', STS:'Lead status change', FEE:'Instalment payment'};
function decodeCode(raw){
  let code=String(raw).toUpperCase().trim(); let reason=''; const hi=code.indexOf('#'); if(hi>0){ reason=code.slice(hi); code=code.slice(0,hi); }
  const close = CLOSE_CODES.find(c=>c[0]===code); if(close) return `${code} means the lead is Closed: ${close[1].toLowerCase()}.${code!=='CLS-DND'?' They stay in the community for workshops and future batches.':' Never message this lead again.'}`;
  const p=code.split('-'); const st=STAGE_WORD[p[0]]; if(!st) return '';
  let txt='';
  if(p[0]==='REG' && p.length===1) txt='Registered: payment recorded, form and checklist done. Welcome to sapAIn.';
  else if(p[0]==='CNV' && p.length===1) txt='Payment received and fully paid for now. Next, the registration form and checklist.';
  else if(p[0]==='STS'){ const x=statusById(p[1]); txt=`A lead status change to ${x?x.name:p[1]}.`; }
  else if(p[0]==='R1' && /^\d$/.test(p[1]||'')) txt=`Recovery, try ${p[1]} of 3: the first follow-up failed and you are trying again at a different time.`;
  else { const ch = p.length===3 ? CH[p[1]] : ''; const res = RES_WORD[p[p.length-1]] || p[p.length-1]; txt = `${st}${ch?', by '+ch.toLowerCase():''}: ${res}.`; }
  if(reason) txt += ` Reason ${reason}: ${(REASON_LABEL[reason]||reason).toLowerCase()}.`;
  const done = /-(OK|Y|N|BKD|HOT|DATE|WRM|PEND|PART|FULL)$/.test(code) || ['CNV','REG','R1-OK'].includes(code);
  const nd = /-(NC|INC|ND|NS|NR|NOSHOW|FAIL)$/.test(code) || /^R1-\d$/.test(code);
  if(done) txt += ' This counts as Done.'; else if(nd) txt += ' This counts as Not done; the attempt is still recorded.';
  return `${raw.toUpperCase()} = ${txt} Codes are written STAGE-CHANNEL-RESULT#REASON.`;
}
const KB = [
  {k:['f1','first follow-up','first follow-up','first followup','fu1'], a:()=>`The first follow-up: ${STAGE_HELP.F1.goal} Done means ${STAGE_HELP.F1.done.toLowerCase()} ${STAGE_HELP.F1.next}`, go:'guide'},
  {k:['r1','recovery'], a:()=>`Recovery: ${STAGE_HELP.R1.goal} ${STAGE_HELP.R1.next}`, go:'guide'},
  {k:['f2','second follow-up','second follow-up','fu2'], a:()=>`The second follow-up: ${STAGE_HELP.F2.goal} ${STAGE_HELP.F2.next}`, go:'guide'},
  {k:['f3','third follow-up','third follow-up','fu3','closing'], a:()=>`The third follow-up is the closing step. ${STAGE_HELP.F3.goal} ${STAGE_HELP.F3.tip}`, go:'guide'},
  {k:['cnv','conversion','payment step'], a:()=>`Payment: ${STAGE_HELP.CNV.goal} Choose the batch and payment plan in "Fee & payment", record the payment, then complete the registration checklist.`},
  {k:['reg','registered','registration'], a:()=>`Registered: ${STAGE_HELP.REG.goal} Remaining instalments appear on Today under "Fees due".`},
  {k:['cls','closed','close a lead','close lead'], a:()=>`Closed: ${STAGE_HELP.CLS.goal} To close a lead yourself: open it → Details & history → Close lead, and pick the reason. You can reopen it any time.`},
  {k:['pipeline','board','kanban'], a:()=>VIEW_DESC.pipeline, go:'pipeline'},
  {k:['crm','crm sheet','sheet','table','excel sheet'], a:()=>VIEW_DESC.leads+' CRM stands for Customer Relationship Management: one place that keeps every lead and every conversation.', go:'leads'},
  {k:['dashboard','report','kpi','numbers'], a:()=>VIEW_DESC.dashboard, go:'dashboard'},
  {k:['insight','insights','pattern','patterns','analysis'], a:()=>VIEW_DESC.insights, go:'insights'},
  {k:['setup','settings','configure'], a:()=>VIEW_DESC.setup, go:'setup'},
  {k:['today','queue','my leads'], a:()=>VIEW_DESC.today, go:'today'},
  {k:['guide','how it works','help'], a:()=>VIEW_DESC.guide, go:'guide'},
  {k:['login','log in','logout','log out','password','admin password','switch user'], a:()=> HOSTED ? 'Everyone logs in with their own email and password. Forgot it? Use "Forgot password" on the login page. Press Log out (under your name) to switch to someone else. Team heads invite counsellors under Setup → Team.' : 'When the Lead Desk opens, choose Admin or Counsellor. Admins type the admin password; counsellors tap their name. Press Log out (under your name) to switch to someone else. A team head can change the admin password in Setup → Team.'},
  {k:['rename','change my name','my name','name change'], a:()=>'Press Rename next to your name (top left on a computer, top of the screen on a phone), type the name you want, and save. Everyone on the team sees the new name on your leads, follow-ups and daily report.'},
  {k:['daily report','report','evening report','end of day'], a:()=>'At the end of the day, open Today and press "Daily report". The Lead Desk fills in your leads, calls, connected leads, follow-up calls, Meets and visits booked, deals closed and the month so far from what you logged. Check the numbers, add remarks, then press "Send on WhatsApp" or "Copy report". Team heads see who has sent theirs on the Dashboard.', go:'today'},
  {k:['head','team head','role','roles','access','permission','manager','counsellor access'], a:()=>'There are two roles. Team heads (the owner and anyone given edit access to the Lead Desk) see Dashboard, Insights and Setup, change courses, fees, batches and payment plans, export the CRM, reassign or delete leads, and run the email and Google Sheet connections. Counsellors see Today, Pipeline, the CRM sheet and the Guide, and work on their own leads. A new counsellor opens the Lead Desk, and the team head approves them under Setup → Team.', go:'guide'},
  {k:['code','status code','codes'], a:()=>'The app saves every follow-up result in plain words, like "First follow-up · Call started but not completed (busy)". A short code is kept behind the scenes for reports. If you ever see a code such as F1-C-INC, paste it here and I will explain it.', go:'guide'},
  {k:['done','not done'], a:()=>'Done means a real conversation happened or a real result was recorded: the lead talked, replied, booked, decided or paid. Not done means you tried but didn\'t reach them (no answer, call cut, not delivered, not seen, no-show). Both are recorded.'},
  {k:['lead status','status','hot','warm','cold','positive','negative'], a:()=>`Lead status says how likely the lead is to join, separate from the stage: ${statuses().map(x=>`${x.name} (${x.meaning.replace(/\.$/,'').toLowerCase()})`).join(', ')}. Change it from the dropdown at the top of any lead.`},
  {k:['concern','concerns','problem','objection','money problem','relocation','location'], a:()=>'Concerns are the problems a lead raises: money, location, relocation, timing, parents and more. Mark them in a lead under "Remarks & concerns"; I also spot them in what you type. When you solve one, mark it resolved and write how. Insights shows the patterns.', go:'insights'},
  {k:['remark','remarks','note','notes'], a:()=>'Open a lead → "Remarks & concerns". Write "About this lead" once, then add remarks (type: detail, opinion, concern, parent/family, payment, other). Each is saved with your name and the time; the latest shows on Today and in the CRM sheet.'},
  {k:['add lead','new lead','add a lead','create lead'], a:()=>'Click "Add lead" (on Today or the CRM sheet), enter name and phone, pick source, course and batch, and press Add lead. The first call is due within the time set in Setup (15 minutes by default).', go:'today'},
  {k:['import','upload excel','upload'], a:()=>'Go to CRM sheet → "Import Excel / CSV". Columns named Name, Phone, Email, Source, Course, Counsellor, Status and Remark are read. Duplicate phone numbers are skipped.', go:'leads'},
  {k:['export','download','excel'], a:()=>'Click "Export Excel CRM" on the CRM sheet, Dashboard or Insights. You get one workbook with sheets for CRM, Follow-up log, Remarks, Concerns, Payments, Batches and Summary.', go:'leads'},
  {k:['log a follow-up','log follow-up','how to follow up','follow up','call'], a:()=>'Open the lead → Follow-up tab. 1) Pick Call or Message. 2) Use the script or message shown. 3) Pick what happened. 4) Fill anything it asks (reason, status, next date) and press Save follow-up. The app sets the code and moves the lead.'},
  {k:['payment','instalment','installment','fee','fees','emi','balance','plan'], a:()=>'Payment plans are set per batch in Setup → Batches & fees. When a lead confirms (third follow-up → Confirmed), open "Fee & payment", choose the batch and plan, then log "Payment received" with the amount. Balance and next due date are worked out for you; later instalments are recorded from the same box.', go:'setup'},
  {k:['batch','launch','launching'], a:()=>'Batches are created in Setup → Batches & fees: course, batch name, start date, seats, registration fee and payment plans. Tick "Launching now" and new leads join that batch automatically.', go:'setup'},
  {k:['xp','level','streak','points','leaderboard','goal'], a:()=>'You earn XP for every follow-up: call 10, message 5, office visit 25, Google Meet 20, +5 when done, +40 when a lead confirms, +100 for a registration, +10 per instalment. Levels go Rookie → Connector → Follow-up Pro → Closer → Admissions Star → Legend. A streak counts days in a row with at least one follow-up.'},
  {k:['dark','light','theme','night'], a:()=>'Use the Auto / Light / Dark switch at the bottom of the sidebar. Auto follows your device.'},
  {k:['my name','change name','signed in','who am i','counsellor name'], a:()=>'Pick your name in "Signed in as" at the bottom of the sidebar. To add or rename counsellors, go to Setup → Counsellors.', go:'setup'},
  {k:['bracket','brackets','[batch]','missing'], a:()=>'Words in [brackets] in a message are details missing from Setup (for example [batch] or [fee]). Fill them in Setup once and every message updates.', go:'setup'},
  {k:['whatsapp','message template','template'], a:()=>'After you pick what happened, the right WhatsApp message appears with the lead\'s name filled in. Press "Send on WhatsApp" to open it, or "Copy message".'},
  {k:['delete','remove lead'], a:()=>'Open the lead → Details & history → Delete. Only delete duplicates or test entries; closing a lead keeps its history.'},
  {k:['nyx','who are you'], a:()=>'I\'m Nyx, the sapAIn guide. Ask me anything about using the Lead Desk: the follow-up steps, pages, how to log a follow-up, payments, concerns.'}
];
function kbMatch(q){
  const t=' '+q.toLowerCase().replace(/[?.!,]/g,' ').replace(/\s+/g,' ')+' ';
  let best=null, bestScore=0;
  for(const e of KB){ let sc=0; for(const k of e.k){ const re=new RegExp('(^|[^a-z0-9])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^a-z0-9])'); if(re.test(t)) sc += k.length>3?2+k.split(' ').length:2; } if(sc>bestScore){ bestScore=sc; best=e; } }
  return best ? {e:best, score:bestScore} : null;
}
function nyxKnowledge(){
  const st=S.settings, lb=launchBatch();
  return [
   'You are Nyx, a calm meditating black cat and the guide inside "sapAIn Lead Desk", the admissions follow-up system of sapAIn Academy (School of Design & Visual Culture, Kerala). You help counsellors and staff use this platform.',
   'RULES: Always use full words: first follow-up, second follow-up, third follow-up, recovery, payment, registered, closed, and plain result names like "call not connected". Never use short forms or codes such as F1, F2, CNV or F1-C-OK unless the person asks about one, and then explain it in full words. Answer only about using this platform and the admissions follow-up process it supports. If asked anything else, say in one sentence that you only help with the Lead Desk. Keep answers short and simple: 1–4 sentences, or a short numbered list for steps. Plain words, no jargon. Reply in the language the person writes in (English or Malayalam). Never invent features, numbers, fees or policies that are not described below; if unsure, say so and point to the Guide. Do not use markdown headings; **bold** is fine. If a page would help, end with one tag like [[open:setup]] using one of: today, pipeline, leads, dashboard, insights, setup, guide.',
   'PAGES: '+Object.values(VIEW_DESC).join(' '),
   'FLOW: Every lead gets three structured follow-ups before it is converted or closed. Stages: '+['F1','R1','F2','F3','CNV','REG','CLS'].map(k=>`${STAGE_NAME[k]}: ${STAGE_HELP[k].goal} Next: ${STAGE_HELP[k].next}`).join(' | '),
   'LOGGING A FOLLOW-UP: open a lead → Follow-up tab → pick channel (Call, Message, Office visit, Google Meet) → follow the script → pick the result → fill what it asks (reason, lead status, next date) → Save. The app sets the code, moves the stage, schedules the next follow-up and shows the WhatsApp message to send.',
   'CODES: STAGE-CHANNEL-RESULT#REASON. Channels C call, M message, V office visit, G Google Meet. Results: '+Object.entries(RES_WORD).map(([k,v])=>`${k} ${v}`).join(', ')+'. Reasons: '+[...REACH,...OBJ].map(([k,v])=>`${k} ${v}`).join(', ')+'. Closed codes: '+CLOSE_CODES.map(([k,v])=>`${k} ${v}`).join(', ')+'. Done = real conversation/result; Not done = tried but not reached.',
   'LEAD STATUS (how likely to join, separate from stage): '+statuses().map(x=>`${x.name}: ${x.meaning}`).join(' ')+' Set it from the dropdown at the top of a lead.',
   'CONCERNS (problems leads raise): '+concernsList().map(c=>`${c.name} (tackle: ${c.tackle})`).join(' ')+' Mark them in the lead under Remarks & concerns; Nyx also detects them from remark text; mark resolved with how it was handled. Insights shows counts, % of leads, join rate vs overall, what worked.',
   'REMARKS: Lead → Remarks & concerns: "About this lead" profile plus timestamped remarks with a type.',
   'PAYMENTS: Setup → Batches & fees holds registration fee and payment plans (instalments with amount and due-after days). In the Payment step, choose batch + plan in "Fee & payment", log "Payment received"; balance and next due date are automatic; registered students with instalments due show on Today under Fees due.',
   'PLAYBOOK RULES: '+GOLDEN.join(' ')+' Objection answers: '+OBJ.map(x=>`${x[1]} → ${x[2]}`).join(' ')+' Recovery fixes: '+REACH.map(x=>`${x[1]} → ${x[2]}`).join(' '),
   'OTHER: Add lead button (Today / CRM sheet); import Excel/CSV and export Excel (sheets: CRM, Follow-up log, Remarks, Concerns, Payments, Batches, Summary) on CRM sheet; XP: call 10, message 5, visit 25, Meet 20, +5 done, +40 confirmed, +100 registered; levels Rookie, Connector, Follow-up Pro, Closer, Admissions Star, Legend; streak = days in a row with a follow-up; theme switch Auto/Light/Dark in the sidebar; "Signed in as" picks the counsellor; [brackets] in messages = missing Setup details; Playbook link opens the full counsellor playbook.',
   `CURRENT SETUP: courses ${courses().map(c=>`${c.name}${c.duration?` (${c.duration})`:''}`).join('; ')||'none'}; launching batch ${lb?`${lb.name}, starts ${fmtDay(lb.start)||'date not set'}, registration fee ${money(lb.regFee)||'not set'}`:'not set'}; counsellors ${activeCounsellors().map(c=>c.name).join(', ')||'none'}.`,
   `CONTEXT: the person is on the ${S.view} page${S.open&&S.leads[S.open]?`, with a lead open at stage ${S.leads[S.open].stage} (${STAGE_NAME[S.leads[S.open].stage]})`:''}.`
  ].join('\n\n');
}
const CHAT_SUGG = ['What is the first follow-up?','What is Recovery?','What is the pipeline?','What is the CRM sheet?','How do I log a follow-up?','How do I record a payment?','What are concerns?'];
function chatFmt(txt){
  let go=null; txt=String(txt).replace(/\[\[open:(\w+)\]\]/g,(m,v)=>{ if(VIEWS.some(x=>x[0]===v)) go=v; return ''; }).trim();
  let h=esc(txt).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
  if(go) h += `<div class="go"><button class="btn sm" data-act="chat-go" data-v="${go}">Open ${esc((VIEWS.find(x=>x[0]===go)||[])[1]||go)}</button></div>`;
  return h;
}
function renderChat(){
  const root=$('#chat-root'); if(!root) return;
  document.body.classList.toggle('on-setup', S.view==='setup');
  document.body.classList.toggle('drawer-open', !!S.open);
  if(!S.chatOpen){ root.innerHTML = `<button class="nyx-fab" data-act="chat-open" aria-label="Ask Nyx for help">${avatar()}<span>Ask Nyx</span></button>`; return; }
  const msgs = S.chat||[];
  root.innerHTML = `<section class="chat" role="dialog" aria-label="Ask Nyx">
    <div class="chat-h">${avatar()}<div style="flex:1"><b>Ask Nyx</b><small>Help with using the Lead Desk</small></div>${msgs.length?'<button class="btn sm ghost" data-act="chat-clear">Clear</button>':''}<button class="btn sm ghost" data-act="chat-close" aria-label="Close chat">Close</button></div>
    <div class="chat-b" id="chat-b" aria-live="polite">
      <div class="bub nyx">Hi${meId()?' '+esc(firstName(cName(meId()))):''}. I'm Nyx. Ask me anything about this platform: a step like the <b>first follow-up</b>, what a page does, or how to do something.</div>
      ${msgs.map(m=>`<div class="bub ${m.role==='user'?'me':'nyx'}${m.typing?' typing':''}">${m.role==='user'?esc(m.content):chatFmt(m.content)}</div>`).join('')}
    </div>
    ${msgs.length<2?`<div class="chat-sugg">${CHAT_SUGG.map(q=>`<button data-act="chat-ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`:''}
    <form class="chat-f" id="chat-form"><input id="chat-in" placeholder="Ask about follow-ups, pipeline, payments…" autocomplete="off" aria-label="Your question" ${S.chatBusy?'disabled':''}><button class="btn gold" type="submit" ${S.chatBusy?'disabled':''}>Send</button></form>
  </section>`;
  const b=$('#chat-b'); if(b) b.scrollTop=b.scrollHeight;
  const i=$('#chat-in'); if(i && !S.chatBusy) i.focus();
}
async function chatAsk(q){
  q=String(q||'').trim(); if(!q || S.chatBusy) return;
  S.chat = S.chat||[]; S.chat.push({role:'user', content:q});
  // 1) a status code → decode instantly
  const cm = q.toUpperCase().match(/\b(L0|F1|R1|F2|F3|CNV|REG|CLS|STS|FEE)(-[A-Z0-9]+){0,2}(#[A-Z]+)?\b/);
  if(cm && /-|#/.test(cm[0])){ const d=decodeCode(cm[0]); if(d){ S.chat.push({role:'assistant', content:d+' [[open:guide]]', local:true}); renderChat(); return; } }
  // 2) built-in guide for short, clear questions
  const m = kbMatch(q); const words = q.split(/\s+/).length;
  if(m && (m.score>=4 || words<=6 || (!sampleFn && (words<=10 || m.score>=5)))){ S.chat.push({role:'assistant', content:m.e.a()+(m.e.go?` [[open:${m.e.go}]]`:''), local:true}); renderChat(); return; }
  // 3) ask Claude with the platform knowledge
  if(!sampleFn){ S.chat.push({role:'assistant', content:'I can answer questions about the steps (first, second and third follow-up, recovery, payment), pages (Today, Pipeline, CRM sheet, Dashboard, Insights, Setup), follow-ups, payments, remarks and concerns. Try one of those, or open the Guide. [[open:guide]]', local:true}); renderChat(); return; }
  S.chatBusy=true; const typing={role:'assistant', content:'Nyx is thinking…', typing:true}; S.chat.push(typing); renderChat();
  const turns=[{role:'user', content:nyxKnowledge()+'\n\nThe conversation with the person starts now.'}];
  S.chat.filter(x=>!x.typing).slice(-8).forEach(x=>turns.push({role:x.role, content:x.content}));
  if(turns[1] && turns[1].role!=='user') turns.splice(1,1);
  try{
    const res = await sampleFn(turns, {modelTier:'quick', cache:false, onText:({text})=>{ typing.content=text; typing.typing=false; const bs=document.querySelectorAll('#chat-b .bub'); const last=bs[bs.length-1]; if(last){ last.classList.remove('typing'); last.innerHTML=chatFmt(text); } const b=$('#chat-b'); if(b) b.scrollTop=b.scrollHeight; }});
    typing.content=res.text; typing.typing=false;
  }catch(e){
    typing.typing=false;
    if(e && (e.code==='not_granted'||e.code==='sampling_disabled'||e.code==='not_declared'||e.code==='capability_disabled')){ sampleFn=null; }
    const fb = m ? m.e.a()+(m.e.go?` [[open:${m.e.go}]]`:'') : null;
    typing.content = e && e.text ? e.text : (fb || (e && e.code==='rate_limited' ? 'I\'m getting a lot of questions right now. Try again in a minute, or open the Guide. [[open:guide]]' : 'I couldn\'t answer that just now. Try asking about a stage, a code or a page, or open the Guide. [[open:guide]]'));
  }
  S.chatBusy=false; renderChat();
}
function renderAll(){ renderMe(); renderMain(); renderDrawer(); renderChat(); }
async function fillProfiles(){
  if(!userNs) return; const els=[...document.querySelectorAll('[data-prof],[data-prof-email]')]; if(!els.length) return;
  const ids=[...new Set(els.map(e=>e.dataset.prof||e.dataset.profEmail))];
  let ps={}; try{ ps = await userNs.profiles(ids); }catch(e){ return; }
  els.forEach(e=>{ const id=e.dataset.prof||e.dataset.profEmail; const p=ps[id]||{}; if(e.dataset.prof) e.textContent = p.name || 'Someone'; else e.textContent = p.email || ''; });
}
(function init(){
  const h=location.hash.slice(1); if(VIEWS.some(v=>v[0]===h)){ S.view=h; if(h==='setup') S.draft=plain(S.settings); }
  renderAll(); connect();
})();
