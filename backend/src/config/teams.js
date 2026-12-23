/**
 * Fictional cricket teams and players with consistent names for Krikbuzz Live.
 */
const TEAMS = [
  {
    code: 'COR',
    name: 'Coastal Royals',
    shortName: 'Royals',
    color: '#3b82f6',
    players: [
      { name: 'Aarav Nair', role: 'batter' },
      { name: 'Kabir Deshmukh', role: 'batter' },
      { name: 'Rohan Kulkarni', role: 'all-rounder' },
      { name: 'Devika Menon', role: 'batter' },
      { name: 'Vikramaditya Rao', role: 'wk-batter' },
      { name: 'Ishaan Verma', role: 'all-rounder' },
      { name: 'Tanvi Joshi', role: 'all-rounder' },
      { name: 'Siddharth Shetty', role: 'bowler' },
      { name: 'Arjun Pillai', role: 'bowler' },
      { name: 'Meera Krishnan', role: 'bowler' },
      { name: 'Karan Malhotra', role: 'bowler' },
    ],
  },
  {
    code: 'DCT',
    name: 'Deccan Titans',
    shortName: 'Titans',
    color: '#10b981',
    players: [
      { name: 'Vivaan Reddy', role: 'batter' },
      { name: 'Ananya Iyer', role: 'batter' },
      { name: 'Harshvardhan Patil', role: 'all-rounder' },
      { name: 'Nikhil Subramanian', role: 'wk-batter' },
      { name: 'Zoya Siddiqui', role: 'batter' },
      { name: 'Pranav Gokhale', role: 'all-rounder' },
      { name: 'Riya Chatterjee', role: 'all-rounder' },
      { name: 'Sameer Qureshi', role: 'bowler' },
      { name: 'Aditya Sen', role: 'bowler' },
      { name: 'Neha Bhatia', role: 'bowler' },
      { name: 'Raghavendra Naidu', role: 'bowler' },
    ],
  },
];

function getTeamByCode(code) {
  return TEAMS.find((team) => team.code === code) || TEAMS[0];
}

function getBowlers(team) {
  return team.players.filter((p) => p.role === 'bowler' || p.role === 'all-rounder');
}

module.exports = {
  TEAMS,
  getTeamByCode,
  getBowlers,
};
