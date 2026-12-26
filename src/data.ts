export type Ball = { over: string; result: string; kind: 'run' | 'boundary' | 'wicket' | 'dot' | 'extra'; text: string; batter: string }

export const match = {
  id: 'demo', competition: 'ICC MEN’S T20 WORLD CUP · SUPER 8', venue: 'Kensington Oval, Bridgetown', status: 'LIVE', innings: '2nd innings',
  batting: { name: 'India', short: 'IND', flag: '🇮🇳', score: '156/4', overs: '17.2', color: 'blue' },
  bowling: { name: 'Australia', short: 'AUS', flag: '🇦🇺', score: '183/7', overs: '20.0', color: 'gold' },
  target: 184, need: '28 runs from 16 balls', winChance: 'IND 62%', runRate: '9.00', requiredRate: '10.50', partnership: '42 (26)',
  batters: [{ name: 'Suryakumar Yadav', runs: 48, balls: 31, fours: 5, sixes: 2, sr: '154.84', striker: true }, { name: 'Hardik Pandya', runs: 22, balls: 12, fours: 1, sixes: 2, sr: '183.33', striker: false }],
  bowlers: [{ name: 'Pat Cummins', overs: '3.2', maidens: 0, runs: 31, wickets: 1, economy: '9.30' }, { name: 'Adam Zampa', overs: '3.0', maidens: 0, runs: 28, wickets: 1, economy: '9.33' }],
}

export const balls: Ball[] = [
  { over: '17.2', result: '4', kind: 'boundary', batter: 'Suryakumar Yadav', text: 'Cracked through the covers! A delightful drive races away to the boundary. India inch closer.' },
  { over: '17.1', result: '1', kind: 'run', batter: 'Hardik Pandya', text: 'Full on middle, worked away to deep midwicket for a single.' },
  { over: '16.6', result: '6', kind: 'boundary', batter: 'Suryakumar Yadav', text: 'SIX! That is right out of the top drawer. Suryakumar goes inside-out and clears the rope.' },
  { over: '16.5', result: '•', kind: 'dot', batter: 'Suryakumar Yadav', text: 'Beaten! Lovely change of pace from Cummins, the batter swings and misses.' },
  { over: '16.4', result: 'W', kind: 'wicket', batter: 'Rishabh Pant', text: 'OUT! Pant holes out at long-on. Australia have a breakthrough just when India looked in control.' },
  { over: '16.3', result: '2', kind: 'run', batter: 'Rishabh Pant', text: 'Good running between the wickets, two more added to the total.' },
  { over: '16.2', result: '1', kind: 'run', batter: 'Suryakumar Yadav', text: 'Guided behind point and they hustle through for one.' },
  { over: '16.1', result: '4', kind: 'boundary', batter: 'Rishabh Pant', text: 'Too short and punished! Pulled hard in front of square.' },
]

export const leaderboard = [
  { rank: 1, name: 'Arjun Mehta', handle: '@arjunplays', points: 2480, correct: 18, avatar: 'AM', color: 'lime' },
  { rank: 2, name: 'Priya Sharma', handle: '@priyacricket', points: 2315, correct: 16, avatar: 'PS', color: 'rose' },
  { rank: 3, name: 'You', handle: '@cricketfan24', points: 2180, correct: 15, avatar: 'Y', color: 'violet' },
  { rank: 4, name: 'Kabir Singh', handle: '@kabircoverdrive', points: 1940, correct: 13, avatar: 'KS', color: 'amber' },
  { rank: 5, name: 'Nina Patel', handle: '@ninapatel', points: 1865, correct: 12, avatar: 'NP', color: 'cyan' },
]

export const initialChat = [
  { id: 1, name: 'Rohan', avatar: 'R', color: 'rose', time: '2m', text: 'SKY is playing an unreal innings 🔥' },
  { id: 2, name: 'Maya', avatar: 'M', color: 'violet', time: '1m', text: '28 off 16, this is going down to the wire!' },
  { id: 3, name: 'You', avatar: 'Y', color: 'lime', time: 'now', text: 'Need one big over here 💚' },
]

export const suggestions = ['What does India need to win?', 'Who is the key batter right now?', 'Summarise the last over', 'How has Zampa bowled today?']
