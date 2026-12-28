// Sample data and small rules. Nothing here is real app code: it only makes the design feel alive.
const COL=['#2f9e6e','#e5533a','#3d63dd','#e0a00c','#9a55c4','#0f94a6','#d9487f','#6f7d99'];
const SHAPES=[[4,4,7],[3,4,9],[5,4,5],[4,3,8],[3,3,11],[5,3,7]];
const DAYN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MODES=['Not in the mood','Normal','Super'];
const EX={
 bench:{n:'Bench press',m:['chest'],h:['deltoids','triceps'],w:50,s:['Lie flat with your feet on the floor.','Lower the bar to your chest.','Push up until your arms are straight.']},
 row:{n:'Bent-over row',m:['upper-back'],h:['biceps','trapezius'],w:40,s:['Bend forward and keep your back straight.','Pull the bar to your belly.','Lower it slowly.']},
 press:{n:'Shoulder press',m:['deltoids'],h:['triceps','trapezius'],w:25,s:['Hold the bar at your shoulders.','Push it above your head.','Lower it slowly.']},
 push:{n:'Triceps pushdown',m:['triceps'],h:['forearm'],w:20,s:['Keep your elbows close to your body.','Push the bar down until your arms are straight.','Let it come up slowly.']},
 squat:{n:'Squat',m:['quadriceps'],h:['gluteal','lower-back'],w:55,s:['Put the bar on your upper back.','Sit down until your thighs are level.','Stand up through your heels.']},
 rdl:{n:'Romanian deadlift',m:['hamstring'],h:['gluteal','lower-back'],w:50,s:['Stand with the bar at your thighs.','Push your hips back and lower the bar.','Stand up when your legs feel the stretch.']},
 lunge:{n:'Lunge',m:['gluteal'],h:['quadriceps','hamstring'],w:12.5,s:['Hold one weight in each hand.','Step forward and lower your back knee.','Push back to the start.']},
 calf:{n:'Calf raise',m:['calves'],h:[],w:30,s:['Stand with your feet flat.','Rise onto your toes.','Lower your heels slowly.']},
 pulldown:{n:'Lat pulldown',m:['upper-back'],h:['biceps'],w:40,s:['Hold the bar wide.','Pull it down to your upper chest.','Let it go up slowly.']},
 curl:{n:'Biceps curl',m:['biceps'],h:['forearm'],w:12.5,s:['Hold the weight at your side.','Bend your elbow and lift.','Lower it slowly.']},
 pushup:{n:'Push-up',m:['chest'],h:['triceps','abs'],w:0,s:['Put your hands under your shoulders.','Lower your chest close to the floor.','Push up and keep your body straight.']},
 plank:{n:'Plank',m:['abs'],h:['lower-back'],w:0,u:'sec',s:['Put your elbows under your shoulders.','Lift your knees and keep your body straight.','Hold and breathe.']}};
