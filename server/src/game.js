export const WORDS = {
  Animals: ['elephant','penguin','giraffe','octopus','kangaroo','butterfly','dolphin','turtle','hedgehog','flamingo','squirrel','crocodile'],
  Movies: ['titanic','avatar','jaws','frozen','rocky','inception','gladiator','coco','up','jumanji'],
  Food: ['pizza','pancake','watermelon','sushi','burger','popcorn','ice cream','taco','donut','sandwich'],
  Technology: ['robot','keyboard','headphones','camera','rocket','laptop','drone','joystick','satellite','smartphone'],
  Sports: ['football','basketball','tennis','cricket','badminton','skateboard','swimming','volleyball','boxing','cycling'],
  General: ['rainbow','castle','spaceship','umbrella','toothbrush','volcano','lighthouse','treasure','snowman','backpack']
};
export const makeCode = () => Math.random().toString(36).slice(2,8).toUpperCase();
export const pick = arr => arr[Math.floor(Math.random()*arr.length)];
export const sample = (arr,n) => [...arr].sort(()=>Math.random()-.5).slice(0,n);
export function hintFor(word, elapsed, duration) {
  const reveal = elapsed >= duration*.72 ? Math.max(2,Math.floor(word.replaceAll(' ','').length*.45))
    : elapsed >= duration*.42 ? 1 : 0;
  let seen=0;
  return [...word].map(ch=>{if(ch===' ')return '  ';if(seen++<reveal)return ch.toUpperCase();return '_';}).join(' ');
}
export function scoreForGuess(timeLeft, duration, alreadyGuessed) {
  if(alreadyGuessed)return 0;
  return Math.max(20,Math.round(100 + 100*(timeLeft/duration)));
}
export function makeGame(room) {
  return { phase:'choosing', round:1, totalRounds:room.rounds, drawerIndex:0, drawerId:null, word:null,
    duration:room.roundTime, timeLeft:room.roundTime, guessedIds:[], roundGuessed:0, startedAt:null,
    strokes:[], category:room.category, roundTimer:null, nextTimer:null };
}