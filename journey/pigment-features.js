/* Each story opens with a three-part illustration. The article remains ordinary HTML. */
(()=>{
  document.fonts.ready.then(()=>{
    const c=document.createElement('canvas').getContext('2d');
    const width=w=>{c.font=w+' 75px Archivo';return c.measureText('Hey, I’m Sam.').width};
    if(Math.abs(width(100)-width(800))<.2)document.documentElement.classList.add('systemFace');
  });
  const one=s=>document.querySelector(s),reader=one('#read'),articleBox=one('.reading'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const entry=(parent,tag,css,text)=>{
    const elem=document.createElement(tag);if(css)elem.className=css;if(text)elem.textContent=text;
    parent.append(elem);return elem;
  };
  const work={
    'ai-copilot-rollout':['DoorDash · Production AI','A copilot for the support desk','flow',
      ['The case','Too many tabs, one case.','A support agent needed live data from one tool after another, and the right paragraph of a long playbook.'],
      ['The test','Four defects surfaced.','The sample data looked fine. The real playbook exposed four retrieval bugs, including a rule that discounted the terms agents needed most.'],
      ['The handoff','A team took over.','We reached an internal pilot in four weeks. An outsourced team later took on a queue’s entire web volume in the workspace.']],
    'ai-adoption-program':['DoorDash · AI workshops','After the workshop','gather',
      ['The room','A room full of leaders.','I gave senior leaders a four-step framework they could take back to their teams.'],
      ['The mistake','One missing step.','I had tested access with elevated permissions. One attendee showed me what a newcomer actually saw. We fixed the guide that afternoon.'],
      ['The trip','Mexico City, in person.','In April, DoorDash sent me there to teach AI. Directors and managers spent most of the workshop building an assistant of their own.']],
    'animal-shelter-intake':['Sun Valley Animal Shelter · Volunteer build','Eleven weeks with an animal shelter','shelter',
      ['The problem','Write it. Then type it.','Every new arrival meant a paper form, then the same details typed into PetPoint. An animal couldn’t be listed for adoption until that was done.'],
      ['The first form','I followed the paper.','Then I asked to watch. In 22 minutes I saw how much of my form was someone else’s job, and what the paper had left out.'],
      ['The rebuild','At the shelter a week later.','In early testing with staff, it saved about 20 minutes per animal. I rebuilt their website too, with their real dogs and cats live on the homepage.']],
    'answer-finder':['On-device AI · Answer Finder','A search engine for one person','model',
      ['Vocabulary','67 approved answers.','The answers came first, and I approved every one. The model’s job is to find the one that fits your question.'],
      ['Matching','128 numbers.','The model represents your words as a vector and compares it with 538 sample questions, all on your device.'],
      ['Evaluation','81% right on the first try.','On a held-out set, the correct answer appeared in the top three 93% of the time. The model declined all ten off-topic questions.']],
    'painted-skyline':['Generative art · Phoenix','A mountain in five lights','mountain',
      ['First light','Start with the real ridge.','USGS elevation data gives the painting and the moving contour map the same silhouette.'],
      ['Golden hour','Every stroke leaves a mark.','The renderer presses pigment against simulated paper. A light stroke catches the highest points of its grain.'],
      ['After dark','Change the light.','Keep the mountain in place. Turn on windows across the valley and bring the Milky Way out behind the peak.']],
    'starship-agent-fleet':['Starship Explorer · Creative engineering','Building a ship with AI agents','ship',
      ['The brief','A ship made of code.','The agents generated the surfaces, planets and sound in the browser. I set the boundaries for each part of the build.'],
      ['The test','Build the cameras first.','Fixed camera positions gave me a way to compare the exact same shot after each change.'],
      ['The lesson','Same view. Different light.','The test browser was rendering in software. After I saw the difference, I made visual review on a real GPU part of the process.']],
    'keeping-track':['Claude Code · A build note','One session that keeps track of twenty','model',
      ['The mess','About twenty sessions.','By December I had that many AI coding sessions going, and I was clicking through all of them to see where things stood.'],
      ['The build','One more, to keep track.','It reads the others’ reports, checks the live state for itself, and brings me decisions with a number on each.'],
      ['The limit','It can’t act for me.','A hook stops it from sending, posting, merging or pushing. An instruction in a prompt is advice. A hook runs every time.']],
    'twelve-tools':['DoorDash · 2026','Twelve tools, one year','workforce',
      ['Live','Twelve in one year.','A whole case on one screen. A search that shows its sources. A morning report of what needs a look. All of it for people doing support.'],
      ['Running','Eight still are.','I write the spec and the checks, and AI agents draft most of the code. I test each one, release it and run it.'],
      ['Winding down','Two I’m letting go.','The need moved. Two more I’ve already handed off.']],
    'three-numbers':['DoorDash · Measurement','Three numbers I took back','cost',
      ['The climb','Part of it was me.','A cost dashboard I built showed a climb. I had priced the same list of people every week while people joined and left.'],
      ['The score','Too good to be true.','A quality check of mine stopped reading at a fixed row, so it scored a slice of the week. I posted the lower number.'],
      ['The rule','It never fired.','One rule in an AI grader was meant to send doubtful cases to a person. Across every case I checked, it never had.']],
    'cs-migration':['DoorDash · Program leadership','A partner’s API was going away','migration',
      ['Deadline','Eight months to move.','Stores were still relying on an API that a partner was shutting down. Voluntary migrations were coming in too slowly.'],
      ['Trade-off','Four options on the table.','I modeled the choices and recommended hands-on help for the highest-revenue stores, with lighter outreach for the rest.'],
      ['Result','Under budget.','We kept nearly all the revenue at risk. Escalations dropped from daily to a few per week.']],
    'cs-enablement':['DoorDash · Team development','Teaching people to ship','gather',
      ['Access','First, open the door.','I split access and hands-on work into separate sessions when we found that trying both at once left too little time for either.'],
      ['Practice','Make something useful.','People left with a skill, template or team setup that they could use again at work.'],
      ['Showcase','Show the work in production.','People from the business demonstrated their own builds. I checked the merge records before sharing those stories with leadership.']],
    'cs-mapping':['DoorDash · Full-stack product','Mapping merchants in real time','mapping',
      ['Friction','Days in spreadsheets.','Mapping merchants to accounts meant waiting on a multi-day spreadsheet process.'],
      ['Fault','The data stopped early.','A query service silently capped the rows it returned. I split the queries and made truncation visible.'],
      ['Release','Live, then parked.','It ran in production inside the workforce platform. In October another team took the problem on, so I parked it.']],
    'cs-workforce':['DoorDash · Operations','One view of the queues','workforce',
      ['Inputs','Different names, same queues.','Sources across vendors used different names for the same work. I matched the records and built one view of staffing and service.'],
      ['Risk','A suspicious 100%.','A newer table dropped a column that a metric depended on. Swapping tables would have made that number look perfect.'],
      ['Validation','Check the columns.','A column-by-column check now runs before any table is swapped.']],
    'cs-chatbot':['DoorDash · Merchant support','An answer people could use','chat',
      ['Feedback','“Wall of text, then abandon.”','That was the feedback from the people using the support assistant.'],
      ['Design','Lead with the next action.','I organized each answer into six predictable sections so agents could find what they needed under pressure.'],
      ['Adoption','Shorter by design.','The format keeps answers to a fraction of their old length, and a live support team tested it. Other teams reused the format in their agents.']],
    'cs-cost':['DoorDash · Operations finance','What does one task cost?','cost',
      ['Question','One common unit.','I modeled the cost of a touch and a completed task, both in-house and at vendors.'],
      ['Privacy','Keep small groups private.','Only aggregates can leave the warehouse. The model suppresses groups too small to report.'],
      ['Control','Reconcile every week.','The senior director validated the model. A reconciliation check ran before every weekly release, from July to October.']]
  };
  // ==== From here on: work/pigment/pages.js (package P11). The words above are the story's; this is how a page opens. ====
  // A story opens in the painting its chapter was standing in. The scroll moves one camera through that painting, to two places
  // that were painted again from close by (paint/pages6), while three short lines say what happened. Then the page begins.

  // ---- the pictures: where each one lies in its painting, in the painter's own units ----
  const PLATES={
    'rings':{"world":"storm","rect":[700,742,736,414],"size":[2000,1125],"tone":"#8c5d41"},
    'field':{"world":"storm","rect":[772,622,580,326.25],"size":[2000,1125],"tone":"#5a707a"},
    'rings-tall':{"world":"storm-tall","rect":[1068,800,470,835.56],"size":[900,1600],"tone":"#94593b"},
    'field-tall':{"world":"storm-tall","rect":[880,470,640,1137.78],"size":[900,1600],"tone":"#945b3c"},
    'ribs-tall':{"world":"storm-tall","rect":[1160,822,215,382.22],"size":[900,1600],"tone":"#7b7762"},
    'bow-tall':{"world":"storm-tall","rect":[1200,250,620,1102.22],"size":[900,1600],"tone":"#b88d64"},
    'drop-tall':{"world":"storm-tall","rect":[1335,992,300,533.33],"size":[900,1600],"tone":"#935a3b"},
    'group-tall':{"world":"storm-tall","rect":[1092,762,142,252.44],"size":[900,1600],"tone":"#ba9c73"},
    'still-tall':{"world":"storm-tall","rect":[1040,742,440,782.22],"size":[900,1600],"tone":"#965c3c"},
    'ribs':{"world":"storm","rect":[1098,462,236,132.75],"size":[2000,1125],"tone":"#4e6977"},
    'bow':{"world":"storm","rect":[1210,152,660,371.25],"size":[2000,1125],"tone":"#5b7178"},
    'still':{"world":"storm","rect":[820,850,560,315],"size":[2000,1125],"tone":"#925e41"},
    'drop':{"world":"storm","rect":[888,956,388,218.25],"size":[2000,1125],"tone":"#945e40"},
    'group':{"world":"storm","rect":[846,704,338,190.12],"size":[2000,1125],"tone":"#5a7179"},
    'step':{"world":"rim","rect":[741,891,330,185.62],"size":[2000,1125],"tone":"#f1f6ef"},
    'crowd':{"world":"rim","rect":[1150,773,560,315],"size":[2000,1125],"tone":"#e7ede3"},
    'step-tall':{"world":"rim-tall","rect":[1075,882,250,444.44],"size":[900,1600],"tone":"#e4f2ef"},
    'wall-tall':{"world":"rim-tall","rect":[1075,882,250,444.44],"size":[900,1600],"tone":"#e4f2ef"},
    'six-tall':{"world":"rim-tall","rect":[1075,882,250,444.44],"size":[900,1600],"tone":"#e4f2ef"},
    'tufts-tall':{"world":"rim-tall","rect":[1075,882,250,444.44],"size":[900,1600],"tone":"#e4f2ef"},
    'crowd-tall':{"world":"rim-tall","rect":[1130,576,592,1052.44],"size":[900,1600],"tone":"#e0f1ef"},
    'bark':{"world":"rim-tall","rect":[1400,420,420,236.25],"size":[2000,1125],"tone":"#eae3b9"},
    'wall':{"world":"rim","rect":[560,930,330,185.62],"size":[2000,1125],"tone":"#ecf5ef"},
    'bark-tall':{"world":"rim-tall","rect":[1262,470,540,960],"size":[900,1600],"tone":"#e4f2ee"},
    'bough-tall':{"world":"rim-tall","rect":[1392,222,300,533.33],"size":[900,1600],"tone":"#d2dcb4"},
    'six':{"world":"rim","rect":[560,930,330,185.62],"size":[2000,1125],"tone":"#ecf5ef"},
    'bough':{"world":"rim-tall","rect":[1290,236,300,168.75],"size":[2000,1125],"tone":"#9cdcda"},
    'tufts':{"world":"rim","rect":[1396,990,260,146.25],"size":[2000,1125],"tone":"#eaf1e9"},
    'answers':{"world":"night","rect":[1090,252,620,552],"size":[1860,1656],"tone":"#0f1435"},
    'vector':{"world":"night","rect":[1064,364,540,303.75],"size":[2000,1125],"tone":"#0f1435"},
    'window':{"world":"night","rect":[1262,868,260,146.25],"size":[2000,1125],"tone":"#171b35"},
    'answers-tall':{"world":"night-tall","rect":[1160,284,550,550],"size":[990,990],"tone":"#0e1533"},
    'vector-tall':{"world":"night-tall","rect":[1332,440,236,419.56],"size":[900,1600],"tone":"#0d1531"},
    'window-tall':{"world":"night-tall","rect":[1626,850,176,312.89],"size":[900,1600],"tone":"#171e41"},
    'ship':{"world":"landing","rect":[450,80,1040,585],"size":[2080,1170],"tone":"#eadbd0"},
    'ship-night':{"world":"landing","rect":[450,80,1040,585],"size":[2080,1170],"tone":"#4a5991"},
    'ship-tall':{"world":"landing-tall","rect":[75,0,510,906.5],"size":[900,1600],"tone":"#ecb98d"},
    'ship-night-tall':{"world":"landing-tall","rect":[75,0,510,906.5],"size":[900,1600],"tone":"#4d588e"},
    'runs':{"world":"peaks","rect":[1470,336,880,495],"size":[2000,1125],"tone":"#e1eae7"},
    'line':{"world":"peaks","rect":[1060,700,830,466.88],"size":[2000,1125],"tone":"#f1f5ee"},
    'runs-tall':{"world":"peaks-tall","rect":[1712,506,366,650.67],"size":[900,1600],"tone":"#faf8ed"},
    'line-tall':{"world":"peaks-tall","rect":[1420,690,500,888.89],"size":[900,1600],"tone":"#ebf3ef"},
    'map-cells':{"world":"map","rect":[606,120,620,348.75],"size":[2000,1125],"tone":"#ede3c4"},
    'map-part':{"world":"map","rect":[0,60,1920,1080],"size":[2000,1125],"tone":"#ece1c2"},
    'map-live':{"world":"map","rect":[0,60,1920,1080],"size":[1840,1035],"tone":"#ece1c2"},
    'map-cells-tall':{"world":"map-tall","rect":[980,130,430,764.44],"size":[765,1360],"tone":"#f3e9d4"},
    'map-part-tall':{"world":"map-tall","rect":[760,60,960,1706.67],"size":[828,1472],"tone":"#ede1c2"},
    'map-live-tall':{"world":"map-tall","rect":[760,60,960,1706.67],"size":[765,1360],"tone":"#ede1c2"},
    'stroke':{"world":"ridge","rect":[770,344,460,258.75],"size":[2000,1125],"tone":"#f0dfcf"},
    'desk-form':{"world":"desk","rect":[0,0,2400,1080],"size":[3000,1350],"tone":"#fcf6e9","still":[2196,483,599]},
    'desk-form-tall':{"world":"desk-tall","rect":[0,-70,520,914],"size":[1144,2011],"tone":"#fdf6e9","still":[329,208,240]},
    'desk-first':{"world":"desk","rect":[0,0,2400,1080],"size":[3000,1350],"tone":"#fcf6e9","still":[2196,483,599]},
    'desk-first-tall':{"world":"desk-tall","rect":[0,-70,520,914],"size":[1144,2011],"tone":"#fdf6e9","still":[329,208,240]},
    'desk-second':{"world":"desk","rect":[0,0,2400,1080],"size":[3000,1350],"tone":"#fcf6e9","still":[2196,483,599]},
    'desk-second-tall':{"world":"desk-tall","rect":[0,-70,520,914],"size":[1144,2011],"tone":"#fdf6e9","still":[329,208,240]},
    'ridge-morning':{"world":"ridge","rect":[0,0,2400,1200],"size":[2000,1000],"tone":"#eee7e5"},
    'ridge-morning-tall':{"world":"ridge-tall","rect":[1090,0,895,1200],"size":[900,1207],"tone":"#efe8e5"},
    'ridge-night-tall':{"world":"ridge-tall","rect":[1090,0,895,1200],"size":[900,1207],"tone":"#17122c"},
    'stroke-tall':{"world":"ridge-tall","rect":[985,112,310,551.11],"size":[900,1600],"tone":"#f2e8e2"},
    'quail':{"world":"quail","rect":[0,0,2560,960],"size":[2560,960],"tone":"#eac5af"},
    'quail-tall':{"world":"quail-tall","rect":[0,0,1080,1260],"size":[1080,1260],"tone":"#e6b6a8"},
    'cdmx':{"world":"cdmx","rect":[0,0,2560,1440],"size":[2000,1125],"tone":"#deb89e"},
    'cdmx-tall':{"world":"cdmx-tall","rect":[0,0,1080,1920],"size":[828,1472],"tone":"#ddcfd2"},
    'twenty':{"world":"night","rect":[1064,364,540,303.75],"size":[2000,1125],"tone":"#0f1435"},
    'linked':{"world":"night","rect":[1114,386,480,270],"size":[2000,1125],"tone":"#0e1333"},
    'twenty-tall':{"world":"night-tall","rect":[1332,440,236,419.56],"size":[900,1600],"tone":"#0d1531"},
    'linked-tall':{"world":"night-tall","rect":[1340,450,220,391.11],"size":[900,1600],"tone":"#0d1531"},
    'chairs':{"world":"peaks","rect":[1366,402,520,292.5],"size":[2000,1125],"tone":"#789ca6"},
    'chairs-tall':{"world":"peaks-tall","rect":[1524,640,262,465.78],"size":[900,1600],"tone":"#faf8ed"},
    'quiet':{"world":"peaks","rect":[1090,1006,900,506.25],"size":[2000,1125],"tone":"#eff5ef"},
    'quiet-tall':{"world":"peaks-tall","rect":[1600,1010,420,746.67],"size":[900,1600],"tone":"#eaf3f0"}
  };
  const GROUNDS={"tall":{"ai-copilot-rollout":["#70422d","#73422c","#663b28"],"ai-adoption-program":["#e2f1ee","#e7f3f0","#efe3e4"],"animal-shelter-intake":["#fbf0dc","#fbf0dc","#fbf0dc"],"answer-finder":["#0a0d26","#0b0f29","#121737"],"painted-skyline":["#c4b493","#d0886d","#1a1735"],"starship-agent-fleet":["#efb78b","#f2bd91","#323c6d"],"keeping-track":["#0b0f29","#0c102a","#121737"],"twelve-tools":["#e8f2ef","#fbf9f0","#f0f6f1"],"three-numbers":["#e4f3f0","#e7f3f0","#e7f3f0"],"cs-migration":["#e8f2ef","#e9f0ed","#f4f7f1"],"cs-enablement":["#ebf4ef","#f0e2be","#e2f1ee"],"cs-mapping":["#f5ead0","#f5ebd0","#f5ebd0"],"cs-workforce":["#663b28","#683d28","#5f412d"],"cs-chatbot":["#e7f3f0","#e7f3f0","#e7f3f0"],"cs-cost":["#71402b","#6c4831","#73452d"]},"low":{"ai-copilot-rollout":["#646058","#794c33","#626056"],"ai-adoption-program":["#f3f0e5","#f6f7ee","#e6d2ca"],"animal-shelter-intake":["#f9efd9","#efe5d0","#efe8d3"],"answer-finder":["#0b0f28","#0c102d","#191f41"],"painted-skyline":["#ddd0bf","#e1b69e","#17132c"],"starship-agent-fleet":["#f5d4b0","#cab399","#242e58"],"keeping-track":["#0c102d","#0c102d","#191f41"],"twelve-tools":["#e4eeeb","#e9efe9","#e3f1f0"],"three-numbers":["#f1f3ea","#f6f7ee","#f4f7ee"],"cs-migration":["#e4eeeb","#dfe6df","#f7f9f1"],"cs-enablement":["#d8c8ab","#d0ebdf","#f3f0e5"],"cs-mapping":["#eee2ca","#f7eed8","#f2e4cb"],"cs-workforce":["#626056","#6e7c7a","#516766"],"cs-chatbot":["#e7efe9","#f4f7ee","#e8f1ea"],"cs-cost":["#794b32","#6b665b","#864f35"]}};                              // the color of each stop's lower edge, on a phone upright and on its side (paint/pages6/bar.py)
  const JOURNEY={"storm":{"wide":{"2048":"assets/journey/day/storm-wide-2048.webp","1024":"assets/journey/day/storm-wide-1024.webp"},"tall":{"720":"assets/journey/day/storm-tall-720.webp","540":"assets/journey/day/storm-tall-540.webp"},"tablet":""},"rim":{"wide":{"2048":"assets/journey/day/rim-wide-2048.webp","1024":"assets/journey/day/rim-wide-1024.webp"},"tall":{"720":"assets/journey/day/rim-tall-720.webp","540":"assets/journey/day/rim-tall-540.webp"},"tablet":""},"night":{"wide":{"2048":"assets/journey/night-wide-2048.webp","1024":"assets/journey/night-wide-1024.webp"},"tall":{"720":"assets/journey/night-tall-720.webp","540":"assets/journey/night-tall-540.webp"}},"landing":{"wide":{"2048":"assets/journey/day/landing-r6-wide-2048.webp","1024":"assets/journey/day/landing-r6-wide-1024.webp"},"tall":{"720":"assets/journey/day/landing-r6-tall-720.webp","540":"assets/journey/day/landing-r6-tall-540.webp"},"tablet":"assets/journey/day/landing-r6-tablet-1440.webp"},"peaks":{"wide":{"2048":"assets/journey/day/peaks-wide-2048.webp","1024":"assets/journey/day/peaks-wide-1024.webp"},"tall":{"720":"assets/journey/day/peaks-tall-720.webp","540":"assets/journey/day/peaks-tall-540.webp"},"tablet":""}};                              // the journey's own files, by the names it has them under
  const BASES={
    storm:[0,80,1920,1080],rim:[0,60,1920,1080],night:[0,0,1920,1080],landing:[0,0,1920,1080],peaks:[0,40,2560,1440],'ridge-night':[0,0,2400,1200],
    'storm-tall':[649,195,1271.25,2260],'rim-tall':[1010,190,810,1440],'night-tall':[900,168,956.25,1700],'landing-tall':[0,0,900,1600],'peaks-tall':[1185,325,1012.5,1800]
  };
  // ---- the light a page borrows from its painting ----
  // ink over the picture; the painting's own color, laid under the words (desktop, phone); the accent; how thick that color goes on; then,
  // when it is not the first of the two, the color under the bar, and how thick it lies there: on a phone, where the way back is written on it, and on a screen
  const TONES={
    storm:['light','#2a404a','#5b3423','#c9f5ee',.66,.6,'#2a404a',.88,.84],earth:['light','#54301f','#5b3423','#ffe0bd',.72,.6,'#4d2b1c',.88,.78],pool:['light','#4d2c1d','#5b3423','#ffe0bd',.74,.6,'#31464f',.88,.86],rain:['light','#2b4551','#5b3423','#c9f5ee',.8,.8,'#29424d',.92,.86],bow:['light','#2b4551','#5b3423','#c9f5ee',.9,.8,'#29424d',.92,.86],
    snow:['dark','#fdf8ec','#eef6f1','#8c3817',.78,.55],gold:['dark','#fdf3d9','#eef5ef','#8c3817',.72,.7],air:['dark','#d9f0e6','#f7e6c0','#8c3817',.5,.84],
    night:['light','#0a0e29','#0a0e29','#8fe3d8',.62,.6],sand:['dark','#fdebcd','#f3bd92','#0c4a46',.66,.64,'#8fcdd3',.9],moons:['light','#1b2653','#1a2350','#a9ebe0',.6,.55,'#1b2653',.88,.78],
    slope:['dark','#f7faf2','#fbfaf1','#8c3817',.78,.6],plan:['dark','#faf1dc','#f7ecd3','#0f5550',.76,.86],table:['dark','#fbf2df','#f9ebcf','#0f5550',.5,.5],
    dawn:['dark','#f3ebe6','#f3ebe6','#8c3817',.6,.6],ember:['dark','#fbe6c8','#f8ead8','#8c3817',.55,.55],dark:['light','#150f24','#150f24','#ffcf9a',.6,.6],street:['dark','#fbe3d2','#f4e9ea','#8c3817',.72,.7]
  };
  // steps: [picture, tone, options]. at: where in the picture the camera stands when the screen has another shape. sky: the
  // painting's own sky goes on above its upper edge, and the ridge stands at one height, below the words (seat: top). near: what the
  // camera goes up to on the desk, [left, top, right, bottom] on a screen, then on a phone, counted from the still life's upper right corner in heights of it. door: what the chapter itself is showing when it is left.
  // clear: the height in the painting that has to come out below the way back on a phone, whatever its size; above: the sky over the painting's edge.
  // card: the story as the next one, at the end of another. pic: another picture of it than its first; hold: from which
  // height to which it has to be seen on a wide screen, so that the torn edge never cuts a thing that lies in it; sky: the words stand in the painting's sky,
  // which goes on above it in this color; thick: how thick its color lies under the words. Pairs are for a screen and for a phone.
  const STORIES={
    'ai-copilot-rollout':{from:'copilot',back:'the storm',base:'storm',steps:[['storm','storm'],['rings','pool'],['field','rain']],card:{hold:[.3,.955]}},
    'ai-adoption-program':{from:'workshops',back:'the pines',base:'rim',steps:[['rim','snow'],['step','snow'],['cdmx','street']]},
    'animal-shelter-intake':{from:'rebuild',back:'the desk',base:'desk-form',door:'desk-second',steps:[['desk-form','table',{at:[1,.5],near:[null,[-.704,-.675,.296,.8]]}],['desk-first','table',{near:[[-.942,-.607,.099,.712],[-.875,-.567,.217,.683]]}],['desk-second','table',{near:[[-.942,-.581,.28,.843],[-.908,-.567,.4,.883]]}]],card:{hold:[.03,.935]}},
    'answer-finder':{from:'lab',back:'the night',base:'night',steps:[['answers','night',{frame:'night'}],['vector','night'],['window','night',{at:[.25,.5]}]],card:{pic:'window',hold:[.1,.84],thick:[.34,.2]}},
    'painted-skyline':{from:'map',back:'the mountain',base:'ridge-morning',seat:'top',steps:[['ridge-morning','dawn',{sky:'#f3ebe6'}],['stroke','ember'],['ridge-night','dark',{sky:'#150f24'}]],card:{sky:'#f4ebe7'}},
    'starship-agent-fleet':{from:'ship',back:'the landing',base:'landing',steps:[['landing','sand',{clear:127,above:'#73bcc9'}],['ship','sand',{marks:true,at:[.6,.5]}],['ship-night','moons',{marks:true,at:[.6,.5]}]],card:{hold:[.05,.79]}},
    'keeping-track':{base:'night',steps:[['twenty','night'],['linked','night'],['window','night',{at:[.25,.5]}]],card:{hold:[.1,.84],thick:[.34,.2]}},
    'twelve-tools':{base:'peaks',steps:[['peaks','slope'],['chairs','slope'],['quiet','slope']],card:{hold:[.05,.81]}},
    'three-numbers':{base:'rim',steps:[['crowd','snow'],['step','snow'],['six','snow']]},
    'cs-migration':{base:'peaks',steps:[['peaks','slope'],['runs','slope'],['line','slope']],card:{hold:[.05,.81]}},
    'cs-enablement':{base:'rim',steps:[['bark','gold'],['bough','air'],['rim','snow']]},
    'cs-mapping':{base:'map-part',steps:[['map-cells','plan'],['map-part','plan',{at:[.35,.5]}],['map-live','plan',{at:[.35,.5]}]]},
    'cs-workforce':{base:'storm',steps:[['field','rain'],['bow','bow'],['ribs','rain']],card:{low:[12,'#a3aaa0']}},      // low: on a phone, some more of its own sky, so the torn edge stays clear of the saguaro
    'cs-chatbot':{base:'rim',steps:[['wall','snow'],['six','snow'],['tufts','snow']]},
    'cs-cost':{base:'storm',steps:[['drop','earth'],['group','rain'],['still','earth']]}
  };
  // About and the Lab open under a painting too, but stand still: [picture, ink of the bar over it, where to look when it is cropped: wide, narrow, the air under the bar, the paper below]
  const LEADS={about:['quail','dark','66% 60%','50% 45%','#f7e2d6','#f6e0c9'],experiments:['night','light','60% 82%','50% 26%','#0c1130','#f4e4c2']};
  const whole=s=>s.replace(/\b([A-Za-z]{1,3})-(?=[a-z])/g,'$1-\u2060');      // "in-house" is not broken after its hyphen
  const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=clamp(x),x*x*(3-2*x)),part=(a,b,x)=>ease((x-a)/(b-a));
  const upright=matchMedia('(orientation:portrait) and (max-width:1100px)'),html=document.documentElement;
  const activeKey=()=>one('#read article[data-paper]:not([hidden])')?.dataset.paper;

  // ---- one picture: its file, its place, its size. The journey's own paintings are named as it names them, so none loads twice. ----
  function picture(name,tall=upright.matches){
    const n=tall&&!name.endsWith('-tall')?name+'-tall':name,p=PLATES[n]||PLATES[name];
    if(p)return{name:n,src:'assets/journey/day/page-'+(PLATES[n]?n:name)+'.webp',rect:p.rect,size:p.size,tone:p.tone,world:p.world,still:p.still};
    if(name==='ridge-night')return{name,src:'assets/painted/camelback-night-2400.webp',rect:BASES[name],size:[2400,1200],tone:'#17122c',world:'ridge'};
    const id=n.replace('-tall',''),px=innerWidth*Math.min(2,devicePixelRatio||1),large=tall&&JOURNEY[id].tablet&&window.Paintings?.upright?.(id),size=large?[1440,2560]:tall?(px>=480?[720,1280]:[540,960]):(px>1100?[2048,1152]:[1024,576]);
    return{name:n,src:large?JOURNEY[id].tablet:JOURNEY[id][tall?'tall':'wide'][size[0]],rect:BASES[n],size,tone:TONES[{storm:'storm',rim:'snow',night:'night',landing:'sand',peaks:'slope'}[id]][tall?2:1],world:n,journey:id}
  }
  // the band across the top of About and the Lab is wide even on a tablet: its own shape decides which of the two paintings it takes
  const band=()=>Math.max(300,Math.min(600,Pane.small()*.54,innerWidth<700?600:innerWidth*.58)),leadOf=k=>{const l=LEADS[k],slim=innerWidth<1.2*band();return l&&{pic:picture(l[0],slim),ink:l[1],at:l[slim?3:2],air:l[4],paper:l[5],slim}};
  const cache=new Map();                                   // src → the picture itself, kept so that opening a story twice costs nothing
  function load(src,soon){
    let img=cache.get(src);
    if(!img){
      img=new Image();img.alt='';img.decoding='async';img.draggable=false;if(soon)img.fetchPriority='high';img.src=src;
      img.open=img.decode().then(()=>{img.there=performance.now();stir()},()=>{img.lost=true;stir()});
      cache.set(src,img)
    }
    return img
  }
  // What the first view needs: the step's own picture, and the painting around it when the camera stands farther back than that.
  function first(key){
    const s=STORIES[key],a=picture(s.steps[0][0]),b=picture(s.base),W=innerWidth,H=Pane.small(),c=stand(s.steps[0],W,H);
    return a.world===b.world&&a.src!==b.src&&!inside([c[0],c[1],c[2],c[2]*H/W],a.rect)?[b,a]:[a]
  }
  const warm=key=>{const s=STORIES[key];if(s)for(const p of s.door&&html.dataset.mode==='home'?[picture(s.door),...first(key)]:first(key))load(p.src,true)};

  // ---- the camera: x, y and width of what the screen shows, in the painter's units ----
  // Chapters 3 and 4 are no painting but things on a table: where the paper lies there is measured while the chapter is on the screen.
  let desk=null;
  function measure(){const s=one('#deskArt .stillLife');if(s&&s.offsetHeight&&!(upright.matches&&innerWidth>760))desk={W:innerWidth,H:Pane.small(),x:s.offsetLeft+s.offsetWidth,y:s.offsetTop,h:s.offsetHeight}}
  const inside=(small,big)=>small[0]>=big[0]-1&&small[1]>=big[1]-1&&small[0]+small[2]<=big[0]+big[2]+1&&small[1]+small[3]<=big[1]+big[3]+1;
  // where the chapter itself stands before this picture, exactly
  function chapter(p,W,H){
    const[x,y,w,h]=p.rect;
    if(p.journey&&window.Paintings?.fit){const f=Paintings.fit(p.journey,W,H,upright.matches);if(f)return[x+f.u0*w,y+f.v0*h,f.vw*w]}
    if(p.still&&desk&&desk.W===innerWidth&&desk.H===Pane.small()){const s=desk.h/p.still[2],c=[p.still[0]-desk.x/s,p.still[1]-desk.y/s,W/s];if(c[0]>=x-1&&c[0]+c[2]<=x+w+1&&c[1]>=y-1&&c[1]+H/s<=y+h+1)return c}
    return null
  }
  let lead=0;                                              // upright: where the words begin, from the top
  function stand(step,W,H){
    const[name,,o={}]=step,p=picture(o.frame||name),a=W/H,[x,y,w,h]=p.rect,held=([cx,cy,cw])=>[Math.max(x,Math.min(x+w-cw,cx)),Math.max(y,Math.min(y+h-cw/a,cy)),cw];
    const up=upright.matches,n=o.near&&o.near[up?1:0],near=n&&n.map((v,i)=>p.still[i%2]+v*p.still[2]);
    if(near){
      const[l,t,r,b]=near,s=Math.max(W/w,H/h,up?Math.min(.94*W/(r-l),Math.min(.42*H,lead?lead-Math.max(.15*H,98)-8:H)/(b-t)):Math.min(.53*W/(r-l),.9*H/(b-t)));
      return held(up?[(l+r)/2-W/2/s,t-Math.max(.15*H,98)/s,W/s]:[l-.462*W/s,(t+b)/2-H/2/s,W/s])
    }
    const there=chapter(p,W,H);if(there){if(up&&o.clear)there[1]=Math.min(there[1],o.clear-(way0()+11)*there[2]/W);return there}
    if(o.sky&&H>500){const ch=w/a;return[x,Math.min(y+h-ch,375-(a>=1.7?.405:upright.matches?.575:.51)*ch),w]}      // 375: the summit; in a wide window it stands just under the fact, and the steps lie under the title (pigment-pages.css)
    const cw=Math.min(w,h*a),ch=cw/a,at=upright.matches?[.5,W/H>.6?.3:0]:o.at||[.7,.5];
    return[x+(w-cw)*at[0],y+(h-ch)*at[1],cw]
  }
  const way0=()=>back.offsetHeight?back.getBoundingClientRect().bottom-pin.getBoundingClientRect().top:101;      // where the way back ends
  function between(a,b,t){                                 // towards one fixed point, and as fast at the end as at the start
    const w=a[2]*Math.pow(b[2]/a[2],t),s=Math.abs(b[2]-a[2])<.002*a[2]?t:(w-a[2])/(b[2]-a[2]);
    return[a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s,w]
  }

  // ---- the page's own parts ----
  const root=entry(reader,'div','storyLead');root.hidden=true;reader.prepend(root);
  const pin=entry(root,'div','held');
  const view=entry(pin,'div','view');view.setAttribute('aria-hidden','true');
  const glaze=entry(pin,'div','glaze');glaze.setAttribute('aria-hidden','true');
  entry(pin,'div','melt').setAttribute('aria-hidden','true');
  const upper=entry(pin,'div','topLine');
  const back=entry(upper,'button','returnTo');back.dataset.act='close';
  const arrow=(to,css)=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('class','icon '+css);const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',to);s.append(p);return s};
  const LEFT='M20 12H4m6.5-6.5L4 12l6.5 6.5',DOWN='M12 4v16m-6.5-6.5L12 20l6.5-6.5',UP='M12 20V4M5.5 10.5 12 4l6.5 6.5',RIGHT='M3.5 12h16m-6.5-6.5L19.5 12 13 18.5';
  const backText=document.createElement('span');back.append(arrow(LEFT,'left'),backText);
  const spread=entry(pin,'div','storySpread');
  const words=entry(spread,'div','statement');
  const category=entry(words,'span','projectName');
  const heading=entry(words,'h2','projectTitle');
  const note=entry(words,'div','projectFact'),headline=entry(note,'strong'),sentence=entry(note,'p');
  const tabs=entry(words,'div','beatsNav');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Story highlights');
  const buttons=[0,1,2].map(i=>{const el=entry(tabs,'button');el.onclick=()=>move(i);return el});
  const skip=entry(words,'button','readNow','Read the full story');skip.append(arrow(DOWN,'down'));
  const visual=entry(spread,'div','proofImage');visual.setAttribute('aria-hidden','true');
  const progress=entry(pin,'div','readProgress');
  entry(root,'div','footing').setAttribute('aria-hidden','true');      // where a phone's address bar was: the ground goes on there
  const tooth=entry(root,'div','tooth');tooth.setAttribute('aria-hidden','true');
  const plain=entry(reader,'div','pageLead');plain.hidden=true;plain.setAttribute('aria-hidden','true');reader.prepend(plain);
  const below=entry(articleBox,'div','articleTools');articleBox.prepend(below);
  const stay=entry(below,'div','stay');                      // the box is as long as the article, and this stands still inside it
  const jump=entry(stay,'button','returnTo');jump.append(arrow(UP,'up'));entry(jump,'span','','The pictures');
  const toc=entry(stay,'select','contents');toc.setAttribute('aria-label','Go to a section');
  const readBack=one('.reading > button[data-act="close"]');stay.prepend(readBack);
  const wayback=document.createElement('a');wayback.className='wayback';wayback.hidden=true;wayback.append(arrow(LEFT,'left'),document.createElement('span'));one('.reading footer').prepend(wayback);
  const another=entry(articleBox,'nav','nextStory');another.setAttribute('aria-label','More stories');articleBox.insertBefore(another,one('.reading footer'));

  let key,record,story,tall,active=-1,span=1,at=0,heads=[],worlds=[],cams=[],busy=0,last=0,opened=0,way=null,door=null,came=0,glide=null,rest=0,hold=0,gone=-1,leaving=[];
  const resetScroll=top=>scrollTo({top,behavior:reduce.matches?'instant':'smooth'});
  function move(n){if(reduce.matches){at=n;paint(n);return}resetScroll(n*span/2)}
  jump.onclick=()=>resetScroll(0);
  skip.onclick=()=>resetScroll(scrollY+articleBox.getBoundingClientRect().top-54);
  toc.onchange=()=>{if(toc.selectedIndex){go(heads[toc.selectedIndex-1]);toc.selectedIndex=0}};
  pin.addEventListener('focusin',e=>{if(scrollY>hold+1&&e.target.matches(':focus-visible'))scrollTo({top:hold,behavior:'instant'})});
  stay.addEventListener('focusin',e=>{if(!rest||!e.target.matches(':focus-visible'))return;const d=below.getBoundingClientRect().bottom-rest-stay.offsetHeight;if(d<150)scrollBy({top:d-150,behavior:'instant'})});
  const most=()=>document.documentElement.scrollHeight-innerHeight,spot=el=>Math.max(0,Math.min(most(),scrollY+el.getBoundingClientRect().top-Math.min(130,innerHeight*.16))),go=el=>resetScroll(spot(el));

  // ---- opening and closing ----
  function activate(){
    const reading=html.dataset.mode==='read',a=reading?activeKey():null,on=!!work[a];
    if(a)reader.dataset.page=a;else delete reader.dataset.page;
    root.hidden=another.hidden=!on;below.hidden=!a;readBack.hidden=on;
    if(on){delete readBack.dataset.act;back.dataset.act='close'}else{delete back.dataset.act;readBack.dataset.act='close'}
    reader.classList.toggle('hasCover',on);
    if(way){way.remove();way=null}
    if(a)trail(one('article[data-paper="'+a+'"]'));
    hang(a);
    if(!on){wayback.hidden=true;key=story=null;jump.hidden=true;view.replaceChildren();under();rule();follow();return}
    jump.hidden=false;key=a;opened=performance.now();record=work[key];story=STORIES[key];tall=upright.matches;active=-1;at=clamp(scrollY/Math.max(1,span))*2;
    category.textContent=record[0];heading.textContent=record[1].replace(/\bI /g,'I\u00a0');root.dataset.kind=record[2];root.dataset.seat=story.seat||'';
    backText.textContent=label();
    buttons.forEach((b,i)=>{b.replaceChildren(record[i+3][0]);entry(b,'i')});
    root.style.setProperty('--ground',ground(Math.round(at)));      // before anything is measured: it is there with the picture, and does not fade in
    glide=null;stage();next();resize();
    if(!reduce.matches)[category,heading,note,tabs,skip].forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:620,delay:110+i*55,fill:'backwards',easing:'cubic-bezier(.19,.8,.23,1)'}));
    if(glide&&upright.matches)back.animate([{opacity:0},{opacity:1}],{duration:420,delay:500,fill:'backwards'})      // once the picture has slid out from under it
  }
  const ground=i=>GROUNDS[upright.matches?'tall':'low']?.[key]?.[i]||TONES[story.steps[i][1]][2];      // the color of the picture's lower edge
  // the painting across the top of About and the Lab
  function hang(a){
    const l=leadOf(a);plain.hidden=!l;plain.replaceChildren();if(!l)return;
    const p=l.pic,img=new Image();img.alt='';img.decoding='async';img.fetchPriority='high';img.src=p.src;[img.width,img.height]=p.size;img.style.objectPosition=l.at;
    if(!cache.get(p.src)?.there){const come=()=>img.classList.remove('coming');img.className='coming';img.decode().then(come,come)}      // whole, or not yet: it doesn't roll down line by line
    plain.style.backgroundColor=p.tone;plain.style.setProperty('--air',l.air);plain.dataset.ink=l.ink;plain.dataset.slim=l.slim;plain.append(img);entry(plain,'div','air');entry(plain,'div','tooth')
  }
  // Back says where it goes. Only the chapter the story belongs to has a name of its own.
  function label(){
    const said=document.getElementById('backLabel').textContent;
    return story.from&&said==='Back to the journey'&&Math.round(Passage.read())===Passage.index(story.from)?'Back to '+story.back:said
  }
  // The pictures of one story, in the paintings they belong to. The first is asked for at once, the others when it is there.
  function stage(){
    worlds=[];view.replaceChildren();
    const steps=story.steps.map(s=>({step:s,pic:picture(s[0]),o:s[2]||{}})),base=picture(story.base);
    let group=null;
    steps.forEach((s,i)=>{
      const before=steps[i-1],joined=before&&before.pic.world===s.pic.world&&(s.pic.world===base.world||inside(s.pic.rect,before.pic.rect)||inside(before.pic.rect,s.pic.rect));
      if(!joined){group={el:entry(view,'div','world'),from:i,to:i,plates:[]};worlds.push(group);if(s.pic.world===base.world)plate(group,base,-1,base.src===s.pic.src?s.o:{})}
      group.to=i;s.group=group;
      const same=group.plates.find(p=>p.src===s.pic.src);
      if(same)same.steps.push(i);else plate(group,s.pic,i,s.o)
    });
    view.style.backgroundColor=steps[0].o.sky||steps[0].pic.tone||'';
    door=null;if(story.door&&!reduce.matches&&performance.now()-came<900){door=plate(worlds[0],picture(story.door),0,{});door.steps=[];door.leaves=performance.now();door.fill(true);const c=chapter(door.pic,pin.clientWidth,pin.clientHeight);if(c)glide={c,since:door.leaves}}
    // from the journey the camera starts where the chapter stood, and comes to rest where the story wants it
    else if(!reduce.matches&&performance.now()-came<900){const W=pin.clientWidth,H=pin.clientHeight,c=chapter(steps[0].pic,W,H),to=c&&stand(story.steps[0],W,H);if(c&&Math.hypot(c[0]-to[0],c[1]-to[1],c[2]-to[2])*W/c[2]>3)glide={c,since:performance.now()}}
    const now=first(key).map(p=>p.src),all=worlds.flatMap(g=>g.plates);
    all.filter(p=>now.includes(p.src)).forEach(p=>p.fill(true));
    Promise.all(now.map(s=>load(s).open)).then(()=>{if(story&&worlds[0]&&all[0]&&worlds[0].plates.includes(all[0]))all.forEach(p=>p.fill())});
  }
  function plate(group,pic,i,o){
    const el=entry(group.el,'div','plate'),p={el,src:pic.src,pic,steps:i<0?[]:[i],base:i<0,sky:o.sky,since:0,
      fill(soon){if(this.img)return;const img=load(pic.src,soon);this.img=true;const c=img.isConnected?img.cloneNode():img;c.className='';el.append(c);this.source=img;stir()}};
    el.style.width=pic.size[0]+'px';el.style.height=pic.size[1]+'px';
    if(o.sky||o.above)entry(el,'i','above').style.background=o.sky||o.above;       // its own sky goes on above it, and a little way under it
    if(o.marks)marks(el,pic.size);
    if(i<0)group.plates.unshift(p);else group.plates.push(p);
    if(i<0)group.el.prepend(el);
    return p
  }
  // The test camera's frame around the ship, drawn once and left where it is while the light changes.
  function marks(el,[w,h]){
    const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),r=upright.matches?[.114,.258,.76,.262]:[.472,.418,.468,.532],[x,y,a,b]=[r[0]*w,r[1]*h,r[2]*w,r[3]*h],l=w*.026,p=document.createElementNS(s.namespaceURI,'path');
    s.setAttribute('viewBox','0 0 '+w+' '+h);s.setAttribute('class','marks');
    p.setAttribute('d',`M${x} ${y+l}Q${x-1} ${y+2} ${x+1} ${y}L${x+l} ${y+1}M${x+a-l} ${y-1}L${x+a-1} ${y}Q${x+a+1} ${y+2} ${x+a} ${y+l}M${x+a} ${y+b-l}Q${x+a+1} ${y+b-2} ${x+a-1} ${y+b}L${x+a-l} ${y+b+1}M${x+l} ${y+b}L${x+1} ${y+b+1}Q${x-1} ${y+b-2} ${x} ${y+b-l}`);
    p.style.strokeWidth=w*.0017;s.append(p);el.append(s)
  }

  // ---- after the page: the next painting, and the way back ----
  function next(){
    const keys=Object.keys(work),k=keys[(keys.indexOf(key)+1)%keys.length],s=STORIES[k],c=s.card||{},tall=upright.matches?1:0,p=picture(c.pic||s.steps[0][0],!!tall&&!(c.sky&&innerWidth>=700));
    another.replaceChildren();
    const a=entry(another,'a','nextCard');a.href='#'+k;
    const pic=entry(a,'span','nextPicture');pic.setAttribute('aria-hidden','true');
    const img=new Image();img.alt='';img.loading='lazy';img.decoding='async';img.src=p.src;[img.width,img.height]=p.size;pic.append(img);pic.dataset.world=p.world;
    if(c.sky||c.hold)pic.style.background=c.sky||p.tone;a.classList.toggle('skyward',!!c.sky);
    if(c.hold&&!tall){const h=1/(c.hold[1]-c.hold[0]);pic.classList.add('whole');img.style.height=h*100+'%';img.style.top=-c.hold[0]*h*100+'%'}
    if(c.low&&tall){pic.style.background=c.low[1];img.style.objectPosition='50% '+c.low[0]+'px'}
    const t=entry(a,'span','nextWords');entry(t,'small','','Next story');entry(t,'strong','',work[k][1]);entry(t,'span','nextOf',work[k][0]);t.append(arrow(RIGHT,'arr'));
    const tone=TONES[s.steps[0][1]],light=tone[0]==='light';for(const[n,v]of[['ink',light?'#fffaf0':'#2b1c14'],['glaze',tone[tall?2:1]],['thick',c.thick?c.thick[tall]:tone[tall?5:4]],['tint',tone[3]]])a.style.setProperty('--card-'+n,v);
    wayback.hidden=!story.from;if(story.from){wayback.href='#'+story.from;wayback.lastChild.textContent='Back to '+story.back}
    another.onpointerenter=()=>warm(k)
  }

  // ---- the margin's line: the sections as stops on a trail, walked as they are read ----
  function trail(article){
    heads=Array.from(article.querySelectorAll('h2,h4')).filter(h=>!h.closest('figure'));
    toc.replaceChildren();entry(toc,'option','','Sections');heads.forEach(h=>entry(toc,'option','',h.textContent));toc.hidden=heads.length<2;
    if(heads.length<2)return;
    way=entry(stay,'nav','wayline');way.setAttribute('aria-label','Sections');
    const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('aria-hidden','true');
    way.ahead=document.createElementNS(ns,'path');way.walked=document.createElementNS(ns,'path');way.walked.setAttribute('class','walked');way.walked.setAttribute('pathLength','1');s.append(way.ahead,way.walked);way.append(s);
    const list=entry(way,'ol');way.stops=heads.map(h=>{const b=entry(entry(list,'li'),'button','',h.textContent);b.onclick=()=>{way.asked=[way.stops.indexOf(b),spot(h),0,performance.now()];go(h);follow()};return b});
    way.drawn=-1
  }
  // drawn by hand: the same small wander every time, straight through each stop
  function rule(){
    stay.classList.remove('close','menu');rest=0;
    if(!way||!way.offsetParent)return;
    // a list the window is too low for is set closer; one that is still too long becomes the menu a phone has. It is never cut.
    rest=parseFloat(getComputedStyle(stay).top)||0;const room=innerHeight-rest-24;
    if(stay.offsetHeight>room)stay.classList.add('close');
    if(stay.offsetHeight>room){stay.classList.add('menu');return}
    const top=way.getBoundingClientRect().top,y=way.stops.map(b=>b.getBoundingClientRect().top-top+11),H=way.offsetHeight;let d='M7 '+y[0];
    for(let i=1;i<y.length;i++){const a=y[i-1],h=y[i]-a,k=((i*37)%5-2)*.55||.8;d+=`C${7+k} ${a+h*.3} ${7-k*1.2} ${a+h*.68} 7 ${y[i]}`}
    way.firstChild.setAttribute('viewBox','0 0 14 '+H);way.firstChild.style.height=H+'px';
    way.ahead.setAttribute('d',d);way.walked.setAttribute('d',d);way.at=y.map(v=>(v-y[0])/Math.max(1,y[y.length-1]-y[0]));way.drawn=-1
  }
  function follow(){
    // it is gone before the article's last line would push it away, so nothing ever runs over it
    if(rest){const o=(part(20,150,below.getBoundingClientRect().bottom-rest-stay.offsetHeight)).toFixed(3);fade(stay,o)}else fade(stay,'');
    if(!way||!way.at||!way.offsetParent)return;
    // a page with no next picture ends before its last sections can climb to the reading line, so there the line comes down to them
    const left=key?innerHeight:most()-scrollY,line=innerHeight*(.36+.58*(1-clamp(left/(innerHeight*.58)))),tops=heads.map(h=>h.getBoundingClientRect().top);let i=-1;while(i+1<tops.length&&tops[i+1]<=line)i++;
    // a stop that was just pressed keeps the mark until the reader moves on
    const asked=way.asked,there=asked&&Math.abs(scrollY-asked[1])<3;if(there){asked[2]=1;i=asked[0]}else if(asked&&(asked[2]||performance.now()-asked[3]>2000))way.asked=null;
    const f=there?way.at[i]:i<0?0:i>=tops.length-1?1:way.at[i]+(way.at[i+1]-way.at[i])*clamp((line-tops[i])/(tops[i+1]-tops[i]));
    if(Math.abs(f-way.drawn)<.0008&&way.now===i)return;
    way.drawn=f;way.walked.style.strokeDasharray=f+' 2';
    if(way.now!==i){way.now=i;way.stops.forEach((b,j)=>{b.classList.toggle('past',j<i);if(j===i)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')})}
  }

  // ---- painting ----
  const pane=()=>innerWidth+'x'+Pane.small();let room='';
  function resize(){
    room=pane();rule();follow();
    if(!key){if(!plain.hidden&&plain.dataset.slim!==String(leadOf(activeKey())?.slim))hang(activeKey());return}
    if(tall!==upright.matches){tall=upright.matches;stage()}
    const W=pin.clientWidth,H=pin.clientHeight;
    // every one of the three lines gets the room of the longest, so nothing under them moves
    note.style.minHeight='';const h=[3,4,5].map(i=>{headline.textContent=whole(record[i][1]);sentence.textContent=whole(record[i][2]);return note.offsetHeight});note.style.minHeight=Math.max(...h)+'px';active=-1;
    if(tall){const el=category.offsetHeight?category:heading,from=H-el.offsetTop-el.offsetParent.offsetTop-(el===heading?16:0);root.style.setProperty('--from',from+'px');root.style.setProperty('--room',(lead=H-from)+'px')}else lead=0;      // where the words begin, for the wash under them
    span=Math.max(1,root.offsetHeight-pin.offsetHeight-tooth.offsetHeight);      // the edge of the page comes up after the last stop
    cams=story.steps.map(s=>stand(s,W,H));
    // when the picture moves off, each line is gone by the time it comes near the bar
    hold=root.offsetHeight-pin.offsetHeight;gone=-1;
    leaving=[back,category,heading,note,tabs,skip].filter(el=>el.offsetParent).map(el=>{const top=el.offsetTop+el.offsetParent.offsetTop,to=el===back?Math.max(14,top-56):Math.max(56,top-(el===heading||el===note||el===category?100:88));return[el,Math.max(0,to-130),to]});      // the way back stands closest to the bar: it goes first, and fast
    letGo();
    paint(at=reduce.matches?Math.round(at):clamp(scrollY/span)*2)
  }
  function place(p,cam,W,o){
    p.el.style.opacity=o;p.el.style.visibility=o>.003?'':'hidden';
    if(o<=.003)return;
    const s=W/cam[2],[x,y,w]=p.pic.rect;
    p.el.style.transform='translate3d('+((x-cam[0])*s).toFixed(2)+'px,'+((y-cam[1])*s).toFixed(2)+'px,0) scale('+(w*s/p.pic.size[0]).toFixed(5)+')'
  }
  function paint(p){
    const W=pin.clientWidth,i=Math.min(1,Math.floor(p)),t=p-i,u=part(.15,.85,t),now=performance.now();let waiting=false;
    const pos=Math.min(2,Math.round(p));
    worlds.forEach(g=>{
      const a=g.from<=i&&i<=g.to,b=g.from<=i+1&&i+1<=g.to;let o=1,cam;
      if(a&&b)cam=between(cams[i],cams[i+1],u);
      else if(a){cam=nearer(cams[i],1-.09*u);o=u<.999?1:0}
      else if(b){cam=nearer(cams[i+1],1-.09*(1-u));o=part(.18,.82,u)}
      else o=0;
      if(glide&&g===worlds[0]&&cam){const k=ease((now-glide.since-220)/1100);if(k<1){cam=between(glide.c,cam,k);waiting=true}else glide=null}      // from the chapter's place to the story's
      g.el.style.opacity=o;g.el.style.visibility=o>.003?'':'hidden';if(o<=.003)return;
      const from=a&&g.plates.find(q=>q.steps.includes(i)),to=b&&g.plates.find(q=>q.steps.includes(i+1)),based=g.plates[0].base;
      for(const q of g.plates){
        let v=0;
        if(q===door){v=1-ease((now-door.leaves-260)/1000);if(v>.003)waiting=true;place(q,cam,W,v);continue}
        if(q===from&&q===to)v=1;
        else if(q.base)v=1;
        else if(q===from)v=!to||inside(from.pic.rect,to.pic.rect)&&inside(to.pic.rect,from.pic.rect)?1:1-part(based||to.base?.04:.3,based||to.base?.44:.8,u);
        else if(q===to)v=!from?1:inside(from.pic.rect,q.pic.rect)&&inside(q.pic.rect,from.pic.rect)?part(.16,.84,u):!based&&inside(from.pic.rect,q.pic.rect)?1:part(q.sky?.3:.48,q.sky?.86:.92,u);
        // it may still be on its way from the server: then it comes up when it is there, softly
        // and never before the painting it lies in, where the camera sees past its edges
        if(v>0){const there=q.source&&q.source.there,ground=based&&!q.base&&!q.shown&&g.plates[0].source,bare=ground&&!ground.there&&!ground.lost&&!inside([cam[0],cam[1],cam[2],cam[2]*pin.clientHeight/W],q.pic.rect);if(!there||bare){v=0;waiting=true}else if(!reduce.matches&&!q.shown){q.since=q.since||now;const k=there<opened?1:clamp((now-q.since)/420);v*=k;if(k<1)waiting=true;else q.shown=true}}
        place(q,cam,W,v)
      }
    });
    if(active!==pos){
      const was=active;active=pos;headline.textContent=whole(record[pos+3][1]);sentence.textContent=whole(record[pos+3][2]);
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(pos===j)));
      const tone=TONES[story.steps[pos][1]];root.dataset.ink=tone[0];const up=upright.matches;for(const[k,v]of[['--ground',ground(pos)],['--glaze',tone[up?2:1]],['--glaze-top',tone[6]||tone[1]],['--tint',tone[3]],['--thick',tone[up?5:4]],['--thick-top',up?tone[7]||.88:tone[8]||.62]])root.style.setProperty(k,v);
      if(was>=0&&!reduce.matches)for(const el of[headline,sentence])el.animate([{opacity:.05,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:380,easing:'ease-out'})
    }
    [p*2,p-.5,(p-1.5)*2].forEach((f,j)=>buttons[j].lastChild.style.transform='scaleX('+(j===pos?Math.max(.07,clamp(f)):clamp(f)).toFixed(4)+')');
    progress.style.transform='scaleX('+(p/2).toFixed(4)+')';
    return waiting
  }
  // The opening lets go: its words fade one after the other, by the scroll alone, and the color the bar stands on stays with the bar.
  // what has faded out can't be clicked by mistake; a key that reaches it brings it back (below)
  const fade=(el,o)=>{if(el.style.opacity!==o){el.style.opacity=o;el.style.pointerEvents=o==='0.000'?'none':''}};
  function letGo(){
    const y=Math.max(0,scrollY-hold);if(y===gone)return;gone=y;
    for(const[el,from,to]of leaving){const o=y<=from?'':(1-part(from,to,y)).toFixed(3);fade(el,o)}
    glaze.style.setProperty('--gone',Math.min(y,pin.offsetHeight)+'px')
  }
  // what lies under the bar: a picture (then the bar is clear and takes its ink), or the page
  function under(){
    const el=key?root:plain,edge=el.hidden?0:el.querySelector('.tooth').offsetHeight,over=!el.hidden&&scrollY<el.offsetHeight-Math.max(Math.min(90,innerHeight*.1),edge+14)?el.dataset.ink:null;      // before the torn edge reaches the bar's words
    const air=!plain.hidden&&plain.querySelector('.air');if(air){const y=Math.max(0,Math.min(scrollY,plain.offsetHeight));air.style.transform='translateY('+y+'px)';air.style.opacity=(.84*part(0,64,y)).toFixed(3)}      // it comes in when the picture starts to move under the bar
    if(html.dataset.cover!==(over||undefined)){if(over)html.dataset.cover=over;else delete html.dataset.cover}
  }
  const nearer=([x,y,w],k)=>[x+w*(1-k)*.62,y+w*(1-k)*.62*(pin.clientHeight/pin.clientWidth),w*k];
  // The camera follows the scroll with a little weight, and stops asking for frames when it has arrived.
  function frame(time){
    busy=0;follow();if(!key){under();return}
    const goal=reduce.matches?at:clamp(scrollY/span)*2,dt=last?Math.min(60,time-last):16;last=time;
    at+=(goal-at)*(reduce.matches?1:1-Math.exp(-dt/85));if(Math.abs(goal-at)<.0004)at=goal;
    const waiting=paint(at);letGo();under();
    if(at!==goal||waiting)stir()
  }
  function stir(){if(!busy&&!document.hidden){busy=requestAnimationFrame(frame)}}
  function sync(){if(!busy)last=0;stir()}

  // ---- the answers, as they are shown: real quotation marks. A suggestion gives its own words back when it is asked. ----
  const curl=s=>s.replace(/(^|[\s([{“‘–])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s([{“–])'(?!\d)/g,'$1‘').replace(/'/g,'’');
  const said=new WeakMap();
  new MutationObserver(list=>{for(const m of list)for(const n of m.addedNodes){
    const all=n.nodeType===3?[n]:n.nodeType===1?(w=>{const r=[];while(w.nextNode())r.push(w.currentNode);return r})(document.createTreeWalker(n,4)):[];
    for(const x of all){const to=curl(x.data);if(to!==x.data){const b=x.parentNode?.closest?.('#prompts button');if(b)said.set(b,x.data);x.data=to}}
  }}).observe(one('#ask'),{childList:true,subtree:true});
  one('#prompts').addEventListener('click',e=>{if(said.has(e.target))e.target.textContent=said.get(e.target)},true);

  // ---- the crossing from the journey: the veil is the picture the story opens with, not a flat color ----
  // A picture that lands while the veil is up is laid on it then, in a few thin coats.
  let crossing=0;
  function late(pics,g,lay){
    const turn=++crossing,missing=pics.filter(p=>!cache.get(p.src)?.there);if(!missing.length)return;
    Promise.all(missing.map(p=>load(p.src,true).open)).then(()=>{
      let n=0;const coat=()=>{if(turn!==crossing||!html.classList.contains('flying'))return;g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=++n<7?.4:1;lay();g.restore();if(n<7)requestAnimationFrame(coat)};
      if(pics.every(p=>cache.get(p.src).there))coat()
    })
  }
  // the lower edge of a band, torn on the veil exactly as it is on the page (.tooth)
  const TOOTH='assets/journey/day/page-tooth.webp';
  function torn(g,W,H,d,paper){
    const img=cache.get(TOOTH);if(!img||!img.there)return;
    const w=(upright.matches?900:1600)*d,h=84*d,c=document.createElement('canvas'),q=c.getContext('2d');c.width=W;c.height=h;
    for(let x=(W-w)/2-Math.ceil(Math.max(0,W-w)/2/w)*w;x<W;x+=w)q.drawImage(img,x,0,w,h);
    q.globalCompositeOperation='source-in';q.fillStyle=paper;q.fillRect(0,0,W,h);g.drawImage(c,0,H-h+d)
  }
  window.Pages={
    cover(to,g,veil,from,top){
      let k=STORIES[to]?to:null;
      if(!k&&to==='home'&&STORIES[from]?.from&&Math.abs(Passage.location(Passage.index(STORIES[from].from))-top)<3)k=from;
      if(to!=='home')measure();
      if(!k){
        const l=leadOf(to)||(to==='ask'?{pic:picture('night'),at:upright.matches?'50% 100%':'50% 82%'}:null);if(!l){crossing++;return false}
        const W=veil.width,H=to==='ask'?veil.height:Math.min(veil.height,band()*veil.width/innerWidth),p=l.pic;
        const lay=()=>{const img=cache.get(p.src);if(!img||!img.there)return;const z=Math.max(W/p.size[0],H/p.size[1]),[x,y]=l.at.split(' ').map(v=>parseFloat(v)/100);g.save();g.beginPath();g.rect(0,0,W,H);g.clip();g.drawImage(img,(W-p.size[0]*z)*x,(H-p.size[1]*z)*y,p.size[0]*z,p.size[1]*z);if(to==='ask'){g.fillStyle='#080c2699';g.fillRect(0,0,W,H)}g.restore();if(l.paper)torn(g,W,H,veil.width/innerWidth,l.paper)};
        g.fillStyle=to==='ask'?'#0a0f2c':l.paper;g.fillRect(0,0,veil.width,veil.height);if(to!=='ask'){g.fillStyle=p.tone;g.fillRect(0,0,W,H)}
        lay();late(l.paper?[p,{src:TOOTH}]:[p],g,lay);
        return true
      }
      const W=innerWidth,H=Pane.small(),D=veil.width/W,s=STORIES[k],o=s.steps[0][2]||{},foot=GROUNDS[upright.matches?'tall':'low']?.[k]?.[0];
      const pics=s.door&&(to==='home'||from==='home')?[picture(s.door)]:to==='home'?[picture(s.base)]:first(k),cam=chapter(pics[0],W,H)||stand(s.steps[0],W,H),z=W/cam[2]*D;came=from==='home'?performance.now():0;
      const lay=()=>{for(const p of pics){const img=cache.get(p.src);if(img&&img.there)g.drawImage(img,(p.rect[0]-cam[0])*z,(p.rect[1]-cam[1])*z,p.rect[2]*z,p.rect[3]*z)}
        if(foot&&veil.height>H*D+2){const y=H*D,f=g.createLinearGradient(0,y-64*D,0,y);f.addColorStop(0,foot+'00');f.addColorStop(1,foot);g.fillStyle=f;g.fillRect(0,y-64*D,veil.width,64*D);g.fillStyle=foot;g.fillRect(0,y,veil.width,veil.height-y)}};
      g.fillStyle=o.sky||pics[0].tone;g.fillRect(0,0,veil.width,veil.height);
      lay();late(pics,g,lay);
      return true
    }
  };
  // A story's first picture is asked for as soon as anyone reaches for its link.
  const reach=e=>{const a=e.target.closest?.('a[href^="#"]');if(!a)return;const to=a.hash.slice(1),l=leadOf(to)||(to==='ask'?{pic:picture('night')}:null);if(l){load(l.pic.src,true);if(l.paper)load(TOOTH,true)}else warm(to)};
  for(const e of ['pointerover','focusin','touchstart'])document.addEventListener(e,reach,{passive:true});

  new MutationObserver(()=>{
    const now=html.dataset.mode==='read'?activeKey():null;
    if((reader.dataset.page||null)!==(now||null)){activate();sync()}
  }).observe(reader,{attributes:true,subtree:true,attributeFilter:['hidden']});
  window.addEventListener('scroll',sync,{passive:true});
  window.addEventListener('resize',()=>{if(pane()!==room)resize();sync()});      // not when only the address bar folds away
  document.addEventListener('visibilitychange',sync);
  document.fonts.ready.then(()=>resize());
  reduce.addEventListener('change',()=>{resize();sync()});
  activate();html.dataset.paged='';sync()      // from here on an article never stands on the screen without its opening (pigment-pages.css)
})();