const MUS={chest:'Chest',deltoids:'Shoulders',biceps:'Biceps',triceps:'Triceps',forearm:'Forearms',abs:'Abs',trapezius:'Traps','upper-back':'Upper back','lower-back':'Lower back',gluteal:'Glutes',quadriceps:'Quads',hamstring:'Hamstrings',calves:'Calves'};
const lvPts=l=>2*l*(l-1),mLevel=p=>{let l=1;while(lvPts(l+1)<=p)l++;return l},xLevel=x=>{let l=1;while(50*l*(l+1)<=x)l++;return l};
// day 0 of the sample is Wednesday, 5 May 2027
const dt=n=>new Date(2027,4,5+n),wd=n=>dt(n).getDay(),dLong=n=>`${DAYN[wd(n)]}, ${dt(n).getDate()} ${MON[dt(n).getMonth()]}`,dShort=n=>`${dt(n).getDate()} ${MON[dt(n).getMonth()].slice(0,3)}`;
const toN=s=>{const[a,b,c]=String(s).split('-').map(Number);return Math.round((new Date(a,b-1,c,12)-new Date(2027,4,5,12))/864e5)},toIso=n=>{const d=dt(n);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
function emptyState(){return{v:2,day:0,mode:1,xp:0,streak:0,zero:false,zeros:0,nid:100,miles:[],projs:[],tasks:[],log:[],notes:[],cats:['Work','Spanish','Study','Gym','Myself'],routine:[],last:{},best:{},mus:Object.fromEntries(Object.keys(MUS).map(k=>[k,0])),week:{},session:null,sessions:[],custom:{},backup:null}}
function sample(){const S=emptyState();
 S.xp=8120;S.streak=41;S.backup=-7;
 S.miles=[{id:1,n:'First habits',a:toN('2027-01-01'),b:toN('2027-03-31'),miss:'Keep one habit and move on.'},{id:2,n:'Speak and run',a:toN('2027-04-01'),b:toN('2027-10-15'),miss:'Take the exam in spring.'},{id:3,n:'Show my work',a:toN('2027-10-16'),b:toN('2028-04-30'),miss:'Show it online first.'},{id:4,n:'The big trip',a:toN('2028-05-01'),b:toN('2028-12-31'),miss:'Travel one month later.'}];
 const P=(id,m,n,c,a,b,fin,share,ok)=>({id,m,n,c,type:'custom',a:toN(a),b:toN(b),fin,share,ok:!!ok});
 S.projs=[P(1,1,'Spanish level check',1,'2027-01-01','2027-01-31','The free check is done',25,1),P(2,1,'Tidy the workshop',3,'2027-01-01','2027-01-15','Every tool has a place',25,1),P(3,1,'Balcony garden',5,'2027-01-01','2027-02-28','Ten plants are growing',25,1),P(4,1,'First 5 km run',4,'2027-03-01','2027-03-31','I ran 5 km without a stop',25,1),
 P(5,2,'Half marathon',0,'2027-04-01','2027-07-18','I finish the race',40),P(6,2,'Spanish exam',1,'2027-01-01','2027-08-31','I pass the B1 exam',40),P(7,2,'Photo course',4,'2027-09-01','2027-10-15','The final project is handed in',20),
 P(8,3,'Photo book',5,'2027-10-16','2028-01-15','The book is printed',50),P(9,3,'Small exhibition',3,'2027-11-01','2028-02-15','Ten photos hang on a wall',30),P(10,3,'Website',0,'2027-12-01','2028-04-30','The site is online',20),
 P(11,4,'Trip to Peru',2,'2028-05-01','2028-08-31','I walked the trail',100),P(12,4,'Trip to Spain',6,'2028-05-01','2028-12-31','I stayed one month',0),
 {id:13,m:0,n:'Gym',c:2,type:'gym',always:true}];
 // c = contribution in %, null means an equal share. std = the standard, good = contribution when the result reaches it.
 let id=0;const O=(p,t,date,c,x={})=>S.tasks.push({id:++id,p,t,date,c,...x}),F=(p,t,fin,c,x={})=>O(p,t,fin,c,{fin,got:c,...x}),R=(p,t,rep,c,n,got,x={})=>S.tasks.push({id:++id,p,t,rep,c,n,got,...x});
 R(5,'Easy run',[1,2,3,4,6],40,80,12,{prio:true});R(13,'Gym',[3,4,6],0,0,0,{prio:true});
 const T=(k,date,x)=>O(6,`Practice exam ${k}`,date,null,{std:7,good:50,rn:'Score',...x});T(1,0,{prio:true});R(6,'Spanish practice',[0,1,2,3,4,5,6],0,0,0);T(2,14);T(3,28);T(4,42);
 O(5,'Check my running shoes',0,5);O(5,'Watch the pacing video',1,5,{prio:true});O(5,'Run 12 km',3,10);O(5,'Run 15 km',10,10);O(5,'Test race',70,10,{std:70,good:15,rn:'Percent of plan'});
 F(5,'Run 8 km',-20,10);F(5,'Test run: 5 km',-12,10,{std:75,good:15,rn:'Percent of plan',res:82,got:15});
 O(7,'Choose a theme',119,30);O(7,'Take 100 photos',128,40);O(7,'Ask for feedback',145,30);O(8,'Choose 40 photos',170,null);O(8,'Write the captions',175,null);O(9,'Find a room',190,null);O(10,'Choose a name',212,null);
 F(1,'Take the free check',-108,60);F(1,'Write down my weak points',-105,40);F(2,'Sort the tools',-118,50);F(2,'Build a shelf',-111,50);F(3,'Buy soil and pots',-80,70);F(3,'Plant the seeds',-68,30);F(4,'Run 5 km',-40,100);
 S.notes=[[0,'I lost 20 minutes on my phone before I started.','Study',5],[-1,'I spoke too fast. Pause after each point.','Work',0],[-2,'I still mix up "ser" and "estar".','Spanish',6],[-4,'Shoulder press felt weak after the bench. Rest 3 minutes.','Gym',13],[-3,'I went to bed late and the next day was heavy.','Myself',0],[-14,'I focus better when the phone is in another room.','Study',5,1],[-20,'Reading out loud helps me remember new words.','Spanish',6,1],[-27,'I checked my phone 5 times in one session.','Study',5]].map((x,i)=>({id:i+1,d:x[0],t:x[1],c:x[2],p:x[3],ok:!!x[4]}));
 S.routine=[{n:'Day A',wd:3,ex:[['bench',4,8],['row',4,8],['press',3,10],['push',3,12]]},{n:'Day B',wd:4,ex:[['squat',4,8],['rdl',3,10],['lunge',3,10],['calf',3,15]]},{n:'Day C',wd:6,ex:[['pulldown',4,10],['pushup',3,12],['curl',3,12],['plank',3,40]]}];
 for(const k in EX){const w=k=='bench'?47.5:EX[k].w,r={plank:40,pushup:14}[k]||8;S.last[k]=[w,r];S.best[k]=[w,r]}
 S.mus={chest:177,deltoids:109,biceps:92,triceps:88,forearm:30,abs:28,trapezius:64,'upper-back':150,'lower-back':31,gluteal:47,quadriceps:70,hamstring:45,calves:15};
 S.sessions=[-4,-6,-7,-11,-13,-14,-18].map((d,i)=>({d,n:['Day C','Day B','Day A'][i%3]}));
 for(let i=-6;i<0;i++){S.log.push({task:4,day:i,p:6,add:0,xp:20});if([1,2,3,4,6].includes(wd(i)))S.log.push({task:1,day:i,p:5,add:.5,xp:20})}
 return S}
const EXAMPLE=`{
  "format": 1,
  "projects": [
    {
      "type": "custom",
      "name": "French certificate",
      "milestone": "New language",
      "start": "2027-05-05",
      "end": "2027-08-31",
      "finished_when": "I pass the B1 exam",
      "share": 100,
      "tasks": [
        { "title": "Practice test 1", "date": "2027-05-05",
          "contribution": 25, "result": "Score",
          "standard": 60, "if_reached": 50 },
        { "title": "Practice test 2", "date": "2027-05-19",
          "contribution": 25, "result": "Score",
          "standard": 60, "if_reached": 50 },
        { "title": "Read 5 short books", "date": "2027-07-01",
          "contribution": 50 },
        { "title": "Learn 10 words", "repeat": "daily" }
      ]
    },
    {
      "type": "gym",
      "name": "Gym",
      "details": {
        "days": [
          { "name": "Legs", "weekday": "friday",
            "exercises": [
              { "name": "Squat", "sets": 4, "reps": 8 },
              { "name": "Calf rais", "sets": 3, "reps": 15 }
            ] }
        ]
      }
    }
  ]
}`;
