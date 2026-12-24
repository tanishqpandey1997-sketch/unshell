/* Simulated sessions: both sides are written in advance, to show how it will feel once AI listens and answers live.
   open   what the speaker says first
   turns  [question, answer] three times. The second and third questions pick up words from the answer before them.
   good   [their words, why it worked]      better [their words, what to say instead] */
const s = (open, turns, good, better) => ({ open, turns, good, better });
export const SIM = {
  pitch: s('Thank you for your time. Four in ten of our students freeze in interviews. I want to show you how we fix that.', [
    ['Who exactly is this for?', 'University careers teams. We start with forty universities in Canada.'],
    ['Why forty universities in Canada first?', 'We think they’d probably say yes faster.'],
    ['You said “probably”. What would make you certain?', 'Two universities test it this month. If eight in ten students come back, we go ahead.']
  ], ['“If eight in ten students come back, we go ahead.”', 'You gave them a number and a decision. That ends the question.'], ['“We think they’d probably say yes faster.”', 'Try: “Because two careers teams there already asked for it.”']),
  standup: s('Morning everyone. The new website is nearly ready. One thing is stuck, and I need your help with it.', [
    ['When will it be ready?', 'On the twelfth, if the photos arrive by Friday.'],
    ['And if the photos don’t arrive by Friday?', 'Then maybe we wait, or we use something else.'],
    ['“Something else” like what?', 'Last year’s photos. They’re good enough to launch, and we swap them later.']
  ], ['“On the twelfth, if the photos arrive by Friday.”', 'One date, and the one thing it depends on.'], ['“Maybe we wait, or we use something else.”', 'Pick one: “Then we launch with last year’s photos.”']),
  talk: s('Raise your hand if you’ve waited an hour for a ten-minute appointment. We cut that wait in half.', [
    ['How did you cut the wait in half?', 'We stopped booking everyone at nine. Patients now arrive in groups of five.'],
    ['Groups of five. Does that work in a small clinic?', 'It depends on a lot of things.'],
    ['What does it depend on most?', 'How many rooms you have. With two rooms, start with groups of three.']
  ], ['“With two rooms, start with groups of three.”', 'Advice they can use on Monday.'], ['“It depends on a lot of things.”', 'Name the one that matters most: “It depends on how many rooms you have.”']),
  interview: s('Hello, I’m Sofia. I’ve spent three years running events, and I want to bring that calm to your team.', [
    ['Tell us about a time something went wrong.', 'A speaker cancelled an hour before the show. I moved the panel up and called a backup.'],
    ['You called a backup. How did you have one ready?', 'I always plan for things like that.'],
    ['Give us one more example of that planning.', 'I keep a list of three local speakers for every event. I’ve used it twice.']
  ], ['“I moved the panel up and called a backup.”', 'You said what you did, in order. That’s a story they’ll remember.'], ['“I always plan for things like that.”', 'Show it: “I keep three local speakers on a list.”']),
  classtalk: s('Good morning. Our group asked one question: do students learn better when the day starts later?', [
    ['What did you find?', 'Attendance went up when class started an hour later.'],
    ['How do you know it was the later start?', 'Um, I think because nothing else really changed.'],
    ['Are you sure nothing else changed?', 'The teacher and the subject stayed the same. The weather didn’t, so we’d test it again in winter.']
  ], ['“We’d test it again in winter.”', 'You named the gap before anyone else did.'], ['“I think because nothing else really changed.”', 'Say what stayed the same: “Same teacher, same subject.”']),
  viva: s('Thank you. My thesis looks at how small shops set their prices when a supermarket opens nearby.', [
    ['Why did you choose only twelve shops?', 'I wanted to sit in each shop for a full day. Twelve was what I could do well.'],
    ['Can twelve shops tell us about all small shops?', 'I guess not really, but it’s still useful.'],
    ['Useful in what way?', 'It shows how owners decide. The next study can test that on two hundred shops.']
  ], ['“Twelve was what I could do well.”', 'You defended a limit as a choice.'], ['“I guess not really, but it’s still useful.”', 'Try: “No. It shows how they decide, not how many do it.”']),
  placement: s('Good afternoon. I’m Lucas, final year, computer science. I build small tools that people around me use.', [
    ['Which tool are you most proud of?', 'A menu app for the campus café. Six hundred students open it every day.'],
    ['Six hundred students. What broke first?', 'Some server things, but it’s okay now.'],
    ['What exactly did you change on the server?', 'I saved the menu on each phone, so the server gets one request a day, not fifty.']
  ], ['“Six hundred students open it every day.”', 'A real number beats any adjective.'], ['“Some server things, but it’s okay now.”', 'Say the fix: “I saved the menu on each phone.”']),
  gd: s('I’d like to start. I think phones belong in class, with one clear rule about when to use them.', [
    ['What’s the one clear rule?', 'Phones stay face down until the teacher starts an activity.'],
    ['Who checks that they stay face down?', 'Everyone should just be responsible.'],
    ['And when someone isn’t responsible?', 'They leave the phone at the front for that class. No argument, no report.']
  ], ['“Phones stay face down until the teacher starts.”', 'You turned an opinion into something people can picture.'], ['“Everyone should just be responsible.”', 'Say what happens when they aren’t.']),
  firstday: s('Good morning! I’m Miss Clara. By Friday I’ll know all your names, and you’ll know how to make a volcano.', [
    ['Miss, will it be a real volcano?', 'A small one, on this table. It will make a real mess.'],
    ['Can we make a mess too?', 'Maybe, we’ll see.'],
    ['Does “maybe” mean no?', 'It means yes, if everyone helps clean up. Deal?']
  ], ['“Yes, if everyone helps clean up. Deal?”', 'A yes with a rule. They’ll remember both.'], ['“Maybe, we’ll see.”', 'Children hear “no”. Give the rule right away.']),
  lesson: s('Today, one idea: plants make their own food. You’ll leave knowing the three things they need.', [
    ['Why can’t we make our own food like that?', 'Our skin has nothing to catch sunlight with. Leaves do. It’s the green part.'],
    ['So what about leaves that aren’t green?', 'That’s a bit complicated.'],
    ['Can you give us the simple version?', 'The green is still there, hiding under the red. Like paint over a wall.']
  ], ['“Like paint over a wall.”', 'A picture from their own world.'], ['“That’s a bit complicated.”', 'Try: “Good question. The green is hiding.”']),
  parents: s('Thank you for coming. I’ll start with what Leo does well, and then one thing we can work on together.', [
    ['Why have his grades dropped?', 'He knows the answers when I ask him. He runs out of time on paper.'],
    ['Runs out of time? What are you doing about it?', 'We’re trying a few things.'],
    ['Which things? We’d like to help at home.', 'Ten minutes of timed practice, twice a week. I’ll send you the first sheet tonight.']
  ], ['“He knows the answers. He runs out of time on paper.”', 'You described the problem, not the child.'], ['“We’re trying a few things.”', 'Name one: “Ten minutes of timed practice, twice a week.”']),
  demo: s('Good morning. I’ll teach fractions with one pizza and no board. Please be my class for five minutes.', [
    ['Why no board?', 'They need to hold a half before they write one.'],
    ['What do you do with a child who still doesn’t get it?', 'I explain it again until they do.'],
    ['In the same way, again?', 'No. I ask them to share the pizza with a friend. Then they tell me what happened.']
  ], ['“They need to hold a half before they write one.”', 'One sentence that shows how you teach.'], ['“I explain it again until they do.”', 'Say what changes the second time.']),
  liveset: s('Good evening! I’m Maya. I wrote this first song on a night bus to Lisbon.', [
    ['Tell us about the bus!', 'It broke down at three in the morning. The driver sang to keep us awake.'],
    ['What did the driver sing?', 'Um, I don’t really remember.'],
    ['Make it up, then!', 'Fine! He sang it like this, and you’re going to sing it back to me.']
  ], ['“You’re going to sing it back to me.”', 'You handed the crowd a job. Now they’re with you.'], ['“Um, I don’t really remember.”', 'On stage, play with it: “Badly. He sang it badly.”']),
  standupset: s('Hi. My family thinks I’m in London for a job interview. So if my uncle is here, the interview is going great.', [
    ['Did you get the job?', 'They said they’d call me. That was in March.'],
    ['It’s December!', 'Yeah, I know, sorry.'],
    ['Don’t say sorry! Call them!', 'I did. My uncle picked up. He got the job.']
  ], ['“My uncle picked up. He got the job.”', 'You came back to the first joke. That’s the biggest laugh.'], ['“Yeah, I know, sorry.”', 'Don’t apologise to a heckler. Agree and push it further.']),
  audition: s('Hello, I’m Noah. I’ll be reading the father’s speech from the second scene.', [
    ['Why did you choose the father?', 'He never says he’s scared. I wanted to see if you could hear it anyway.'],
    ['Can you do it again, but he isn’t scared at all?', 'Okay, I can try that, I guess.'],
    ['What would you change?', 'I’d slow down and look at my son, not the floor.']
  ], ['“I wanted to see if you could hear it anyway.”', 'You made a choice and told them why.'], ['“I can try that, I guess.”', 'Say yes fully: “Yes. Give me a second.”']),
  press: s('Hi everyone. The new album is out on Friday. It’s nine songs about moving back home.', [
    ['Why did you move back home?', 'My grandmother was losing her memory. I wanted to write down her songs first.'],
    ['Are her songs on the album?', 'Sort of, in a way.'],
    ['“Sort of”? How will we recognise them?', 'Track four starts with her voice. I recorded it in her kitchen.']
  ], ['“Track four starts with her voice.”', 'That’s the line they’ll print.'], ['“Sort of, in a way.”', 'Give them the detail: “Listen to track four.”'])
};
