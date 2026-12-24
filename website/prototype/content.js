/* Practice paths: who you are, what you're preparing for, what to say and what you'll be asked.

   script   [part name, line to say]. Lines in [square brackets] are for the speaker to fill in.
   ask      [question, [three follow-ups, each one harder], how to answer it well, hard?]
   {topic}  is replaced with whatever the person typed, or the scenario's own fallback. */

const q = (text, follow, tip, hard = 0) => ({ text, follow, tip, hard: !!hard });

export const PATHS = {
  work: { name: 'Professional', sub: 'Pitches, meetings, interviews' },
  student: { name: 'Student', sub: 'Presentations, thesis, interviews' },
  teacher: { name: 'Teacher', sub: 'Lessons, parents, demo classes' },
  artist: { name: 'Artist', sub: 'Live sets, stand-up, auditions' }
};

export const SCENES = {
  /* ---------- Professional ---------- */
  pitch: {
    path: 'work', name: 'Boardroom pitch', sub: 'Investors and leadership', room: 'boardroom', topic: 'this idea',
    ask4: 'What are you pitching?', eg: 'our new app launch',
    roles: ['Investor', 'Finance lead', 'CEO', 'Board member', 'Head of sales'],
    script: [
      ['Open', 'Thank you for your time. In the next five minutes I want to show you why {topic} matters now.'],
      ['The problem', 'Today, [who] struggles with [problem]. It costs them [time or money] every [week or month].'],
      ['The answer', 'We fix that with {topic}. It works in three steps: [one], [two], [three].'],
      ['The proof', 'We have already seen [one result]. That tells us people want this.'],
      ['The ask', 'We need [amount or decision] to reach [goal] by [date]. Can we agree on that today?']
    ],
    ask: [
      q('Who exactly is this for?', ['How many of those people are there?', 'How do you know they want it?', 'Name one who would pay for it tomorrow.'], 'Name one real person first, then the size of the group.'),
      q('What do you need from us today?', ['Why that amount?', 'What happens if you get half?', 'What will we see after ninety days?'], 'Say the number or the decision in your first sentence.'),
      q("What's the biggest risk in {topic}?", ['What are you doing about it?', 'And if that fails?', 'At what point would you stop?'], 'Name a real risk, then what you already do about it.', 1),
      q("Why hasn't someone done this already?", ['What do you know that they missed?', 'What stops them copying you next month?', 'So why would you win?'], 'Say what changed recently that makes it possible now.', 1),
      q('Your numbers look optimistic. Why should we trust them?', ['Which number are you least sure about?', 'What is the worst case?', 'Would you put your own money on it?'], 'Show the worst case too. It makes the rest believable.', 1)
    ]
  },
  standup: {
    path: 'work', name: 'Team meeting', sub: 'Update your team or client', room: 'meeting', topic: 'this project',
    ask4: 'What is the meeting about?', eg: 'the website redesign',
    roles: ['Team lead', 'Client', 'Designer', 'Engineer', 'Project manager'],
    script: [
      ['Open', "Morning everyone. I'll take five minutes on {topic}: where we are, what's stuck, and what I need."],
      ['Progress', 'Since last week we finished [result]. That means [why it matters].'],
      ["What's stuck", 'We are blocked on [problem]. If it is not solved by [date], [what slips].'],
      ['The plan', 'My suggestion is [plan]. [Name] takes the first part and I take the second.'],
      ['Close', "So I need one thing from you: [decision]. Are we agreed?"]
    ],
    ask: [
      q('When will {topic} be ready?', ['Is that a promise or a guess?', 'What could push that date?', 'Who tells the client if it slips?'], 'Give one date, then the one thing it depends on.'),
      q('What do you need from us this week?', ['Who exactly should do that?', 'What if they are busy?', 'Can you manage without it?'], 'Ask one named person for one clear thing.'),
      q("We tried this last year and it failed. What's different?", ['Who was involved last time?', 'What did you learn from it?', 'How will we know early if it is failing again?'], 'Agree it failed, then name the one thing that changed.', 1),
      q("This wasn't in the plan. Why now?", ['What are we dropping to make room?', 'Who agreed to that?', 'What if we wait a month?'], 'Compare the cost of waiting with the cost of starting.', 1),
      q('The client is unhappy. What do we tell them today?', ['Is this our fault?', 'What do we offer them?', 'How do we stop it happening again?'], 'Own it, say what happens next, and give a time.', 1)
    ]
  },
  talk: {
    path: 'work', name: 'Conference talk', sub: 'A full hall, then questions', room: 'classroom', topic: 'this subject',
    ask4: 'What is your talk about?', eg: 'how we cut waiting times by half',
    roles: ['Attendee', 'Industry peer', 'Journalist', 'Moderator'],
    script: [
      ['Hook', 'Raise your hand if [something most of this room has lived through]. Keep it up if you ever solved it.'],
      ['The idea', 'Here is the one thing I want you to take home about {topic}: [one sentence].'],
      ['The story', 'Let me tell you about [person]. On [day], [what happened].'],
      ['The lesson', 'What that taught us is [lesson]. You can use it by [first step].'],
      ['Close', 'So when you go back on Monday, try [one action]. Thank you. I would love your questions.']
    ],
    ask: [
      q('What is the one thing we should do first?', ['How long does that take?', 'What if my boss says no?', 'What did it cost you?'], 'Give an action small enough to do on Monday.'),
      q('Does this work for a small team?', ['What is the smallest team you have seen do it?', 'What would they skip?', 'So is it worth it for them?'], 'Answer yes or no, then give one example.'),
      q('Where is the evidence for that?', ['How big was the sample?', 'Who disagrees with you?', 'What would change your mind?'], 'Name the source, then what it does not prove.', 1),
      q("Isn't this just common sense with a new name?", ['So what is actually new?', 'Why is nobody doing it, then?', 'Give me one surprising result.'], 'Smile, agree in part, then give the surprising bit.', 1)
    ]
  },
  interview: {
    path: 'work', name: 'Job interview', sub: 'A panel across the table', room: 'meeting', topic: 'this role',
    ask4: 'Which role are you going for?', eg: 'product designer at a startup',
    roles: ['Hiring manager', 'HR lead', 'Future teammate', 'Department head'],
    script: [
      ['About you', "I'm [name]. For the last [years] I have worked on [area]. I'm best at [strength]."],
      ['Your best work', 'One project I am proud of is [project]. The problem was [problem], and I [what you did].'],
      ['The result', 'It led to [result with a number]. I learned [lesson].'],
      ['Why here', 'I want {topic} because [a real reason about this team].'],
      ['Your question', 'I would love to know: what would a great first three months look like?']
    ],
    ask: [
      q('Tell us about yourself.', ['What part of that matters most for {topic}?', 'Why did you leave your last place?', 'How would your last manager describe you?'], 'Present, past, future. Keep it under ninety seconds.'),
      q('Why do you want {topic}?', ['What do you know about us?', 'Where else are you applying?', 'What would make you leave in a year?'], 'Name something specific about this team.'),
      q('Tell us about a time you failed.', ['What was your part in it?', 'What did it cost?', 'What do you do differently now?'], 'Pick a real one. Spend most of the answer on what changed.', 1),
      q('You have a gap in your experience. Why should we take the risk?', ['How long until you are useful?', 'Who would help you learn?', 'Why not hire someone who already knows it?'], 'Agree with the gap, then show how fast you learned something before.', 1),
      q('What salary do you expect?', ['Is that fixed?', 'Why are you worth that?', 'What if we offer less?'], 'Give a range you researched, say it once, then stop talking.', 1)
    ]
  },

  /* ---------- Student ---------- */
  classtalk: {
    path: 'student', name: 'Class presentation', sub: 'In front of your class', room: 'classroom', topic: 'this topic',
    ask4: 'What is your presentation about?', eg: 'renewable energy',
    roles: ['Student', 'Classmate', 'Professor', 'Student'],
    script: [
      ['Open', "Good morning. I'm [name], and today I'll talk about {topic}."],
      ['Why it matters', 'Here is why you should care: [one fact that surprises people].'],
      ['Main point', 'There are three things to know. First, [one]. Second, [two]. Third, [three].'],
      ['Example', 'Let me make that real. In [place], [what happened].'],
      ['Close', 'So, if you remember one thing, remember this: [one sentence]. Thank you. Any questions?']
    ],
    ask: [
      q('Can you explain that last part again, more simply?', ['Can you give an example from daily life?', 'So what is the one-line version?', 'How would you explain it to a ten-year-old?'], 'Start again with "Think of it like..." and one comparison.'),
      q('Why did you choose {topic}?', ['What surprised you most?', 'What was the hardest part to research?', 'What would you look at next?'], 'Be personal. One honest reason beats three formal ones.'),
      q('Where did you get your information?', ['How recent is that source?', 'Did you check it against another one?', 'Do any sources disagree?'], 'Name two sources out loud before you present.'),
      q("What's the weakest part of your argument?", ['Why did you leave it in?', 'How would you fix it?', 'Does it change your conclusion?'], 'Pick a small real weakness and say how you would fix it.', 1),
      q("I don't agree with your main point. Convince me.", ['That is an opinion. Where is the fact?', 'What would prove you wrong?', 'So are you still sure?'], 'Repeat their point fairly first, then give your strongest fact.', 1)
    ]
  },
  viva: {
    path: 'student', name: 'Thesis defence', sub: 'Examiners who dig', room: 'boardroom', topic: '[your topic]',
    ask4: 'What is your project or thesis?', eg: 'a low-cost water filter',
    roles: ['External examiner', 'Head of department', 'Internal examiner', 'Your supervisor'],
    script: [
      ['Open', "Good morning. I'm [name]. My project is about {topic}."],
      ['The question', 'The question I set out to answer was: [research question].'],
      ['The method', 'I used [method] because [reason]. I tested it with [sample].'],
      ['What I found', 'The main finding is [finding]. This matters because [why].'],
      ['The limits', 'The work has limits: [limit]. With more time I would [next step].']
    ],
    ask: [
      q('Summarise your work in one minute.', ['Now in one sentence.', 'Which part is your own contribution?', 'Who would use it?'], 'Question, method, finding. One sentence for each.'),
      q('Why did you choose this method?', ['What else did you consider?', 'Why did you reject it?', 'What error does your method bring in?'], 'Name the alternative you rejected, and why.'),
      q('What is new here?', ['Has anyone done something close?', 'How is yours different?', 'Is that difference enough?'], 'Use the words "Before this, ... Now, ...".', 1),
      q('Your sample looks small. Can you trust the result?', ['How did you choose that size?', 'What would a bigger sample change?', 'Would you still publish it?'], 'Accept the limit, then say what the result can still tell us.', 1),
      q('What would you do differently if you started again?', ['Why did you not do that?', 'When did you realise it?', 'Does it weaken your conclusion?'], 'Show what you learned, not only what went wrong.', 1)
    ]
  },
  placement: {
    path: 'student', name: 'Graduate interview', sub: 'HR and technical round', room: 'meeting', topic: 'this job',
    ask4: 'Which company or role?', eg: 'graduate engineer',
    roles: ['HR manager', 'Technical lead', 'Recruiter', 'Team manager'],
    script: [
      ['Introduce yourself', "Good morning. I'm [name], a final-year student of [course] at [university]."],
      ['Your project', 'My main project was [project]. I built [your part] using [tools].'],
      ['A strength', 'I am good at [strength]. For example, when [situation], I [action].'],
      ['Why this company', 'I want {topic} because [a fact about the company that you like].'],
      ['Close', 'I learn fast and I am ready to start. May I ask what training looks like here?']
    ],
    ask: [
      q('Introduce yourself.', ['That is on your CV. What is not on it?', 'What do your friends say about you?', 'Why should I remember you?'], 'Name, course, one project, one strength. Then stop.'),
      q('Explain your final-year project.', ['What was your part, exactly?', 'What broke, and how did you fix it?', 'How would you make it handle a thousand users?'], 'Say "I" for your part and "we" for the team.'),
      q('What is your biggest weakness?', ['That sounds like a strength. Give me a real one.', 'When did it last hurt you?', 'What are you doing about it?'], 'Name a real, fixable one and what you changed this month.', 1),
      q('Your grades dropped in one term. Why?', ['Did you ask anyone for help?', 'What changed after that?', 'Would it happen here under pressure?'], 'One line on why, two lines on how you recovered.', 1),
      q('Would you move to another city and work shifts?', ['For how long?', 'What would you leave behind?', 'So is that a yes?'], 'Be honest. A clear condition sounds better than a weak yes.', 1)
    ]
  },
  gd: {
    path: 'student', name: 'Group discussion', sub: 'Get heard, stay calm', room: 'meeting', topic: 'this topic',
    ask4: 'What is the discussion topic?', eg: 'online exams',
    roles: ['Candidate', 'Candidate', 'Moderator', 'Candidate'],
    script: [
      ['Start', "Let me start with what we mean by {topic}, so that we're all discussing the same thing."],
      ['Your view', 'I believe [your view], mainly because [one reason].'],
      ['Support', 'For example, [a fact or a case people know].'],
      ['Include others', 'I agree with [name] on [point]. I would add [your point]. What do the others think?'],
      ['Sum up', 'So far we agree on [point], and we differ on [point]. Overall, [conclusion].']
    ],
    ask: [
      q("I don't agree with you at all.", ['You are repeating yourself.', 'Can you give one example?', 'That example is very old.'], '"I see why you say that" first, then one new fact.'),
      q("You've been quiet. What do you think?", ['Why do you think that?', 'Is that not what they just said?', 'So which side are you on?'], 'Pick a side in your first sentence.'),
      q('Let me finish my point first.', ['You cut me off just now.', 'What was your point, then?', 'Can you say it in one line?'], 'Say "Please go on", wait, then come back with their name.', 1),
      q('Can you sum up what the group has said?', ['You left out the other side.', 'Where did we disagree?', 'So what is our conclusion?'], 'Two agreements, one difference, one conclusion.', 1)
    ]
  },

  /* ---------- Teacher ---------- */
  firstday: {
    path: 'teacher', name: 'First day of class', sub: 'Meet a new class', room: 'classroom', topic: 'this subject',
    ask4: 'What will you teach?', eg: 'science, age 14',
    roles: ['Student', 'Student', 'Front bencher', 'Back bencher'],
    script: [
      ['Welcome', "Good morning everyone. I'm [name], and I'll be teaching you {topic} this year."],
      ['About you', 'One thing about me: [a short, true story].'],
      ['What you will learn', 'By the end of the year you will be able to [skill]. You will use it when [real life].'],
      ['The rules', 'I have three simple rules: [one], [two], and no question is a silly question.'],
      ['First activity', 'Now turn to the person next to you and tell them [something easy]. You have one minute.']
    ],
    ask: [
      q('Will this be in the exam?', ['So can we skip the rest?', 'How many points is it?', 'Then why are we learning it?'], 'Answer yes or no, then say where they will use it.'),
      q('Can we go out early today?', ['Last year our teacher let us.', 'Just five minutes?', 'Please?'], 'Say no once, kindly, then move on with the next task.'),
      q('Are you strict?', ['What if we forget our homework?', 'Do you shout?', 'What if someone else made the noise?'], 'Say what you expect, not what you will punish.'),
      q('This is boring. Why do we need {topic}?', ['My father never uses it.', 'Can we watch a video instead?', 'Can you make it fun, then?'], 'Never take it personally. Give one use from their own world.', 1),
      q('Our last teacher explained it better.', ['Can she come back?', 'She did it a different way.', 'Which way is right, then?'], 'Praise the last teacher, then ask them to show you that way.', 1)
    ]
  },
  lesson: {
    path: 'teacher', name: 'Teach a lesson', sub: 'Explain it, check it, hold them', room: 'classroom', topic: 'a new chapter',
    ask4: 'What is the lesson?', eg: 'photosynthesis',
    roles: ['Student', 'Curious student', 'Confused student', 'Back bencher'],
    script: [
      ['Recap', 'Last time we learned [last lesson]. Who can tell me one thing they remember?'],
      ['Hook', 'Today we start {topic}. Here is a question to start: [a puzzle or a surprise].'],
      ['Explain', 'The main idea is [one sentence]. Think of it like [comparison].'],
      ['Check', 'Now you try. [A small task.] I will walk around and help.'],
      ['Wrap up', 'In one line, what did we learn today? For homework, [task].']
    ],
    ask: [
      q("I didn't understand. Can you explain it again?", ['I still do not get it.', 'Can you draw it?', 'Can you use an easier example?'], 'Change the example, not the volume.'),
      q('Can you give a real example?', ['Does it always work like that?', 'What if it is the other way round?', 'Have you seen it yourself?'], 'Use something from this morning: food, the bus, football.'),
      q('The book says something else. Who is right?', ['So is the book wrong?', 'What do I write in the exam?', 'Can you show me where it says that?'], 'Praise the question, open the book and check it together.', 1),
      q("What happens if we don't follow that rule?", ['Who made the rule?', 'Is there an exception?', 'Then why do we learn it?'], 'If you are not sure, say "Let me check and tell you tomorrow".', 1),
      q("Nobody at the back can hear you.", ['Still cannot hear.', 'Can you say it all again?', 'Can we sit in front?'], 'Slow down, walk to the back, and speak to the last row.', 1)
    ]
  },
  parents: {
    path: 'teacher', name: 'Parents’ meeting', sub: 'Honest, calm and kind', room: 'meeting', topic: 'your child’s progress',
    ask4: 'What will you discuss?', eg: 'falling grades in maths',
    roles: ['Parent', 'Parent', 'Guardian', 'Principal'],
    script: [
      ['Welcome', 'Thank you for coming. I want to talk about {topic}, and I would like to hear from you as well.'],
      ['Start with good', 'First, something good: [a real strength of the child].'],
      ['The concern', 'What I am seeing is [a fact, not a label]. It started around [when].'],
      ['The plan', 'At school, I will [your part]. At home, it would help if you [their part].'],
      ['Agree', 'Can we look at this again on [date]? You can always reach me at [how].']
    ],
    ask: [
      q('How is my child doing compared to the others?', ['So is that below average?', 'Who is the best in the class?', 'Should we be worried?'], 'Compare the child with last month, not with the class.'),
      q('What can we do at home?', ['We both work late. What then?', 'Should we get a tutor?', 'How long before we see a change?'], 'Offer one thing that takes ten minutes a day.'),
      q('He says you do not like him. Is that true?', ['Then why would he say it?', 'Did something happen in class?', 'What will you do about it?'], 'Thank them for telling you. Ask what he said before you explain.', 1),
      q('Why are we only hearing about this now?', ['When did you first notice?', 'Who else knew?', 'How will you keep us informed?'], 'If you were late, say so. Then give a date for the next update.', 1),
      q('His grades fell after you took over. Explain that.', ['So it is the method?', 'Can he change classes?', 'Should we speak to the principal?'], 'Stay with facts and the plan. Do not defend yourself first.', 1)
    ]
  },
  demo: {
    path: 'teacher', name: 'Trial lesson', sub: 'A selection panel watches', room: 'boardroom', topic: 'this topic',
    ask4: 'What will you teach in the trial?', eg: 'fractions, age 10',
    roles: ['Principal', 'Head of department', 'Senior teacher', 'School governor'],
    script: [
      ['Set the scene', "Good morning. I'll teach {topic} for class [class]. Please be my students for five minutes."],
      ['Hook', 'Let me begin with a question: [a question any child can answer].'],
      ['Teach', 'So the idea is [one sentence]. Watch what happens when I [demonstration].'],
      ['Involve', 'Can someone try the next one? Take your time.'],
      ['Reflect', 'I chose this method because [reason]. With a real class I would also [support for slower learners].']
    ],
    ask: [
      q('How would you teach this to a slower learner?', ['And the fastest child in the same room?', 'With forty children?', 'How would you know it worked?'], 'One idea, three ways: see it, say it, do it.'),
      q('Why do you want to teach?', ['Why at this school?', 'What if the pay is better elsewhere?', 'Where will you be in five years?'], 'Tell one short story about one student.'),
      q('A child refuses to work. What do you do?', ['She still refuses.', 'The others start laughing.', 'When do you call the parents?'], 'Speak quietly, offer a choice, and follow up in private.', 1),
      q('Your lesson ran over time. What would you cut?', ['Why was it there at all?', 'What must stay?', 'How do you plan your time?'], 'Know the one part you would never cut.', 1)
    ]
  },

  /* ---------- Artist ---------- */
  liveset: {
    path: 'artist', name: 'Sing or rap live', sub: 'A crowd and a floor monitor', room: 'stage', topic: 'your set',
    ask4: 'What are you performing?', eg: 'my first open mic set',
    script: [
      ['Walk on', 'Good evening! How are we feeling tonight?'],
      ['First song', 'This one is called [song]. If you know it, sing it with me.'],
      ['Between songs', 'I wrote the next one when [a short, true story].'],
      ['Get them moving', 'I need your hands up for this. On three. One, two, three!'],
      ['Last song', "This is my last one tonight. I'm [name]. Thank you for listening."]
    ],
    moments: [
      [{ text: 'The front row is singing along. Smile at them.', fx: 'cheer' }, { text: 'A cheer goes up. Ride the energy.', fx: 'cheer' }, { text: 'Someone shouts:', shout: 'We love this one!', fx: 'cheer' }],
      [{ text: 'Someone shouts a request:', shout: 'Play the hook again!' }, { text: 'Half the crowd is filming. Look into a phone for a line.', fx: 'phones' }, { text: 'A cheer goes up after your line.', fx: 'cheer' }],
      [{ text: 'The crowd goes quiet between songs. Talk to them.', fx: 'quiet' }, { text: 'A group near the back starts chatting. Win them back.', fx: 'quiet' }, { text: 'Someone shouts:', shout: 'Louder!' }],
      [{ text: 'Your in-ear monitor cuts out for a few seconds. Keep going.', fx: 'monitor' }, { text: 'Silence after your first line. Hold your nerve.', fx: 'quiet' }, { text: 'Someone heckles:', shout: 'Sing something we know!', fx: 'quiet' }]
    ]
  },
  standupset: {
    path: 'artist', name: 'Stand-up or poetry', sub: 'Just you and the mic', room: 'stage', topic: 'my family',
    ask4: 'What is your set about?', eg: 'growing up in a small town',
    script: [
      ['Walk on', 'Hello! Give it up for yourselves for coming out tonight.'],
      ['First bit', 'So, I am from [place]. You can tell because [joke or image].'],
      ['Build', 'The thing about {topic} is [observation]. And then [twist].'],
      ['Call back', 'Remember [first bit]? Well, [bring it back].'],
      ['Close', "You've been lovely. I'm [name]. Good night!"]
    ],
    moments: [
      [{ text: 'A big laugh. Wait for it to finish before you go on.', fx: 'cheer' }, { text: 'Someone claps alone. Thank them.', fx: 'cheer' }, { text: 'Someone shouts:', shout: 'So true!', fx: 'cheer' }],
      [{ text: 'A small laugh. Keep your rhythm and go on.', fx: 'cheer' }, { text: 'A few phones are up. Pick one and play to it.', fx: 'phones' }, { text: 'Someone answers your question:', shout: 'Same here!' }],
      [{ text: 'That line got nothing. Pause, smile, move on.', fx: 'quiet' }, { text: 'Two people are talking. Bring them into the bit.', fx: 'quiet' }, { text: 'Someone shouts:', shout: 'Say that again!' }],
      [{ text: 'Someone heckles:', shout: 'My uncle is funnier!', fx: 'quiet' }, { text: 'Complete silence. Count to three, then start the next bit.', fx: 'quiet' }, { text: 'The sound cuts out for a few seconds. Use your voice.', fx: 'monitor' }]
    ]
  },
  audition: {
    path: 'artist', name: 'Audition', sub: 'A casting panel', room: 'boardroom', topic: '[your piece]',
    ask4: 'What will you perform?', eg: 'a two-minute monologue',
    roles: ['Casting director', 'Director', 'Producer', 'Assistant director'],
    script: [
      ['Slate', "Hello, I'm [name], [age or height if asked]. I'm reading for [role]."],
      ['Introduce the piece', "I'll be doing {topic}. The character has just [what happened before]."],
      ['Perform', 'Take one breath. Pick a spot above the panel. Begin.'],
      ['Take direction', 'Thank you. I can try it [quieter, angrier, faster] if that helps.'],
      ['Leave well', 'Thank you for your time. It was good to meet you.']
    ],
    ask: [
      q('Tell us a little about yourself.', ['What have you done recently?', 'Who trained you?', 'What do you do when you are not working?'], 'Thirty seconds. End on something they can ask about.'),
      q('Can you do it again, but angrier?', ['Now say it as a whisper.', 'Now as if you are lying.', 'Which one was right?'], 'Say "Sure", breathe, and change one thing only.'),
      q('Why did you choose this piece?', ['What does the character want?', 'What is she hiding?', 'How are you like her?'], 'Talk about what the character wants, not what you feel.'),
      q("We've seen this piece four times today. Surprise us.", ['That was the same.', 'Do it without words.', 'Do you have something else?'], 'Keep a second, very different piece ready.', 1),
      q("You're not what we had in mind. Why you?", ['Can you change your look?', 'Have you played anything like it?', 'Are you free for the whole schedule?'], 'Stay warm. Say what you would bring that they did not expect.', 1)
    ]
  },
  press: {
    path: 'artist', name: 'Press interview', sub: 'Talk about your work', room: 'meeting', topic: 'your new work',
    ask4: 'What are you promoting?', eg: 'my first EP',
    roles: ['Journalist', 'Podcast host', 'Editor', 'Photographer'],
    script: [
      ['The one line', 'It is called [title]. In one line, it is about [idea].'],
      ['The story', 'It started when [moment].'],
      ['The process', 'It took [time]. The hardest part was [part].'],
      ['The people', 'I made it with [name], who brought [what].'],
      ['Where to find it', 'It is out on [date]. You can find it at [where].']
    ],
    ask: [
      q('What is {topic} about?', ['In five words?', 'Who is it for?', 'Is it about someone real?'], 'Have one line ready and say it the same way each time.'),
      q('Who are your influences?', ['What did you take from them?', 'Where do you sound different?', 'Some would call that copying.'], 'Name two, then say what you do that they do not.'),
      q('The reviews were mixed. Did that hurt?', ['Which one was the worst?', 'Were they right?', 'Did you change anything?'], 'One honest sentence, then back to the work.', 1),
      q("There's a rumour about you and your old band. Is it true?", ['So you are not denying it?', 'When did you last speak?', 'Our readers want to know.'], '"I would rather talk about the work" is a full answer. Say it once.', 1),
      q('Do you actually make a living from this?', ['What else do you do?', 'Would you tell a child to do it?', 'When would you stop?'], 'You never owe a number. Talk about why you keep going.', 1)
    ]
  }
};

// Asked when the last answer gives a reason to: rules only, no AI.
// word: the card shows the word the speaker used, the voice only says the second half.
export const REACT = {
  short: ['That was quick. Can you give us a little more?', "I'm not sure that answers it. Go on."],
  long: ['Can you give me the short version?', 'So is that a yes or a no?'],
  hedge: ['You sound unsure. How certain are you?'],
  pause: ['You paused there. How certain are you?', 'Take your time. What is the short answer?'],
  fast: ['Slow down a little for me. What was the main point?'],
  quiet: ["Sorry, I didn't catch that. Could you say it a little louder?"],
  word: [['You said "{word}". What do you mean by that?', 'What do you mean by that?'], ['Go back to "{word}". Why does that matter?', 'Go back a step. Why does that matter?']]
};
export const JOIN = ['Let me jump in here.', 'Can I add to that?', 'Sorry, I want to push on that.'];
export const CUT_IN = 'Sorry, can I stop you there?';
